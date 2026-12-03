'use strict';
// Structured logging (pino, JSON). Call style: logger.info({ event: 'x', ...fields }, 'message').
// Pretty output (pino-pretty, a dev dependency) is used only outside production.
const pino = require('pino');
const { createSanitizer } = require('./db/sanitize');

const LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'];

// First 8 characters of a player id: enough to correlate log lines, not enough to act as the id.
function shortId(id) {
  return typeof id === 'string' && id ? id.slice(0, 8) : null;
}

function parseLogLevel(raw) {
  const level = (raw || '').trim().toLowerCase();
  if (!level) return 'info';
  if (!LEVELS.includes(level)) throw new Error(`LOG_LEVEL must be one of: ${LEVELS.join(', ')}`);
  return level;
}

function prettyAvailable() {
  try {
    require.resolve('pino-pretty');
    return true;
  } catch {
    return false;
  }
}

// config: { logLevel, env, databaseUrl }. Every string field and message passes through the DB-secret sanitizer.
// `destination` (optional stream) replaces stdout/pretty transport; used by tests.
function createLogger(config = {}, destination = null) {
  const sanitize = createSanitizer(config.databaseUrl || '');
  const clean = (v) => (typeof v === 'string' ? sanitize(v) : v);
  const options = {
    level: config.logLevel || 'info',
    base: undefined,
    redact: { paths: ['req.headers.authorization', 'authorization', 'token', 'auth', 'password'], censor: '***' },
    hooks: {
      logMethod(args, method) {
        const out = args.map((a) => {
          if (typeof a === 'string') return sanitize(a);
          if (a && typeof a === 'object' && !(a instanceof Error)) {
            const copy = {};
            for (const [k, v] of Object.entries(a)) copy[k] = clean(v);
            return copy;
          }
          return a;
        });
        return method.apply(this, out);
      },
    },
  };
  if (destination) return pino(options, destination);
  if (config.env !== 'production' && prettyAvailable()) {
    options.transport = {
      target: 'pino-pretty',
      options: { colorize: true, translateTime: 'SYS:HH:MM:ss', ignore: 'pid,hostname' },
    };
  }
  return pino(options);
}

const noop = () => {};

// Accepts any console-like or pino-like object and returns one with all level methods.
// Used so tests and scripts can inject `{ log, warn, error }` stubs.
function ensureLogger(l) {
  if (!l) return createSilentLogger();
  const pick = (name, fallback) => (typeof l[name] === 'function' ? l[name].bind(l) : fallback);
  const out = {
    fatal: pick('fatal', pick('error', noop)),
    error: pick('error', noop),
    warn: pick('warn', noop),
    info: pick('info', pick('log', noop)),
    debug: pick('debug', noop),
    child: typeof l.child === 'function' ? l.child.bind(l) : () => out,
  };
  return out;
}

function createSilentLogger() {
  const out = { fatal: noop, error: noop, warn: noop, info: noop, debug: noop, child: () => out };
  return out;
}

module.exports = { createLogger, ensureLogger, createSilentLogger, parseLogLevel, shortId, LEVELS };
