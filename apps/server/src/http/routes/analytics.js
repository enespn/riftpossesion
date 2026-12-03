'use strict';
const crypto = require('node:crypto');
const express = require('express');
const { rest } = require('../../socket/validators');

const MIN_ADMIN_TOKEN_LENGTH = 24;

// Constant-time Bearer check against ADMIN_TOKEN. Disabled (enabled === false) when the token is unset or too short.
function createAdminAuth(adminToken) {
  const enabled = typeof adminToken === 'string' && adminToken.length >= MIN_ADMIN_TOKEN_LENGTH;
  const expected = enabled ? crypto.createHash('sha256').update(adminToken).digest() : null;
  function isAdmin(req) {
    if (!enabled) return false;
    const match = /^Bearer (\S+)$/.exec(req.headers.authorization || '');
    if (!match) return false;
    const given = crypto.createHash('sha256').update(match[1]).digest();
    return crypto.timingSafeEqual(given, expected);
  }
  return { enabled, isAdmin };
}

// POST /api/analytics/hit: anonymous, always 204 on success. Admin visits are ignored.
function analyticsRouter({ analytics, adminAuth, hitLimiter }) {
  const router = express.Router();
  router.post('/hit', hitLimiter, (req, res) => {
    const body = rest.analyticsHit.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: 'INVALID_PAYLOAD' });
    if (!adminAuth.isAdmin(req)) analytics.record(body.data);
    res.status(204).end();
  });
  return router;
}

// /api/admin/*: 404 when disabled; failed attempts are rate limited (successful ones are not counted).
function adminRouter({ analytics, adminAuth, failLimiter }) {
  const router = express.Router();
  router.use((req, res, next) => {
    if (!adminAuth.enabled) return res.status(404).json({ error: 'NOT_FOUND' });
    next();
  });
  router.use(failLimiter);
  router.use((req, res, next) => {
    if (!adminAuth.isAdmin(req)) return res.status(401).json({ error: 'UNAUTHORIZED' });
    next();
  });
  router.get('/ping', (req, res) => res.status(204).end());
  router.get('/stats', async (req, res, next) => {
    try {
      res.json(await analytics.stats());
    } catch (err) {
      next(err);
    }
  });
  return router;
}

module.exports = { analyticsRouter, adminRouter, createAdminAuth, MIN_ADMIN_TOKEN_LENGTH };
