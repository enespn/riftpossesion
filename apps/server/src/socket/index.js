'use strict';
const { registerMatchmakingHandlers } = require('./handlers/matchmaking');
const { registerRoomHandlers } = require('./handlers/room');
const { registerGameHandlers } = require('./handlers/game');
const { createGuard } = require('./guard');
const { createSocketAuth } = require('./auth');
const { createIpLimit } = require('./ipLimit');
const { shortId } = require('../logger');

function registerSocketHandlers(io, ctx) {
  const { membership, matchmaker, logger } = ctx;
  io.use(createIpLimit({ max: ctx.config.maxSocketsPerIp, trustProxy: ctx.config.trustProxy }));
  io.use(createSocketAuth(ctx));
  io.on('connection', (socket) => {
    const on = createGuard(socket, ctx);
    registerMatchmakingHandlers(socket, ctx, on);
    registerRoomHandlers(socket, ctx, on);
    registerGameHandlers(socket, ctx, on);

    logger.info({ event: 'socket_connected', player: shortId(socket.data.playerId) }, 'socket connected');
    socket.on('disconnect', (reason) => {
      logger.info(
        { event: 'socket_disconnected', player: shortId(socket.data.playerId), reason },
        'socket disconnected',
      );
      matchmaker.remove(socket.id);
      membership.onDisconnect(socket);
    });

    // A player who still has a running room gets it back without asking.
    try {
      membership.resume(socket);
    } catch (err) {
      logger.error({ event: 'resume_failed', err: err && err.message }, 'resuming session failed');
    }
  });
}

module.exports = { registerSocketHandlers };
