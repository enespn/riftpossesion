import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createApp } = require('../src/app.js');
const { buildConfig } = require('../src/config.js');
const { io: connectClient } = require('socket.io-client');

const ALLOWED = 'http://localhost:5173';
const SECRET = 'unit-test-secret-0123456789';
const quiet = { log() {}, warn() {}, error() {} };
let instance;
let base;

beforeAll(async () => {
  const config = buildConfig(
    { CORS_ORIGIN: ALLOWED, SESSION_SECRET: SECRET },
    { rateLimits: { http: { createPlayer: { windowMs: 60000, max: 4 } } } },
  );
  instance = createApp(config, { logger: quiet });
  await new Promise((r) => instance.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${instance.server.address().port}`;
});

afterAll(async () => {
  await instance.shutdown();
});

const json = (method, url, body, headers = {}) =>
  fetch(`${base}${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
const bearer = (token) => ({ Authorization: `Bearer ${token}` });

describe('static + health', () => {
  it('GET /healthz reports the storage kind', async () => {
    const res = await fetch(`${base}/healthz`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, db: 'memory' });
  });

  it('serves the SPA with security headers', async () => {
    const res = await fetch(`${base}/lobby`);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-powered-by')).toBeNull();
    expect(res.headers.get('content-security-policy')).toBe(
      "default-src 'self';script-src 'self';style-src 'self';img-src 'self' data:;font-src 'self';" +
        "connect-src 'self' ws: wss:;object-src 'none';base-uri 'self';frame-ancestors 'none';form-action 'self'",
    );
  });

  it('serves legal pages, socket.io client and manifest with the CSP header', async () => {
    for (const p of ['/privacy.html', '/terms.html', '/socket.io/socket.io.js']) {
      const res = await fetch(`${base}${p}`);
      expect(res.status, p).toBe(200);
      // socket.io serves its own client before helmet runs; it is a same-origin script, allowed by script-src 'self'.
      if (!p.startsWith('/socket.io')) {
        expect(res.headers.get('content-security-policy'), p).toContain("default-src 'self'");
      }
    }
  });
});

describe('guest players', () => {
  let me;

  it('POST /api/player creates a guest and returns a signed token', async () => {
    const res = await json('POST', '/api/player', { nickname: '  Ahri  ' });
    expect(res.status).toBe(201);
    me = await res.json();
    expect(me.nickname).toBe('Ahri');
    expect(me.playerId).toMatch(/^[0-9a-f-]{36}$/);
    expect(instance.tokens.verify(me.token)).toBe(me.playerId);
  });

  it('generates a nickname when none is sent', async () => {
    const res = await json('POST', '/api/player', {});
    expect(res.status).toBe(201);
    expect((await res.json()).nickname).toMatch(/^Summoner\d{4}$/);
  });

  it('rejects invalid nicknames', async () => {
    expect((await json('POST', '/api/player', { nickname: 'x'.repeat(17) })).status).toBe(400);
    expect((await json('POST', '/api/player', '{not json')).status).toBe(400);
  });

  it('GET /api/player/me needs a valid token', async () => {
    expect((await fetch(`${base}/api/player/me`)).status).toBe(401);
    expect((await fetch(`${base}/api/player/me`, { headers: bearer('garbage') })).status).toBe(401);
    const forged = `${me.playerId}.${me.token.split('.')[1].split('').reverse().join('')}`;
    expect((await fetch(`${base}/api/player/me`, { headers: bearer(forged) })).status).toBe(401);
    const res = await fetch(`${base}/api/player/me`, { headers: bearer(me.token) });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ playerId: me.playerId, nickname: 'Ahri' });
  });

  it('PATCH /api/player/me renames with the same nickname rules', async () => {
    const ok = await json('PATCH', '/api/player/me', { nickname: 'Ahri2' }, bearer(me.token));
    expect(ok.status).toBe(200);
    expect((await ok.json()).nickname).toBe('Ahri2');
    expect((await json('PATCH', '/api/player/me', { nickname: '' }, bearer(me.token))).status).toBe(400);
    expect((await json('PATCH', '/api/player/me', { nickname: 'x' })).status).toBe(401);
  });

  it('rate limits player creation', async () => {
    // 3 created/rejected-by-validation requests so far use the window: the limit is 4 (400s count too).
    const results = [];
    for (let i = 0; i < 3; i++) results.push((await json('POST', '/api/player', {})).status);
    expect(results).toContain(429);
  });
});

describe('leaderboard REST', () => {
  it('GET returns today with an empty list', async () => {
    const res = await fetch(`${base}/api/leaderboard/daily`);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.date).toBe(new Date().toISOString().slice(0, 10));
    expect(data.leaderboard).toEqual([]);
  });

  it('rejects a malformed date query', async () => {
    expect((await fetch(`${base}/api/leaderboard/daily?date=__proto__`)).status).toBe(400);
  });

  it('POST is gone: scores can no longer be submitted by the client', async () => {
    const res = await json('POST', '/api/leaderboard/daily', { nickname: 'Cheater', score: 9999, timeSeconds: 1 });
    expect(res.status).toBe(410);
    expect(await res.json()).toEqual({ error: 'GONE' });
    const today = await (await fetch(`${base}/api/leaderboard/daily`)).json();
    expect(today.leaderboard).toEqual([]);
  });

  it('GET /daily/me requires a token', async () => {
    expect((await fetch(`${base}/api/leaderboard/daily/me`)).status).toBe(401);
  });
});

describe('CORS', () => {
  it('allows whitelisted origins and answers the preflight', async () => {
    const res = await fetch(`${base}/api/leaderboard/daily`, { headers: { Origin: ALLOWED } });
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe(ALLOWED);
    const pre = await fetch(`${base}/api/player/me`, {
      method: 'OPTIONS',
      headers: {
        Origin: ALLOWED,
        'Access-Control-Request-Method': 'PATCH',
        'Access-Control-Request-Headers': 'authorization,content-type',
      },
    });
    expect(pre.headers.get('access-control-allow-origin')).toBe(ALLOWED);
    expect(pre.headers.get('access-control-allow-methods')).toContain('PATCH');
  });

  it('blocks other origins on the API', async () => {
    const res = await fetch(`${base}/api/leaderboard/daily`, { headers: { Origin: 'http://evil.example' } });
    expect(res.status).toBe(403);
  });

  it('allows same-host origins (page served by this server)', async () => {
    const res = await fetch(`${base}/api/leaderboard/daily`, { headers: { Origin: base } });
    expect(res.status).toBe(200);
  });
});

describe('Socket.IO origin policy', () => {
  const connect = (extraHeaders) =>
    new Promise((resolve) => {
      const s = connectClient(base, { transports: ['websocket'], forceNew: true, reconnection: false, extraHeaders });
      s.on('connect', () => resolve({ s, ok: true }));
      s.on('connect_error', () => resolve({ s, ok: false }));
    });

  it('accepts clients without Origin and with a whitelisted Origin', async () => {
    const a = await connect({});
    const b = await connect({ Origin: ALLOWED });
    expect([a.ok, b.ok]).toEqual([true, true]);
    a.s.close();
    b.s.close();
  });

  it('refuses a foreign browser origin', async () => {
    const c = await connect({ Origin: 'http://evil.example' });
    expect(c.ok).toBe(false);
    c.s.close();
  });
});
