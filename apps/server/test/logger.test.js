import { describe, it, expect, afterEach } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createLogger, ensureLogger, shortId, parseLogLevel } = require('../src/logger.js');
const { createApp } = require('../src/app.js');
const { buildConfig } = require('../src/config.js');

const DB_URL = 'postgresql://neon_user:s3cretPassw0rd@ep-test-host.neon.tech/neondb?sslmode=require';

function capture() {
  const lines = [];
  return { lines, stream: { write: (chunk) => lines.push(chunk) } };
}

describe('logger', () => {
  it('writes one JSON object per line with level, message and fields', () => {
    const { lines, stream } = capture();
    const log = createLogger({ env: 'production', logLevel: 'info' }, stream);
    log.info({ event: 'room_created', room: 'ABC234', mode: 'friend' }, 'room created');
    log.debug({ event: 'hidden' }, 'below the level');
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0])).toMatchObject({
      level: 30,
      event: 'room_created',
      room: 'ABC234',
      msg: 'room created',
    });
  });

  it('masks database connection details in messages and fields', () => {
    const { lines, stream } = capture();
    const log = createLogger({ env: 'production', logLevel: 'info', databaseUrl: DB_URL }, stream);
    log.error({ err: `connect failed for ${DB_URL}` }, 'cannot reach ep-test-host.neon.tech');
    log.error({ err: 'password s3cretPassw0rd rejected for neon_user' }, 'auth failed');
    const out = lines.join('');
    for (const secret of ['s3cretPassw0rd', 'neon_user', 'ep-test-host.neon.tech', DB_URL]) {
      expect(out).not.toContain(secret);
    }
    expect(out).toContain('***');
  });

  it('redacts authorization and token fields', () => {
    const { lines, stream } = capture();
    const log = createLogger({ env: 'production', logLevel: 'info' }, stream);
    log.info({ authorization: 'Bearer abc', token: 'abc.def', auth: { token: 'x' } }, 'x');
    const out = lines.join('');
    expect(out).not.toContain('abc.def');
    expect(out).not.toContain('Bearer abc');
  });

  it('shortens player ids to 8 characters', () => {
    expect(shortId('3f2b8c1e-9a4d-4e5f-8a6b-1c2d3e4f5a6b')).toBe('3f2b8c1e');
    expect(shortId(null)).toBeNull();
  });

  it('validates LOG_LEVEL', () => {
    expect(parseLogLevel(undefined)).toBe('info');
    expect(parseLogLevel(' DEBUG ')).toBe('debug');
    expect(() => parseLogLevel('loud')).toThrow(/LOG_LEVEL/);
  });

  it('ensureLogger completes console-like stubs', () => {
    const seen = [];
    const l = ensureLogger({ log: (...a) => seen.push(['log', ...a]), error: (...a) => seen.push(['error', ...a]) });
    l.info({ a: 1 }, 'hello');
    l.debug('ignored');
    l.warn('ignored');
    l.error('bad');
    expect(seen).toEqual([
      ['log', { a: 1 }, 'hello'],
      ['error', 'bad'],
    ]);
    expect(() => ensureLogger(undefined).info('x')).not.toThrow();
  });
});

describe('http request logging', () => {
  let instance;
  afterEach(async () => {
    if (instance) await instance.shutdown();
    instance = null;
  });

  it('logs method, path, status and duration, never the query string or the Authorization header', async () => {
    const { lines, stream } = capture();
    const logger = createLogger({ env: 'production', logLevel: 'info' }, stream);
    instance = createApp(buildConfig({ SESSION_SECRET: 'unit-test-secret-0123456789' }), { logger });
    await new Promise((r) => instance.server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${instance.server.address().port}`;

    const p = await instance.players.create('Logged');
    const res = await fetch(`${base}/api/leaderboard/daily?date=2030-01-01&secret=querysecret`, {
      headers: { Authorization: `Bearer ${p.token}` },
    });
    expect(res.status).toBe(200);
    await new Promise((r) => setTimeout(r, 50));

    const entries = lines.map((l) => JSON.parse(l));
    const http = entries.find((e) => e.event === 'http' && e.path === '/api/leaderboard/daily');
    expect(http).toMatchObject({ method: 'GET', status: 200 });
    expect(typeof http.ms).toBe('number');
    const out = lines.join('');
    expect(out).not.toContain('querysecret');
    expect(out).not.toContain(p.token);
    expect(out).not.toContain(p.playerId);
  });

  it('logs socket connect/disconnect with at most 8 characters of the player id', async () => {
    const { lines, stream } = capture();
    const logger = createLogger({ env: 'production', logLevel: 'info' }, stream);
    instance = createApp(buildConfig({ SESSION_SECRET: 'unit-test-secret-0123456789' }), { logger });
    await new Promise((r) => instance.server.listen(0, '127.0.0.1', r));
    const { connect, sleep } = await import('./helpers/gameClient.js');
    const p = await instance.players.create('Sock');
    const c = await connect(`http://127.0.0.1:${instance.server.address().port}`, p.token);
    c.s.disconnect();
    await sleep(100);
    const events = lines.map((l) => JSON.parse(l)).filter((e) => e.event?.startsWith('socket_'));
    expect(events.map((e) => e.event)).toEqual(['socket_connected', 'socket_disconnected']);
    expect(events[0].player).toBe(p.playerId.slice(0, 8));
    expect(lines.join('')).not.toContain(p.playerId);
  });
});
