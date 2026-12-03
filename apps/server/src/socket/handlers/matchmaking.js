'use strict';
const { socketEvents } = require('../validators');
const { sendError } = require('../guard');
const { shortId } = require('../../logger');

function registerMatchmakingHandlers(socket, ctx, on) {
  const { io, rooms, matchmaker, timer, payloads, membership, logger } = ctx;

  on(
    'findMatch',
    { category: 'lobby', schema: socketEvents.findMatch, onInvalid: () => sendError(socket, 'INVALID_REQUEST') },
    ({ settings }) => {
      matchmaker.remove(socket.id);

      if (rooms.isFull()) {
        sendError(socket, 'SERVER_BUSY');
        return;
      }

      // A member lives in one room at a time.
      membership.detach(socket);

      let opponent = matchmaker.matchOrEnqueue({ socket, settings });
      // The same player queued from another tab: that stale entry is dropped, never matched with itself.
      if (opponent && opponent.socket.data.memberKey === socket.data.memberKey) {
        opponent.socket.emit('matchmakingCancelled');
        opponent = matchmaker.matchOrEnqueue({ socket, settings });
      }

      if (!opponent) {
        socket.emit('matchmakingQueued', { message: 'Searching for an opponent with matching rules...', code: 'MATCHMAKING_SEARCHING' });
        return;
      }

      const code = rooms.generateCode({ prefix: 'MM-', length: 6 });
      const room = rooms.create({ code, mode: 'online_summoners', settings });

      // Player 1: the one who was waiting. Player 2: the current socket.
      opponent.socket.join(code);
      room.players[opponent.socket.data.memberKey] = membership.makeMember(opponent.socket, { playerNum: 1 });
      rooms.bind(opponent.socket.data.memberKey, code);
      opponent.socket.emit('matchFound', { roomCode: code, playerNum: 1 });

      socket.join(code);
      room.players[socket.data.memberKey] = membership.makeMember(socket, { playerNum: 2 });
      rooms.bind(socket.data.memberKey, code);
      socket.emit('matchFound', { roomCode: code, playerNum: 2 });

      logger.info(
        {
          event: 'room_created',
          room: code,
          mode: room.mode,
          p1: shortId(opponent.socket.data.playerId),
          p2: shortId(socket.data.playerId),
        },
        'room created',
      );

      room.gameStarted = true;
      room.gameStartedAt = Date.now();
      timer.begin(room);
      [opponent.socket, socket].forEach((s) => {
        s.emit('initSession', payloads.initMatch(room, room.players[s.data.memberKey].playerNum));
      });

      io.to(code).emit('gameStart', payloads.gameStart(room));
      timer.announce(room);
    },
  );

  on('cancelMatchmaking', { category: 'misc' }, () => {
    matchmaker.remove(socket.id);
    socket.emit('matchmakingCancelled');
  });
}

module.exports = { registerMatchmakingHandlers };
