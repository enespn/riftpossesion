import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createTurnTimer } = require('../src/rooms/turnTimer.js');
const { createRoomState } = require('../src/rooms/RoomManager.js');
const engine = require('../src/engine.js');

const silent = { error() {}, warn() {}, info() {}, debug() {} };
let events;
let expired;
let timer;

function fakeIo() {
  return { to: (code) => ({ emit: (e, d) => events.push({ code, e, d }) }) };
}

function makeRoom(mode = 'friend', roundDuration = 30) {
  const room = createRoomState({
    code: 'ROOM',
    mode,
    settings: { roundDuration },
    generateBoard: () => [],
    getDailyDateKey: () => '2026-12-02',
  });
  room.players = {
    a: { playerNum: 1, connected: true },
    b: { playerNum: 2, connected: true },
  };
  room.gameStarted = true;
  return room;
}

const named = (name) => events.filter((x) => x.e === name);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-02T12:00:00.000Z'));
  events = [];
  expired = [];
  timer = createTurnTimer({ io: fakeIo(), engine, logger: silent, onDailyExpired: (r) => expired.push(r) });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('turn clock', () => {
  it('announces one turnTimer with absolute times and sends nothing every second', () => {
    const room = makeRoom();
    timer.start(room);
    const t0 = Date.now();
    expect(named('turnTimer')).toHaveLength(1);
    expect(named('turnTimer')[0].d).toMatchObject({
      currentPlayer: 1,
      turnEndsAt: t0 + 30000,
      turnStartedAt: t0,
      totalDuration: 30,
      paused: false,
      serverNow: t0,
    });
    vi.advanceTimersByTime(29000);
    expect(events).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(1); // a single timeout per room
  });

  it('passes the turn on expiry with timing in turnPass and a fresh turnTimer', () => {
    const room = makeRoom();
    timer.start(room);
    vi.advanceTimersByTime(30000);
    const pass = named('turnPass')[0].d;
    expect(pass.currentPlayer).toBe(2);
    expect(pass.turnEndsAt).toBe(Date.now() + 30000);
    expect(pass.paused).toBe(false);
    expect(named('turnTimer')).toHaveLength(2);
    expect(room.stats.playerStats[1].timeouts).toBe(1);
    expect(vi.getTimerCount()).toBe(1);
  });

  it('unlimited turns have no end and arm no timeout', () => {
    const room = makeRoom('friend', 0);
    timer.start(room);
    const d = named('turnTimer')[0].d;
    expect(d.turnEndsAt).toBeNull();
    expect(d.totalDuration).toBe(0);
    expect(d.turnStartedAt).toBe(Date.now());
    expect(vi.getTimerCount()).toBe(0);
  });

  it('pausing freezes the remaining time and resuming continues from it', () => {
    const room = makeRoom();
    timer.start(room);
    vi.advanceTimersByTime(12000);
    expect(timer.pause(room)).toBe(true);
    const paused = named('turnTimer').at(-1).d;
    expect(paused).toMatchObject({ paused: true, turnEndsAt: null, remainingMs: 18000 });
    expect(vi.getTimerCount()).toBe(0);

    vi.advanceTimersByTime(120000); // away for two minutes: no expiry
    expect(named('turnPass')).toHaveLength(0);

    expect(timer.resume(room)).toBe(true);
    const resumed = named('turnTimer').at(-1).d;
    expect(resumed.paused).toBe(false);
    expect(resumed.turnEndsAt).toBe(Date.now() + 18000);
    // paused time is not counted as time spent on the turn
    expect(resumed.turnStartedAt).toBe(Date.now() - 12000);

    vi.advanceTimersByTime(17999);
    expect(named('turnPass')).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(named('turnPass')).toHaveLength(1);
  });

  it('a turn that starts while its player is away starts paused with the full time', () => {
    const room = makeRoom();
    timer.start(room);
    room.players.b.connected = false;
    vi.advanceTimersByTime(30000); // turn passes to the absent player 2
    const pass = named('turnPass')[0].d;
    expect(pass).toMatchObject({ currentPlayer: 2, paused: true, turnEndsAt: null, remainingMs: 30000 });
    expect(vi.getTimerCount()).toBe(0);
    room.players.b.connected = true;
    timer.resume(room);
    expect(room.turnEndsAt).toBe(Date.now() + 30000);
  });

  it('pause and resume are no-ops when they do not apply', () => {
    const room = makeRoom();
    timer.start(room);
    expect(timer.resume(room)).toBe(false);
    timer.pause(room);
    expect(timer.pause(room)).toBe(false);
    room.ended = true;
    expect(timer.resume(room)).toBe(false);
  });

  it('daily runs are never paused and hand expiry to the lifecycle', () => {
    const room = makeRoom('daily_solo');
    room.players = { a: { playerNum: 1, connected: false } };
    timer.start(room);
    expect(named('turnTimer')[0].d).toMatchObject({ paused: false, totalDuration: 150 });
    expect(timer.pause(room)).toBe(false);
    vi.advanceTimersByTime(150000);
    expect(expired).toEqual([room]);
  });

  it('solo expiry resets the same turn, single-client rooms pause when the player is away', () => {
    const room = makeRoom('solo');
    room.players = { a: { playerNum: 1, connected: true } };
    timer.start(room);
    vi.advanceTimersByTime(30000);
    expect(named('turnPass')[0].d.currentPlayer).toBe(1);
    timer.pause(room);
    expect(room.paused).toBe(true);
    vi.advanceTimersByTime(60000);
    expect(named('turnPass')).toHaveLength(1);
  });

  it('stop cancels the clock; ended rooms never expire', () => {
    const room = makeRoom();
    timer.start(room);
    timer.stop(room);
    vi.advanceTimersByTime(60000);
    expect(named('turnPass')).toHaveLength(0);
    expect(room.turnEndsAt).toBeNull();
  });
});
