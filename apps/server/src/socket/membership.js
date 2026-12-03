'use strict';
// Who is in which room, and what happens when a socket goes away or comes back.
//
// A member key is the guest playerId when the socket has an identity, otherwise the socket id. Identified
// members keep their seat for `reconnectGraceSeconds` after a disconnect; anonymous members are removed at once.
const { shortId } = require('../logger');
const { ERRORS } = require('./guard');

const ONLINE_VERSUS_MODES = ['friend', 'online_summoners'];

function createMembership({ io, config, rooms, timer, lifecycle, daily, payloads, engine, logger }) {
  const graceMs = Math.round(config.reconnectGraceSeconds * 1000);
  const { isSingleClientMode } = engine.gameCore;
  const isOnlineVersus = (room) => ONLINE_VERSUS_MODES.includes(room.mode);

  const keyOf = (socket) => socket.data.memberKey;

  // New member record for a socket (not yet stored in a room).
  function makeMember(socket, extra = {}) {
    return {
      ...extra,
      playerId: socket.data.playerId || null,
      socketId: socket.id,
      connected: true,
      graceTimer: null,
      reconnectDeadline: null,
    };
  }

  // The socket's current membership, or null (not in a room, or a newer connection of the same player took over).
  function lookup(socket) {
    const key = keyOf(socket);
    const room = rooms.roomOf(key);
    if (!room) return null;
    const isSpectator = Boolean(room.spectators[key]);
    const member = room.players[key] || room.spectators[key];
    if (!member || member.socketId !== socket.id) return null;
    return { room, key, member, isSpectator };
  }

  function clearGrace(member) {
    if (member.graceTimer) clearTimeout(member.graceTimer);
    member.graceTimer = null;
    member.reconnectDeadline = null;
  }

  // Immediate, permanent removal (leaveGame, switching rooms, grace expired without a forfeit).
  // A daily run that is still open is closed with the score reached so far (no second attempt).
  function detach(socket, { leaveChannel = true } = {}) {
    const found = lookup(socket);
    if (!found) return;
    const { room, key, isSpectator } = found;
    if (room.dailyRun && !isSpectator) daily.finishRoom(room);
    const result = rooms.removeMember(key);
    if (leaveChannel) socket.leave(room.code);
    if (result && !result.empty) io.to(room.code).emit('playerDisconnected');
  }

  // Take the seat over for `socket`: a connected older socket of the same player is told and cut loose.
  function attach(socket, room, member) {
    const code = room.code;
    if (member.socketId !== socket.id) {
      const old = io.sockets.sockets.get(member.socketId);
      if (old && old.connected) {
        old.data.replaced = true;
        old.leave(code);
        old.emit('errorMsg', ERRORS.SESSION_REPLACED, 'SESSION_REPLACED');
        logger.info({ event: 'session_replaced', room: code, player: shortId(member.playerId) }, 'session replaced');
      }
    }
    clearGrace(member);
    member.socketId = socket.id;
    member.connected = true;
    socket.join(code);
  }

  // Handshake done: if this player has a running room, hand it back.
  function resume(socket) {
    if (!socket.data.playerId) return;
    const key = keyOf(socket);
    const room = rooms.roomOf(key);
    if (!room) return;
    const isSpectator = Boolean(room.spectators[key]);
    const member = room.players[key] || room.spectators[key];
    if (!member) return;

    const wasAway = member.connected === false;
    attach(socket, room, member);
    logger.info(
      { event: 'session_resumed', room: room.code, mode: room.mode, player: shortId(member.playerId), wasAway },
      'session resumed',
    );

    // The clock is un-paused before the payload is built so the client gets `paused:false` and the real
    // `turnEndsAt`; the `turnTimer` broadcast follows the payload.
    const resumeClock = wasAway && !isSpectator && room.gameStarted && !room.ended;
    const resumed = resumeClock && timer.resume(room, { announce: false });
    socket.emit('resumeSession', payloads.resumeSession(room, member, isSpectator));
    if (!resumeClock) return;
    if (isOnlineVersus(room)) {
      socket.to(room.code).emit('opponentConnectionChanged', {
        playerNum: member.playerNum,
        connected: true,
        reconnectDeadline: null,
      });
    }
    if (resumed) timer.announce(room);
  }

  // Explicit leave. A player leaving a running 2-player online game forfeits at once (no grace);
  // everything else is a plain permanent removal.
  function leave(socket) {
    const found = lookup(socket);
    if (found && !found.isSpectator && isOnlineVersus(found.room) && found.room.gameStarted && !found.room.ended) {
      lifecycle.forfeit(found.room, found.member.playerNum, 'left');
    }
    detach(socket);
  }

  // Takes over an existing seat from a join request (same player, another tab) and un-pauses the clock.
  function reclaim(socket, room, member) {
    const wasAway = member.connected === false;
    attach(socket, room, member);
    if (!wasAway || !member.playerNum || !room.gameStarted || room.ended) return;
    if (isOnlineVersus(room)) {
      socket.to(room.code).emit('opponentConnectionChanged', {
        playerNum: member.playerNum,
        connected: true,
        reconnectDeadline: null,
      });
    }
    timer.resume(room);
  }

  // Tells a newcomer about seats that are currently without a connection.
  function announceAway(room) {
    if (!isOnlineVersus(room)) return;
    for (const member of Object.values(room.players)) {
      if (member.connected === false) {
        io.to(room.code).emit('opponentConnectionChanged', {
          playerNum: member.playerNum,
          connected: false,
          reconnectDeadline: member.reconnectDeadline,
        });
      }
    }
  }

  function onGraceExpired(code, key) {
    const room = rooms.get(code);
    if (!room) return;
    const isSpectator = Boolean(room.spectators[key]);
    const member = room.players[key] || room.spectators[key];
    if (!member || member.connected !== false) return;
    member.graceTimer = null;
    member.reconnectDeadline = null;
    logger.info(
      { event: 'grace_expired', room: code, mode: room.mode, player: shortId(member.playerId) },
      'reconnect grace expired',
    );

    if (room.dailyRun && !isSpectator) daily.finishRoom(room);

    // Running 2-player online game: the seat is forfeited. The member stays so they can still read the result.
    if (!isSpectator && isOnlineVersus(room) && room.gameStarted && !room.ended) {
      lifecycle.forfeit(room, member.playerNum);
      io.to(code).emit('playerDisconnected');
      if (rooms.isAbandoned(room)) rooms.destroy(room);
      return;
    }

    const result = rooms.removeMember(key);
    if (result && !result.empty) io.to(code).emit('playerDisconnected');
  }

  // Socket gone (closed tab, lost network, refresh).
  function onDisconnect(socket) {
    const found = lookup(socket);
    if (!found) return;
    const { room, key, member, isSpectator } = found;

    if (!member.playerId) {
      detach(socket, { leaveChannel: false });
      return;
    }

    member.connected = false;
    member.reconnectDeadline = Date.now() + graceMs;
    member.graceTimer = setTimeout(() => onGraceExpired(room.code, key), graceMs);
    if (member.graceTimer.unref) member.graceTimer.unref();
    logger.info(
      { event: 'member_away', room: room.code, mode: room.mode, player: shortId(member.playerId), graceMs },
      'member lost connection',
    );

    if (isSpectator || !room.gameStarted || room.ended) return;

    if (isOnlineVersus(room)) {
      io.to(room.code).emit('opponentConnectionChanged', {
        playerNum: member.playerNum,
        connected: false,
        reconnectDeadline: member.reconnectDeadline,
      });
      if (room.currentPlayer === member.playerNum) timer.pause(room);
    } else if (isSingleClientMode(room.mode) && !room.isDaily) {
      // Nobody else plays: freeze the clock until the player is back. The daily run keeps ticking.
      timer.pause(room);
    }
  }

  return { lookup, makeMember, detach, leave, attach, reclaim, resume, onDisconnect, announceAway, keyOf };
}

module.exports = { createMembership, ONLINE_VERSUS_MODES };
