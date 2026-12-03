'use strict';
const express = require('express');
const { rest } = require('../../socket/validators');

// Scores are written by the server when a daily run ends; the client can only read.
function leaderboardRouter({ leaderboard, getDailyDateKey, readLimiter, requireAuth, optionalAuth }) {
  const router = express.Router();

  // With a valid `Authorization: Bearer` token every row gets `isMe`; other players' ids are never returned.
  router.get('/daily', readLimiter, optionalAuth, async (req, res, next) => {
    try {
      const query = rest.leaderboardQuery.safeParse(req.query);
      if (!query.success) return res.status(400).json({ error: 'INVALID_DATE' });
      const dateKey = query.data.date || getDailyDateKey();
      res.vary('Authorization'); // personalised responses must not be shared by caches
      res.json({ date: dateKey, leaderboard: await leaderboard.getDaily(dateKey, req.viewerId) });
    } catch (err) {
      next(err);
    }
  });

  // The signed-in player's own result for today.
  router.get('/daily/me', readLimiter, requireAuth, async (req, res, next) => {
    try {
      res.json(await leaderboard.getMine(req.playerId, getDailyDateKey()));
    } catch (err) {
      next(err);
    }
  });

  // Client-submitted scores were removed (cheating). Old clients get a clear signal.
  router.post('/daily', (req, res) => {
    res.status(410).json({ error: 'GONE' });
  });

  return router;
}

module.exports = { leaderboardRouter };
