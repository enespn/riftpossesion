'use strict';
const express = require('express');

const PING_CACHE_MS = 10000;

// `db`: 'up' | 'down' | 'memory'. The ping result is cached so health probes do not keep a
// scale-to-zero database awake or burn its quota.
function healthRouter({ repo, now = Date.now }) {
  const router = express.Router();
  let cached = null; // { at, db }

  async function dbStatus() {
    if (repo.kind === 'memory') return 'memory';
    if (cached && now() - cached.at < PING_CACHE_MS) return cached.db;
    const db = (await repo.ping()) ? 'up' : 'down';
    cached = { at: now(), db };
    return db;
  }

  router.get('/healthz', async (req, res) => {
    const db = await dbStatus();
    // Always 200: a database outage must not make the host restart a process that is still serving games.
    res.json({ ok: db !== 'down', db });
  });
  return router;
}

module.exports = { healthRouter };
