import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createRequire } from 'node:module';
import crypto from 'node:crypto';

const require = createRequire(import.meta.url);
const { createApp } = require('../src/app.js');
const { buildConfig } = require('../src/config.js');

const ALLOWED = 'http://localhost:5173';
const SECRET = 'unit-test-secret-0123456789';
const ADMIN = 'test-admin-token-0123456789abcdef'; // 33 chars
const quiet = { log() {}, info() {}, warn() {}, error() {} };
const uuid = () => crypto.randomUUID();

async function boot(env, overrides = {}) {
  const config = buildConfig({ CORS_ORIGIN: ALLOWED, SESSION_SECRET: SECRET, STORAGE: 'memory', ...env }, overrides);
  const instance = createApp(config, { logger: quiet });
  await new Promise((r) => instance.server.listen(0, '127.0.0.1', r));
  return { instance, base: `http://127.0.0.1:${instance.server.address().port}` };
}
const req = (base, method, url, body, headers = {}) =>
  fetch(`${base}${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
const bearer = (t) => ({ Authorization: `Bearer ${t}` });
const hit = (base, type = 'start', extra = {}, headers = {}) =>
  req(base, 'POST', '/api/analytics/hit', { visitorId: uuid(), sessionId: uuid(), type, ...extra }, headers);

describe('analytics hit + admin stats', () => {
  let app;
  let base;
  beforeAll(async () => {
    ({ instance: app, base } = await boot(
      { ADMIN_TOKEN: ADMIN },
      { rateLimits: { http: { analyticsHit: { windowMs: 60000, max: 30 }, adminFail: { windowMs: 60000, max: 3 } } } },
    ));
  });
  afterAll(() => app.shutdown());

  it('accepts hits with 204 and no-store', async () => {
    const res = await hit(base);
    expect(res.status).toBe(204);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(app.analytics._activeSize()).toBe(1);
  });

  it('rejects malformed payloads with 400 and a generic body', async () => {
    const cases = [
      {},
      { visitorId: 'nope', sessionId: uuid(), type: 'start' },
      { visitorId: uuid(), sessionId: uuid(), type: 'click' },
      { visitorId: uuid(), sessionId: uuid(), type: 'start', extra: 1 }, // strict
    ];
    for (const body of cases) {
      const res = await req(base, 'POST', '/api/analytics/hit', body);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: 'INVALID_PAYLOAD' });
    }
    expect((await req(base, 'POST', '/api/analytics/hit', '{bad json')).status).toBe(400);
  });

  it('ignores hits that carry the admin token', async () => {
    const before = app.analytics._activeSize();
    const res = await hit(base, 'start', {}, bearer(ADMIN));
    expect(res.status).toBe(204);
    expect(app.analytics._activeSize()).toBe(before);
  });

  it('admin routes: 401 without or with a wrong token, 204 ping and stats JSON with the right one', async () => {
    expect((await req(base, 'GET', '/api/admin/ping')).status).toBe(401);
    expect((await req(base, 'GET', '/api/admin/stats', undefined, bearer('wrong-token-wrong-token-xx'))).status).toBe(401);
    expect((await req(base, 'GET', '/api/admin/ping', undefined, bearer(ADMIN))).status).toBe(204);
    const res = await req(base, 'GET', '/api/admin/stats', undefined, bearer(ADMIN));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const s = await res.json();
    expect(Object.keys(s).sort()).toEqual(['daily', 'generatedAt', 'last30d', 'last7d', 'liveNow', 'today']);
    expect(s.daily).toHaveLength(30);
    expect(s.today.sessions).toBeGreaterThanOrEqual(1);
    expect(s.liveNow).toBeGreaterThanOrEqual(1);
  });

  it('CORS preflight allows the Authorization header for the Pages origin', async () => {
    const res = await fetch(`${base}/api/admin/stats`, {
      method: 'OPTIONS',
      headers: {
        Origin: ALLOWED,
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'authorization',
      },
    });
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe(ALLOWED);
    expect(res.headers.get('access-control-allow-headers').toLowerCase()).toContain('authorization');
  });

  it('rate limits failed admin attempts but not successful ones', async () => {
    // Limit is 3 failures per window; 2 were used above (and the correct-token calls did not count).
    expect((await req(base, 'GET', '/api/admin/ping')).status).toBe(401); // 3rd failure
    const locked = await req(base, 'GET', '/api/admin/ping', undefined, bearer('wrong-token-wrong-token-xx'));
    expect(locked.status).toBe(429); // 4th wrong attempt
    expect(await locked.json()).toEqual({ error: 'RATE_LIMITED' });
    // A correct token is never blocked, even while locked out.
    for (let i = 0; i < 6; i++) expect((await req(base, 'GET', '/api/admin/ping', undefined, bearer(ADMIN))).status).toBe(204);
    expect((await req(base, 'GET', '/api/admin/stats', undefined, bearer(ADMIN))).status).toBe(200);
  });

  it('ships defaults of 3 failed admin attempts per 24 hours', () => {
    const cfg = buildConfig({ CORS_ORIGIN: ALLOWED, SESSION_SECRET: SECRET, STORAGE: 'memory' });
    expect(cfg.rateLimits.http.adminFail).toEqual({ windowMs: 24 * 60 * 60 * 1000, max: 3 });
  });

  it('rate limits hits per IP', async () => {
    const statuses = [];
    for (let i = 0; i < 30; i++) statuses.push((await hit(base)).status);
    expect(statuses).toContain(429);
  });
});

describe('admin disabled', () => {
  it('answers 404 when ADMIN_TOKEN is unset or shorter than 24 chars', async () => {
    for (const env of [{}, { ADMIN_TOKEN: 'short-token' }]) {
      const { instance, base } = await boot(env);
      try {
        expect((await req(base, 'GET', '/api/admin/ping', undefined, bearer('short-token'))).status).toBe(404);
        expect((await req(base, 'GET', '/api/admin/stats', undefined, bearer(ADMIN))).status).toBe(404);
        expect((await hit(base)).status).toBe(204); // collection still works
      } finally {
        await instance.shutdown();
      }
    }
  });
});
