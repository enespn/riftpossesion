'use strict';
const express = require('express');
const { rest } = require('../../socket/validators');

// `Authorization: Bearer <token>` -> req.playerId (401 otherwise). The player row must still exist.
function createRequireAuth({ tokens, players }) {
  return async function requireAuth(req, res, next) {
    try {
      const header = req.headers.authorization || '';
      const match = /^Bearer (\S+)$/.exec(header);
      const playerId = match && tokens.verify(match[1]);
      if (!playerId) return res.status(401).json({ error: 'UNAUTHORIZED' });
      const player = await players.get(playerId);
      if (!player) return res.status(401).json({ error: 'UNAUTHORIZED' });
      req.playerId = playerId;
      req.player = player;
      next();
    } catch (err) {
      next(err);
    }
  };
}

// Like requireAuth but never rejects: a valid signed Bearer token sets req.viewerId, anything else is ignored.
function createOptionalAuth({ tokens }) {
  return function optionalAuth(req, res, next) {
    const match = /^Bearer (\S+)$/.exec(req.headers.authorization || '');
    const playerId = match && tokens.verify(match[1]);
    if (playerId) req.viewerId = playerId;
    next();
  };
}

function playerRouter({ players, requireAuth, createLimiter, writeLimiter, readLimiter }) {
  const router = express.Router();

  router.post('/', createLimiter, async (req, res, next) => {
    try {
      const body = rest.playerCreate.safeParse(req.body || {});
      if (!body.success) return res.status(400).json({ error: 'INVALID_PAYLOAD' });
      res.status(201).json(await players.create(body.data.nickname));
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', readLimiter, requireAuth, (req, res) => {
    res.json(req.player);
  });

  router.patch('/me', writeLimiter, requireAuth, async (req, res, next) => {
    try {
      const body = rest.playerRename.safeParse(req.body);
      if (!body.success) return res.status(400).json({ error: 'INVALID_PAYLOAD' });
      const updated = await players.rename(req.playerId, body.data.nickname);
      if (!updated) return res.status(401).json({ error: 'UNAUTHORIZED' });
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { playerRouter, createRequireAuth, createOptionalAuth };
