'use strict';

const TOUCH_TIMEOUT_MS = 3000;

// Handshake middleware: `io({ auth: { token } })`. Never rejects the connection; sets
// `socket.data.playerId` to the verified player id, or null for anonymous play, and
// `socket.data.memberKey` (the playerId, or the socket id when anonymous) used for room membership.
function createSocketAuth({ tokens, players, logger }) {
  return async function socketAuth(socket, next) {
    socket.data.playerId = null;
    try {
      const auth = socket.handshake.auth;
      const playerId = tokens.verify(auth && auth.token);
      if (playerId) {
        let timer;
        const timeout = new Promise((resolve) => {
          timer = setTimeout(() => resolve('timeout'), TOUCH_TIMEOUT_MS);
        });
        const exists = await Promise.race([players.touch(playerId), timeout]).finally(() => clearTimeout(timer));
        // Unknown player (deleted, or in-memory store restarted): treat as anonymous.
        // Slow database: trust the signature, the daily start re-checks the player row.
        socket.data.playerId = exists === false ? null : playerId;
      }
    } catch (err) {
      logger.error({ event: 'socket_auth_lookup_failed', err: err && err.message }, 'socket auth lookup failed');
      const auth = socket.handshake.auth;
      socket.data.playerId = tokens.verify(auth && auth.token);
    }
    socket.data.memberKey = socket.data.playerId || socket.id;
    next();
  };
}

module.exports = { createSocketAuth };
