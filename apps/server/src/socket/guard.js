'use strict';
const { createSocketLimiter } = require('./rateLimit');

// Messages are plain strings (the client prints them); the optional second emit argument is a stable code.
const ERRORS = {
  ROOM_NOT_FOUND: 'Room not found! Check the room code and try again.',
  SERVER_BUSY: 'The server is busy right now. Please try again in a moment.',
  SETTINGS_LOCKED: "Settings can't be changed after the game has started!",
  DAILY_NO_REMATCH: 'The Daily Challenge can only be played once. No rematch!',
  AUTH_REQUIRED: 'You need a player profile to play the Daily Challenge.',
  DAILY_ALREADY_PLAYED: "You have already played today's Daily Challenge. Come back tomorrow!",
  INVALID_REQUEST: 'Invalid request!',
  SESSION_REPLACED: 'This game was opened in another tab or window. This connection has been closed for the game.',
  GAME_OVER: 'The game is over.',
};

function sendError(socket, code) {
  socket.emit('errorMsg', ERRORS[code], code);
}

// Returns `on(event, { category, schema, onInvalid }, handler)`: a socket.on wrapper that
// rate-limits, validates the payload with zod and never lets an exception escape.
function createGuard(socket, { config, logger }) {
  const limiter = createSocketLimiter(config.rateLimits.socket);

  return function on(event, { category = 'misc', schema, onInvalid } = {}, handler) {
    socket.on(event, (payload) => {
      // A newer connection of the same player owns the session; this one is inert.
      if (socket.data && socket.data.replaced) return;
      try {
        const verdict = limiter.take(category);
        if (verdict === 'kick') {
          logger.warn({ event: 'rate_limit_kick', socketEvent: event }, 'socket cut off for flooding');
          socket.disconnect(true);
          return;
        }
        if (verdict === 'drop') return;

        let data;
        if (schema) {
          const parsed = schema.safeParse(payload);
          if (!parsed.success) {
            if (onInvalid) onInvalid();
            return;
          }
          data = parsed.data;
        }
        handler(data);
      } catch (err) {
        // Never log the payload: it is attacker-controlled.
        logger.error({ event: 'handler_failed', socketEvent: event, err: err && err.message }, 'socket handler failed');
      }
    });
  };
}

module.exports = { createGuard, sendError, ERRORS };
