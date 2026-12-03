import { describe, it, expect, afterEach } from 'vitest';
import { createRequire } from 'node:module';
import { io as ioc } from 'socket.io-client';

const require = createRequire(import.meta.url);
const { buildConfig } = require('../src/config');
const { createApp } = require('../src/app');
const { clientIp } = require('../src/socket/ipLimit');
const { rest } = require('../src/socket/validators');

const quiet = { log() {}, warn() {}, error() {}, info() {} };
let instance;
const clients = [];

afterEach(() => {
  clients.splice(0).forEach((c) => c.close());
  if (instance) instance.close();
  instance = null;
});

async function start(extraEnv = {}, overrides = {}) {
  instance = createApp(buildConfig({ SESSION_SECRET: 'unit-test-secret-0123456789', ...extraEnv }, overrides), {
    logger: quiet,
  });
  await new Promise((r) => instance.server.listen(0, '127.0.0.1', r));
  return `http://127.0.0.1:${instance.server.address().port}`;
}

function connect(url) {
  const s = ioc(url, { transports: ['websocket'], forceNew: true, reconnection: false });
  clients.push(s);
  return new Promise((resolve) => {
    s.on('connect', () => resolve({ s, ok: true }));
    s.on('connect_error', (e) => resolve({ s, ok: false, message: e.message }));
  });
}

describe('per-IP socket cap', () => {
  it('refuses connections above the cap and frees the slot on disconnect', async () => {
    const url = await start({ MAX_SOCKETS_PER_IP: '2' });
    const a = await connect(url);
    const b = await connect(url);
    const c = await connect(url);
    expect([a.ok, b.ok, c.ok]).toEqual([true, true, false]);
    expect(c.message).toBe('TOO_MANY_CONNECTIONS');
    a.s.close();
    await new Promise((r) => setTimeout(r, 100));
    expect((await connect(url)).ok).toBe(true);
  });

  it('uses the Nth X-Forwarded-For entry from the right when trusting N proxies', () => {
    const sock = (xff) => ({ handshake: { address: '10.0.0.1', headers: { 'x-forwarded-for': xff } }, request: {} });
    expect(clientIp(sock('9.9.9.9, 1.2.3.4'), 1)).toBe('1.2.3.4'); // left entry is client-supplied
    expect(clientIp(sock('9.9.9.9, 1.2.3.4'), false)).toBe('10.0.0.1'); // not behind a proxy: header ignored
  });
});

describe('room cap (MAX_ROOMS)', () => {
  const settings = { chainingEnabled: true, championLocking: true, roundDuration: 30 };
  const open = (s, event, payload) =>
    new Promise((resolve) => {
      const done = (r) => {
        s.off('errorMsg', onErr);
        s.off('initSession', onInit);
        resolve(r);
      };
      const onErr = (_m, code) => done({ code });
      const onInit = () => done({ code: null });
      s.on('errorMsg', onErr);
      s.on('initSession', onInit);
      s.emit(event, payload);
    });

  it('defaults to 2500 and validates MAX_ROOMS', () => {
    expect(buildConfig({ SESSION_SECRET: 'unit-test-secret-0123456789' }).maxRooms).toBe(2500);
    expect(buildConfig({ SESSION_SECRET: 'unit-test-secret-0123456789', MAX_ROOMS: '7' }).maxRooms).toBe(7);
    for (const bad of ['0', '-1', '1.5', 'abc']) {
      expect(() => buildConfig({ SESSION_SECRET: 'unit-test-secret-0123456789', MAX_ROOMS: bad })).toThrow(/MAX_ROOMS/);
    }
  });

  it('answers SERVER_BUSY at the cap without crashing and frees capacity when a room empties', async () => {
    const url = await start({ MAX_ROOMS: '2' });
    const a = (await connect(url)).s;
    const b = (await connect(url)).s;
    const c = (await connect(url)).s;
    expect(await open(a, 'joinRoom', { mode: 'solo', settings })).toEqual({ code: null });
    expect(await open(b, 'createRoom', { settings })).toEqual({ code: null });
    expect(instance.rooms.size).toBe(2);
    expect(await open(c, 'joinRoom', { mode: 'solo', settings })).toEqual({ code: 'SERVER_BUSY' });
    expect(await open(c, 'createRoom', { settings })).toEqual({ code: 'SERVER_BUSY' });
    a.close(); // anonymous disconnect empties the solo room
    await new Promise((r) => setTimeout(r, 150));
    expect(instance.rooms.size).toBe(1);
    expect(await open(c, 'joinRoom', { mode: 'solo', settings })).toEqual({ code: null });
    expect(instance.rooms.size).toBe(2);
  });
});

describe('REST hardening', () => {
  it('answers unknown /api routes with JSON 404', async () => {
    const url = await start();
    const r = await fetch(`${url}/api/nope`);
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({ error: 'NOT_FOUND' });
  });

  it('rejects impossible calendar dates in the leaderboard query', () => {
    for (const bad of ['2026-13-45', '2026-02-31', '9999-99-99']) {
      expect(rest.leaderboardQuery.safeParse({ date: bad }).success).toBe(false);
    }
    expect(rest.leaderboardQuery.safeParse({ date: '2026-02-28' }).success).toBe(true);
    expect(rest.leaderboardQuery.safeParse({}).success).toBe(true);
  });
});
