'use strict';
const { socketEvents, normalizeFriendCode } = require('../validators');
const { sendError } = require('../guard');
const { shortId } = require('../../logger');

function registerRoomHandlers(socket, ctx, on) {
  const { io, rooms, matchmaker, timer, payloads, engine, daily, membership, logger } = ctx;
  const invalid = () => sendError(socket, 'INVALID_REQUEST');
  const key = () => socket.data.memberKey;

  // A member lives in one room at a time: leave the previous one unless it is `keepCode`.
  function leaveOtherRoom(keepCode) {
    const found = membership.lookup(socket);
    if (found && found.room.code !== keepCode) membership.detach(socket);
  }

  function logRoomCreated(room) {
    logger.info(
      { event: 'room_created', room: room.code, mode: room.mode, player: shortId(socket.data.playerId) },
      'room created',
    );
  }

  // Single-client modes (solo, daily_solo, same_screen): the server always generates a fresh code.
  function startSingleClientRoom(mode, settings, dailyRun = null) {
    if (rooms.isFull()) return sendError(socket, 'SERVER_BUSY');
    leaveOtherRoom(null);

    const code = rooms.generateCode({ prefix: 'SOLO-' });
    const room = rooms.create({ code, mode, settings });
    room.players[key()] = membership.makeMember(socket, { playerNum: 1 });
    if (dailyRun) daily.attach(room, dailyRun);
    rooms.bind(key(), code);
    socket.join(code);
    logRoomCreated(room);

    room.gameStarted = true;
    room.gameStartedAt = Date.now();
    timer.begin(room);
    socket.emit('initSession', payloads.initSolo(room));
    socket.emit('gameStart', payloads.gameStart(room, { withDaily: true }));
    timer.announce(room);
  }

  // Daily Solo: needs a player profile and one attempt per UTC day. The attempt is reserved in the
  // database before the game starts; the UNIQUE(player_id, date) constraint settles concurrent starts.
  function startDailyRoom(settings) {
    const playerId = socket.data.playerId;
    if (!playerId) return sendError(socket, 'AUTH_REQUIRED');
    if (rooms.isFull()) return sendError(socket, 'SERVER_BUSY');
    if (socket.data.dailyStarting) return; // a start is already in flight for this socket
    socket.data.dailyStarting = true;

    const date = engine.getDailyDateKey();
    daily
      .begin({ playerId, date })
      .then((res) => {
        if (!res.ok) return sendError(socket, res.code);
        if (!socket.connected) {
          daily.abandon({ playerId, date });
          return;
        }
        startSingleClientRoom('daily_solo', settings, { playerId, date });
      })
      .catch((err) => {
        logger.error({ event: 'daily_start_failed', err: err && err.message }, 'daily start failed');
        sendError(socket, 'SERVER_BUSY');
      })
      .finally(() => {
        socket.data.dailyStarting = false;
      });
  }

  // Friend rooms: first player is P1, second is P2, anyone after that spectates.
  function enterFriendRoom(room) {
    leaveOtherRoom(room.code);

    let playerNum = 0;
    let isSpectator = false;
    const k = key();
    const existing = room.players[k];

    if (existing) {
      playerNum = existing.playerNum;
      membership.reclaim(socket, room, existing);
    } else if (room.spectators[k]) {
      isSpectator = true;
      membership.reclaim(socket, room, room.spectators[k]);
    } else {
      const taken = new Set(Object.values(room.players).map((p) => p.playerNum));
      const free = [1, 2].find((n) => !taken.has(n));
      if (free) {
        playerNum = free;
        room.players[k] = membership.makeMember(socket, { playerNum });
      } else {
        isSpectator = true;
        room.spectators[k] = membership.makeMember(socket, { spectator: true });
      }
    }

    rooms.bind(k, room.code);
    socket.join(room.code);

    socket.emit('initSession', payloads.initFriend(room, playerNum, isSpectator));

    // A spectator joining a running game is told right away.
    if (isSpectator && room.gameStarted) {
      socket.emit('gameStart', payloads.gameStart(room));
    }

    if (Object.keys(room.players).length === 2 && !room.gameStarted) {
      room.gameStarted = true;
      room.gameStartedAt = Date.now();
      timer.begin(room);
      io.to(room.code).emit('gameStart', payloads.gameStart(room));
      timer.announce(room);
      membership.announceAway(room);
    }
  }

  on('createRoom', { category: 'lobby', schema: socketEvents.createRoom, onInvalid: invalid }, (payload) => {
    matchmaker.remove(socket.id);
    if (rooms.isFull()) return sendError(socket, 'SERVER_BUSY');
    leaveOtherRoom(null);

    const code = rooms.generateCode();
    const room = rooms.create({ code, mode: 'friend', settings: (payload && payload.settings) || {} });
    logRoomCreated(room);
    enterFriendRoom(room);
  });

  on(
    'joinRoom',
    { category: 'lobby', schema: socketEvents.joinRoom, onInvalid: invalid },
    ({ roomCode, settings, mode }) => {
      matchmaker.remove(socket.id);

      if (mode !== 'friend') {
        // roomCode from the client is ignored on purpose: no existing room can be reached or modified this way.
        if (mode === 'daily_solo') startDailyRoom(settings);
        else startSingleClientRoom(mode, settings);
        return;
      }

      // Friend mode only joins an existing friend room; rooms are created via `createRoom`.
      const code = normalizeFriendCode(roomCode);
      const room = code && rooms.get(code);
      if (!room || room.mode !== 'friend') return sendError(socket, 'ROOM_NOT_FOUND');
      enterFriendRoom(room);
    },
  );

  // Host-only room settings, allowed only while the game has not started.
  function editableHostRoom() {
    const found = membership.lookup(socket);
    if (!found) return null;
    const { room, member, isSpectator } = found;
    if (isSpectator || member.playerNum !== 1) return null;
    if (room.gameStarted) {
      sendError(socket, 'SETTINGS_LOCKED');
      return null;
    }
    return room;
  }

  on('toggleChaining', { category: 'misc', schema: socketEvents.toggleChaining }, ({ enabled }) => {
    const room = editableHostRoom();
    if (!room) return;
    room.chainingEnabled = enabled;
    io.to(room.code).emit(
      'settingsUpdated',
      payloads.settingsUpdated(room, `Host set Hex Chaining: ${enabled ? 'ON' : 'OFF'}`),
    );
  });

  on('toggleChampionLocking', { category: 'misc', schema: socketEvents.toggleChampionLocking }, ({ enabled }) => {
    const room = editableHostRoom();
    if (!room) return;
    room.championLocking = enabled;
    io.to(room.code).emit(
      'settingsUpdated',
      payloads.settingsUpdated(room, `Host set Champion Locking: ${enabled ? 'ON' : 'OFF'}`),
    );
  });

  on('setRoundDuration', { category: 'misc', schema: socketEvents.setRoundDuration }, ({ duration }) => {
    const room = editableHostRoom();
    if (!room) return;
    room.roundDuration = duration;
    io.to(room.code).emit(
      'settingsUpdated',
      payloads.settingsUpdated(room, `Host set Turn Timer: ${duration === 0 ? 'Unlimited' : duration + 's'}`),
    );
  });

  // An explicit leave is permanent and immediate (no reconnect grace). A daily run closes with its current score.
  // Leaving a running 2-player online game is a forfeit.
  on('leaveGame', { category: 'misc' }, () => {
    matchmaker.remove(socket.id);
    membership.leave(socket);
  });
}

module.exports = { registerRoomHandlers };
