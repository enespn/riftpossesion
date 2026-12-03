'use strict';
// Environment reading + validation. Values are never logged from here.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { parseLogLevel } = require('./logger');

const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');

const DEFAULTS = {
  // Concurrent rooms (override with MAX_ROOMS). Sized for Render Free (512 MB), see docs/load-test.md section 10.
  maxRooms: 2500,
  // Concurrent Socket.IO connections one client IP may hold (a household/CGNAT shares an IP, so not tiny).
  maxSocketsPerIp: 40,
  // A guest that drops keeps their seat this long before forfeiting / the run closing.
  reconnectGraceSeconds: 45,
  daily: {
    checkpointIntervalMs: 5000, // at most one score checkpoint write per run per interval
    staleCleanupIntervalMs: 5 * 60 * 1000,
    staleExtraSeconds: 60, // a run is stale after started_at + 150 s + grace + this
  },
  rateLimits: {
    socket: {
      // Token buckets per socket: capacity = burst size, refillPerSec = sustained rate.
      submitMove: { capacity: 5, refillPerSec: 5 },
      lobby: { capacity: 10, refillPerSec: 1 }, // findMatch / createRoom / joinRoom: 10 per 10 s
      misc: { capacity: 20, refillPerSec: 10 },
      // Dropped events within `strikeWindowMs` before the connection is cut.
      maxStrikes: 30,
      strikeWindowMs: 60000,
    },
    http: {
      createPlayer: { windowMs: 60000, max: 5 },
      write: { windowMs: 60000, max: 20 },
      read: { windowMs: 60000, max: 120 },
      analyticsHit: { windowMs: 60000, max: 30 },
      adminFail: { windowMs: 24 * 60 * 60 * 1000, max: 3 }, // failed admin auth attempts per IP per 24 h (in-memory, fixed window)
    },
  },
};

// Load the repo-root .env into process.env (existing variables win). Silent when the file is absent.
function loadEnv(file = path.join(ROOT_DIR, '.env')) {
  if (fs.existsSync(file)) process.loadEnvFile(file);
}

function parseOrigins(raw, port) {
  const list = (raw === undefined || raw.trim() === '' ? '' : raw)
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  if (list.includes('*')) throw new Error('CORS_ORIGIN must be an explicit comma-separated list, "*" is not allowed');
  if (list.length === 0) return [`http://localhost:${port}`, `http://127.0.0.1:${port}`];
  return list;
}

function parsePort(raw) {
  if (raw === undefined || raw === '') return 3000;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > 65535) throw new Error('PORT must be an integer between 0 and 65535');
  return n;
}

function parseTrustProxy(raw) {
  if (raw === undefined || raw === '') return false;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > 10) throw new Error('TRUST_PROXY must be an integer between 0 and 10');
  return n;
}

// STORAGE=memory forces the in-memory repository even when DATABASE_URL (or .env) provides a database.
function parseStorage(raw) {
  const v = (raw || '').trim().toLowerCase();
  if (v === '' || v === 'auto') return 'auto';
  if (v === 'memory') return 'memory';
  throw new Error('STORAGE must be "memory" or unset');
}

function parseMaxSocketsPerIp(raw) {
  if (raw === undefined || raw === '') return DEFAULTS.maxSocketsPerIp;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) throw new Error('MAX_SOCKETS_PER_IP must be a positive integer');
  return n;
}

function parseMaxRooms(raw) {
  if (raw === undefined || raw === '') return DEFAULTS.maxRooms;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) throw new Error('MAX_ROOMS must be a positive integer');
  return n;
}

function parseGraceSeconds(raw) {
  if (raw === undefined || raw === '') return DEFAULTS.reconnectGraceSeconds;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 5 || n > 300)
    throw new Error('RECONNECT_GRACE_SECONDS must be an integer between 5 and 300');
  return n;
}

// The signing secret must be set in production. Elsewhere a random per-process secret is used
// (guest tokens then stop working after a restart) and the caller is told via `sessionSecretEphemeral`.
function resolveSessionSecret(env) {
  const raw = (env.SESSION_SECRET || '').trim();
  if (raw) {
    if (raw.length < 16) throw new Error('SESSION_SECRET must be at least 16 characters');
    return { secret: raw, ephemeral: false };
  }
  if (env.NODE_ENV === 'production') throw new Error('SESSION_SECRET is required in production');
  return { secret: crypto.randomBytes(32).toString('hex'), ephemeral: true };
}

function merge(base, extra) {
  if (!extra) return base;
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const [k, v] of Object.entries(extra)) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && base[k] ? merge(base[k], v) : v;
  }
  return out;
}

function buildConfig(env = process.env, overrides = {}) {
  const port = parsePort(env.PORT);
  const session = resolveSessionSecret(env);
  const storage = parseStorage(env.STORAGE);
  const base = {
    storage,
    // empty = in-memory repositories; STORAGE=memory wins over any DATABASE_URL
    databaseUrl: storage === 'memory' ? '' : (env.DATABASE_URL || '').trim(),
    dbSchema: null, // set only by integration tests (isolated schema)
    sessionSecret: session.secret,
    sessionSecretEphemeral: session.ephemeral,
    env: env.NODE_ENV || 'development',
    port,
    logLevel: parseLogLevel(env.LOG_LEVEL),
    host: '0.0.0.0',
    corsOrigins: parseOrigins(env.CORS_ORIGIN, port),
    trustProxy: parseTrustProxy(env.TRUST_PROXY),
    // Admin stats API token. Shorter than 24 chars (or unset) = feature off. Never logged.
    adminToken: (env.ADMIN_TOKEN || '').trim(),
    publicDir: path.join(ROOT_DIR, 'public'),
    ...DEFAULTS,
    reconnectGraceSeconds: parseGraceSeconds(env.RECONNECT_GRACE_SECONDS),
    maxSocketsPerIp: parseMaxSocketsPerIp(env.MAX_SOCKETS_PER_IP),
    maxRooms: parseMaxRooms(env.MAX_ROOMS),
  };
  return merge(base, overrides);
}

module.exports = { ROOT_DIR, DEFAULTS, loadEnv, buildConfig };
