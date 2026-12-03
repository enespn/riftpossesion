'use strict';
// Guest player tokens: `<playerId>.<base64url(HMAC-SHA256(playerId, SESSION_SECRET))>`.
const crypto = require('node:crypto');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_TOKEN_LENGTH = 200;

function createTokenService(secret) {
  if (typeof secret !== 'string' || secret.length < 16) throw new Error('token secret too short');

  const mac = (playerId) => crypto.createHmac('sha256', secret).update(playerId).digest();

  return {
    sign(playerId) {
      return `${playerId}.${mac(playerId).toString('base64url')}`;
    },

    // Returns the playerId for a genuine token, otherwise null. Never throws.
    verify(token) {
      if (typeof token !== 'string' || token.length > MAX_TOKEN_LENGTH) return null;
      const parts = token.split('.');
      if (parts.length !== 2) return null;
      const [playerId, signature] = parts;
      if (!UUID_RE.test(playerId)) return null;
      const given = Buffer.from(signature, 'base64url');
      const expected = mac(playerId);
      if (given.length !== expected.length) return null;
      return crypto.timingSafeEqual(given, expected) ? playerId : null;
    },
  };
}

module.exports = { createTokenService };
