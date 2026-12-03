import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createSocketLimiter } = require('../src/socket/rateLimit.js');
const { createGuard } = require('../src/socket/guard.js');

const cfg = {
  submitMove: { capacity: 5, refillPerSec: 5 },
  lobby: { capacity: 2, refillPerSec: 1 },
  misc: { capacity: 3, refillPerSec: 1 },
  maxStrikes: 4,
  strikeWindowMs: 1000,
};

function clock() {
  let t = 1_000_000;
  return { now: () => t, advance: (ms) => (t += ms) };
}

describe('createSocketLimiter', () => {
  it('allows a burst up to capacity then drops', () => {
    const c = clock();
    const l = createSocketLimiter(cfg, c.now);
    const out = Array.from({ length: 7 }, () => l.take('submitMove'));
    expect(out).toEqual(['ok', 'ok', 'ok', 'ok', 'ok', 'drop', 'drop']);
  });

  it('refills over time', () => {
    const c = clock();
    const l = createSocketLimiter(cfg, c.now);
    for (let i = 0; i < 5; i++) l.take('submitMove');
    expect(l.take('submitMove')).toBe('drop');
    c.advance(200); // 5/s -> 1 token
    expect(l.take('submitMove')).toBe('ok');
    expect(l.take('submitMove')).toBe('drop');
  });

  it('keeps categories independent and falls back to misc for unknown ones', () => {
    const c = clock();
    const l = createSocketLimiter(cfg, c.now);
    l.take('lobby');
    l.take('lobby');
    expect(l.take('lobby')).toBe('drop');
    expect(l.take('submitMove')).toBe('ok');
    expect(l.take('whatever')).toBe('ok');
  });

  it('kicks after too many dropped events in the window', () => {
    const c = clock();
    const l = createSocketLimiter(cfg, c.now);
    for (let i = 0; i < 2; i++) l.take('lobby');
    expect([l.take('lobby'), l.take('lobby'), l.take('lobby'), l.take('lobby')]).toEqual([
      'drop',
      'drop',
      'drop',
      'kick',
    ]);
  });

  it('forgets old strikes once the window has passed', () => {
    const c = clock();
    const l = createSocketLimiter({ ...cfg, lobby: { capacity: 1, refillPerSec: 0 } }, c.now);
    l.take('lobby');
    l.take('lobby');
    l.take('lobby');
    c.advance(5000);
    expect(l.take('lobby')).toBe('drop'); // window restarted, strike count back to 1
  });
});

describe('createGuard', () => {
  function fakeSocket() {
    const handlers = {};
    return {
      handlers,
      disconnected: false,
      on(ev, fn) {
        handlers[ev] = fn;
      },
      disconnect() {
        this.disconnected = true;
      },
    };
  }
  const config = { rateLimits: { socket: { ...cfg, misc: { capacity: 100, refillPerSec: 100 } } } };
  const silent = { error: () => {}, warn: () => {}, info: () => {}, debug: () => {} };
  const { socketEvents } = require('../src/socket/validators.js');

  it('passes validated data to the handler and never throws', () => {
    const socket = fakeSocket();
    const on = createGuard(socket, { config, logger: silent });
    const seen = [];
    on('submitMove', { category: 'submitMove', schema: socketEvents.submitMove }, (d) => seen.push(d));
    expect(() => socket.handlers.submitMove({ hexId: 'hex_0_0', champName: 'Ahri' })).not.toThrow();
    expect(() => socket.handlers.submitMove({ hexId: 'nope', champName: 1 })).not.toThrow();
    expect(() => socket.handlers.submitMove(undefined)).not.toThrow();
    expect(seen).toEqual([{ hexId: 'hex_0_0', champName: 'Ahri' }]);
  });

  it('calls onInvalid for bad payloads and swallows handler exceptions', () => {
    const socket = fakeSocket();
    const on = createGuard(socket, { config, logger: silent });
    let invalid = 0;
    on('joinRoom', { category: 'misc', schema: socketEvents.joinRoom, onInvalid: () => invalid++ }, () => {
      throw new Error('boom');
    });
    socket.handlers.joinRoom({ mode: 'bogus' });
    expect(invalid).toBe(1);
    expect(() => socket.handlers.joinRoom({ mode: 'solo' })).not.toThrow();
  });

  it('disconnects a flooding socket', () => {
    const socket = fakeSocket();
    const on = createGuard(socket, { config, logger: silent });
    on('submitMove', { category: 'submitMove', schema: socketEvents.submitMove }, () => {});
    for (let i = 0; i < 20; i++) socket.handlers.submitMove({ hexId: 'hex_0_0', champName: 'x' });
    expect(socket.disconnected).toBe(true);
  });
});
