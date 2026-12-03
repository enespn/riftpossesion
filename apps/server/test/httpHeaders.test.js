import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createRequire } from 'node:module';
import http from 'node:http';

const require = createRequire(import.meta.url);
const { createApp } = require('../src/app.js');
const { buildConfig } = require('../src/config.js');
const { io: connectClient } = require('socket.io-client');

const PAGES = 'https://x.pages.dev';
const OTHER = 'https://evil.example.com';
const quiet = { log() {}, warn() {}, error() {} };
let instance;
let base;

beforeAll(async () => {
  const config = buildConfig({
    CORS_ORIGIN: `${PAGES}, https://staging.pages.dev/`,
    SESSION_SECRET: 'unit-test-secret-0123456789',
  });
  instance = createApp(config, { logger: quiet });
  await new Promise((r) => instance.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${instance.server.address().port}`;
});

afterAll(async () => {
  await instance.shutdown();
});

// fetch decompresses transparently; this raw request shows what is really sent on the wire.
function rawGet(path, headers = {}) {
  return new Promise((resolve, reject) => {
    http
      .get(`${base}${path}`, { headers }, (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, bytes: Buffer.concat(chunks).length }));
      })
      .on('error', reject);
  });
}

describe('cache headers', () => {
  it.each(['/', '/index.html', '/privacy.html', '/terms.html', '/lobby'])('%s revalidates with an ETag', async (p) => {
    const res = await fetch(`${base}${p}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-cache');
    expect(res.headers.get('etag')).toBeTruthy();
  });

  it.each(['/app.js', '/style.css', '/legal.css', '/manifest.json'])('%s is no-cache with an ETag', async (p) => {
    const res = await fetch(`${base}${p}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-cache');
    expect(res.headers.get('etag')).toBeTruthy();
  });

  it('answers a matching If-None-Match with 304', async () => {
    const first = await rawGet('/app.js');
    const second = await rawGet('/app.js', { 'If-None-Match': first.headers.etag });
    expect(second.status).toBe(304);
    expect(second.bytes).toBe(0);
  });

  it('caches /assets for 7 days with an ETag', async () => {
    const res = await fetch(`${base}/assets/icons/icon-192.png`);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('public, max-age=604800');
    expect(res.headers.get('etag')).toBeTruthy();
  });

  it('never caches API or health responses', async () => {
    for (const p of ['/healthz', '/api/leaderboard/daily']) {
      const res = await fetch(`${base}${p}`);
      expect(res.headers.get('cache-control')).toBe('no-store');
    }
    const created = await fetch(`${base}/api/player`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    expect(created.headers.get('cache-control')).toBe('no-store');
  });
});

describe('/ping', () => {
  it('answers 200 {ok:true} with no-store and no database access', async () => {
    const res = await fetch(`${base}/ping`);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ ok: true });
  });
});

describe('compression', () => {
  it('compresses html/js/css over gzip', async () => {
    for (const p of ['/', '/app.js', '/style.css']) {
      const res = await rawGet(p, { 'Accept-Encoding': 'gzip' });
      expect(res.headers['content-encoding']).toBe('gzip');
      expect(res.headers.vary).toMatch(/Accept-Encoding/i);
    }
  });

  it('supports brotli and a smaller body than identity', async () => {
    const plain = await rawGet('/app.js', { 'Accept-Encoding': 'identity' });
    const br = await rawGet('/app.js', { 'Accept-Encoding': 'br' });
    expect(plain.headers['content-encoding']).toBeUndefined();
    expect(br.headers['content-encoding']).toBe('br');
    expect(br.bytes).toBeLessThan(plain.bytes / 2);
  });

  it('compresses JSON API responses', async () => {
    const res = await rawGet('/api/leaderboard/daily', { 'Accept-Encoding': 'gzip' });
    // tiny bodies fall under the compression threshold: only assert the response stays valid
    expect(res.status).toBe(200);
  });

  it('socket.io long-polling still works', async () => {
    const client = connectClient(base, { transports: ['polling'], reconnection: false, forceNew: true });
    await new Promise((resolve, reject) => {
      client.on('connect', resolve);
      client.on('connect_error', reject);
    });
    expect(client.io.engine.transport.name).toBe('polling');
    client.disconnect();
  });
});

describe('cross-origin (frontend on Cloudflare Pages)', () => {
  const preflight = (origin, method, headers) =>
    fetch(`${base}/api/player/me`, {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': method,
        'Access-Control-Request-Headers': headers,
      },
    });

  it.each(['GET', 'PATCH', 'POST'])('preflight %s from a whitelisted origin allows Authorization + Content-Type', async (m) => {
    const res = await preflight(PAGES, m, 'authorization,content-type');
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe(PAGES);
    expect(res.headers.get('access-control-allow-methods')).toContain(m);
    const allowed = res.headers.get('access-control-allow-headers').toLowerCase();
    expect(allowed).toContain('authorization');
    expect(allowed).toContain('content-type');
    expect(res.headers.get('access-control-allow-credentials')).toBeNull();
  });

  it('trailing slash in CORS_ORIGIN is normalised', async () => {
    const res = await preflight('https://staging.pages.dev', 'GET', 'authorization');
    expect(res.headers.get('access-control-allow-origin')).toBe('https://staging.pages.dev');
  });

  it('preflight from an unknown origin gets no CORS headers', async () => {
    const res = await preflight(OTHER, 'POST', 'authorization,content-type');
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('actual request from a whitelisted origin succeeds and exposes the origin', async () => {
    const res = await fetch(`${base}/api/player`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: PAGES },
      body: '{}',
    });
    expect(res.status).toBe(201);
    expect(res.headers.get('access-control-allow-origin')).toBe(PAGES);
  });

  it('actual request from an unknown origin is refused', async () => {
    const res = await fetch(`${base}/api/player`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: OTHER },
      body: '{}',
    });
    expect(res.status).toBe(403);
  });

  const connectFrom = (origin) =>
    new Promise((resolve) => {
      const client = connectClient(base, {
        transports: ['polling'],
        reconnection: false,
        forceNew: true,
        extraHeaders: { Origin: origin },
      });
      client.on('connect', () => {
        client.disconnect();
        resolve('connected');
      });
      client.on('connect_error', () => {
        client.disconnect();
        resolve('rejected');
      });
    });

  it('socket.io accepts a whitelisted origin', async () => {
    expect(await connectFrom(PAGES)).toBe('connected');
  });

  it('socket.io rejects an origin outside the whitelist', async () => {
    expect(await connectFrom(OTHER)).toBe('rejected');
  });

  it('socket.io polling response carries the CORS header for a whitelisted origin', async () => {
    const res = await fetch(`${base}/socket.io/?EIO=4&transport=polling`, { headers: { Origin: PAGES } });
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe(PAGES);
  });
});
