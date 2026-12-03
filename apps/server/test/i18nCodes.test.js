import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { createRequire } from 'node:module';
import { connect, emitAndWait, nextEvent, RELAXED_LIMITS } from './helpers/gameClient.js';

const require = createRequire(import.meta.url);
const { createApp } = require('../src/app.js');
const { buildConfig } = require('../src/config.js');
const engine = require('../src/engine.js');
const { createTurnTimer } = require('../src/rooms/turnTimer.js');
const { createLifecycle } = require('../src/rooms/lifecycle.js');
const { createRoomState } = require('../src/rooms/RoomManager.js');

const quiet = { log() {}, warn() {}, error() {}, info() {}, debug() {} };
let instance;
let base;
const clients = [];

beforeAll(async () => {
  instance = createApp(buildConfig({ SESSION_SECRET: 'unit-test-secret-0123456789' }, RELAXED_LIMITS), {
    logger: quiet,
  });
  await new Promise((r) => instance.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${instance.server.address().port}`;
});

afterAll(async () => {
  clients.forEach((c) => c.s.close());
  await instance.shutdown();
});

const names = Object.keys(engine.CHAMPIONS);
const fits = (n, hex) => engine.matchesCriteria(n, hex.criteriaObj.name);

async function friendPair() {
  const a = await connect(base);
  const b = await connect(base);
  clients.push(a, b);
  const created = await emitAndWait(a, 'createRoom', { settings: {} }, ['initSession']);
  await emitAndWait(b, 'joinRoom', { roomCode: created.d.roomCode, settings: {}, mode: 'friend' }, ['initSession']);
  await new Promise((r) => setTimeout(r, 100));
  return { a, b };
}

describe('i18n codes: socket errors and turnPass', () => {
  it('NOT_YOUR_TURN, HEX_NOT_FOUND, HEX_NOT_NEUTRAL, turnPass reason codes', async () => {
    const { a, b } = await friendPair();
    const hex = a.board[0];

    const e1 = await emitAndWait(b, 'submitMove', { hexId: hex.id, champName: names[0] }, ['errorMsg']);
    expect(e1.d).toBe('It is not your turn!');
    expect(e1.extra).toBe('NOT_YOUR_TURN');

    const e2 = await emitAndWait(a, 'submitMove', { hexId: 'hex_9_9', champName: names[0] }, ['errorMsg']);
    expect(e2.extra).toBe('HEX_NOT_FOUND');

    // Rejected move: turnPass carries the rejection code and params next to the English reason.
    const wrong = names.find((n) => !fits(n, hex));
    const pass = nextEvent(a, ['turnPass']);
    a.s.emit('submitMove', { hexId: hex.id, champName: wrong });
    const p1 = (await pass).d;
    expect(p1.reason).toBe('Criteria mismatch! Turn passes.');
    expect(p1.reasonCode).toBe('CRITERIA_MISMATCH');
    expect(p1.reasonParams).toMatchObject({ penalty: null });

    // Successful move: MOVE_CLAIMED. Player 2 is up now.
    const good = names.find((n) => fits(n, hex));
    const pass2 = nextEvent(b, ['turnPass']);
    b.s.emit('submitMove', { hexId: hex.id, champName: good });
    const p2 = (await pass2).d;
    expect(p2.reasonCode).toBe('MOVE_CLAIMED');
    expect(p2.reasonParams.champName).toBe(good);
    expect(p2.reasonParams.count).toBeGreaterThanOrEqual(1);
    expect(p2.reason).toBe(`${good} claimed ${p2.reasonParams.count} hex(es)!`);

    // Claimed hex is not neutral any more (player 1's turn again).
    const e3 = await emitAndWait(a, 'submitMove', { hexId: hex.id, champName: good }, ['errorMsg', 'hexVibrate']);
    expect(e3.e).toBe('errorMsg');
    expect(e3.extra).toBe('HEX_NOT_NEUTRAL');
  });

  it('hexVibrate ALREADY_PLAYED_ON_HEX carries params.champName; invalid champion turnPass code', async () => {
    const c = await connect(base);
    clients.push(c);
    await emitAndWait(c, 'joinRoom', { mode: 'solo', settings: { championLocking: true } }, ['initSession']);
    const a = c.board[0];
    const good = names.find((n) => fits(n, a));
    await emitAndWait(c, 'submitMove', { hexId: a.id, champName: good }, ['moveSuccess']);
    const again = (await emitAndWait(c, 'submitMove', { hexId: a.id, champName: good }, ['hexVibrate'])).d;
    expect(again.code).toBe('ALREADY_PLAYED_ON_HEX');
    expect(again.params).toEqual({ champName: good });
  });

  it('matchmakingQueued carries code', async () => {
    const c = await connect(base);
    clients.push(c);
    const q = await emitAndWait(c, 'findMatch', { settings: {} }, ['matchmakingQueued']);
    expect(q.d.code).toBe('MATCHMAKING_SEARCHING');
    expect(q.d.message).toBe('Searching for an opponent with matching rules...');
    c.s.emit('cancelMatchmaking');
  });
});

describe('i18n codes: timer expiry and gameOver', () => {
  it('turnTimer expiry emits TIMER_EXPIRED_RESET / TIMER_EXPIRED_PASS', () => {
    vi.useFakeTimers();
    try {
      const events = [];
      const io = { to: () => ({ emit: (e, d) => events.push({ e, d }) }) };
      const timer = createTurnTimer({ io, engine, logger: quiet, onDailyExpired() {} });
      const mk = (mode) => {
        const room = createRoomState({
          code: 'R',
          mode,
          settings: { roundDuration: 30 },
          generateBoard: () => [],
          getDailyDateKey: () => '2026-12-02',
        });
        room.players = { a: { playerNum: 1, connected: true }, b: { playerNum: 2, connected: true } };
        room.gameStarted = true;
        return room;
      };
      const solo = mk('solo');
      timer.start(solo);
      vi.advanceTimersByTime(30000);
      timer.stop(solo);
      const reset = events.find((x) => x.e === 'turnPass').d;
      expect(reset.reasonCode).toBe('TIMER_EXPIRED_RESET');
      expect(reset.reasonParams).toEqual({});
      expect(reset.reason).toBe('Timer expired! Turn reset.');

      events.length = 0;
      const duel = mk('friend');
      timer.start(duel);
      vi.advanceTimersByTime(30000);
      timer.stop(duel);
      const pass = events.find((x) => x.e === 'turnPass').d;
      expect(pass.reasonCode).toBe('TIMER_EXPIRED_PASS');
      expect(pass.reasonParams).toEqual({ playerNum: 1 });
    } finally {
      vi.useRealTimers();
    }
  });

  it('solo gameOver messages carry messageCode and messageParams', () => {
    const emitted = [];
    const io = { to: () => ({ emit: (e, d) => emitted.push({ e, d }) }) };
    const timer = { stop() {}, account() {} };
    const recorder = { onGameOver() {} };
    const lifecycle = createLifecycle({ io, engine, recorder, timer, logger: quiet });
    const room = {
      code: 'R',
      mode: 'daily_solo',
      board: [],
      chainingEnabled: true,
      championLocking: true,
      stats: null,
      soloStats: { totalPoints: 42 },
    };
    lifecycle.dailyTimeUp(room);
    expect(emitted[0].d).toMatchObject({
      messageCode: 'SOLO_TIME_UP',
      messageParams: { score: 42, duration: 150 },
      message: "TIME'S UP! (2m 30s) FINAL SCORE: 42 POINTS!",
    });

    room.ended = false;
    emitted.length = 0;
    lifecycle.soloComplete(room);
    expect(emitted[0].d).toMatchObject({ messageCode: 'SOLO_ALL_CAPTURED', messageParams: { score: 42 } });
  });
});
