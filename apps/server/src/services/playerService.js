'use strict';
const crypto = require('node:crypto');

function createPlayerService({ repo, tokens }) {
  const toPublic = (p) => ({ playerId: p.id, nickname: p.nickname });

  return {
    // Anonymous guest account. Nickname is already validated by the caller (zod).
    async create(nickname) {
      const name = nickname || `Summoner${crypto.randomInt(1000, 10000)}`;
      const player = await repo.createPlayer({ nickname: name });
      return { ...toPublic(player), token: tokens.sign(player.id) };
    },

    async get(playerId) {
      const player = await repo.getPlayer(playerId);
      return player ? toPublic(player) : null;
    },

    async rename(playerId, nickname) {
      const player = await repo.updateNickname(playerId, nickname);
      return player ? toPublic(player) : null;
    },

    // Seen-marker on socket connect; false when the player no longer exists.
    touch(playerId) {
      return repo.touchPlayer(playerId);
    },
  };
}

module.exports = { createPlayerService };
