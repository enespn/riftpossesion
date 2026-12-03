import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { createRequire } from 'node:module';
import { connect, nextEvent, emitAndWait, playUntilOver, sleep, lastOf, RELAXED_LIMITS } from './helpers/gameClient.js';

const require = createRequire(import.meta.url);
const { createApp } = require('../src/app.js');
const { buildConfig } = require('../src/config.js');
const engine = require('../src/engine.js');

const SECRET = 'unit-test-secret-0123456789';
const quiet = { log() {}, warn() {}, error() {} };
const GRACE_MS = 300;
let instance;
let base;
let clients = [];

const today = () => engine.getDailyDateKey();

beforeAll(async () => {
  const config = buildConfig(
    { SESSION_SECRET: SECRET },
    { ...RELAXED_LIMITS, reconnectGraceSeconds: GRACE_MS / 1000, daily: { checkpointIntervalMs: 300 } },
  );
  instance = createApp(config, { logger: quiet });
  await new Promise((r) => instance.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${instance.server.address().port}`;
});

afterAll(async () => {
  clients.forEach((c) => c.s.close());
  await instance.shutdown();
});

afterEach(() => {
  vi.useRealTimers();
});

async function newPlayer(nickname) {
  const p = await instance.players.create(nickname);
  return p;
}

async function open(token) {
  const c = await connect(base, token);
  clients.push(c);
  return c;
}

const joinDaily = (c) => emitAndWait(c, 'joinRoom', { mode: 'daily_solo' }, ['initSession', 'errorMsg']);
const settled = () => instance.daily.drain();

describe('socket identity', () => {
  it('connects anonymously without a token, with garbage, or with a forged token', async () => {
    const p = await newPlayer('Zed');
    const forged = `${p.playerId}.AAAA`;
    for (const token of [undefined, 'garbage', forged]) {
      const c = await open(token);
      const res = await joinDaily(c);
      expect(res.e).toBe('errorMsg');
      expect(res.extra).toBe('AUTH_REQUIRED');
    }
  });

  it('treats a validly signed token of an unknown player as anonymous', async () => {
    const token = instance.tokens.sign('3f2b8c1e-9a4d-4e5f-8a6b-1c2d3e4f5a6b');
    const c = await open(token);
    expect((await joinDaily(c)).extra).toBe('AUTH_REQUIRED');
  });

  it('updates last_seen_at on connect', async () => {
    const p = await newPlayer('Seen');
    expect((await instance.repo.getPlayer(p.playerId)).lastSeenAt).toBeNull();
    await open(p.token);
    expect((await instance.repo.getPlayer(p.playerId)).lastSeenAt).toBeInstanceOf(Date);
  });

  it('anonymous players can still play the other modes', async () => {
    const c = await open(undefined);
    const res = await emitAndWait(c, 'joinRoom', { mode: 'solo', settings: {} }, ['initSession', 'errorMsg']);
    expect(res.e).toBe('initSession');
  });
});

describe('daily run', () => {
  it('first attempt starts, a completed run is stored with the server score, second attempt is refused', async () => {
    const p = await newPlayer('Finisher');
    const c = await open(p.token);
    const started = await joinDaily(c);
    expect(started.e).toBe('initSession');
    expect(started.d.isDaily).toBe(true);
    expect((await instance.repo.getDailyRun(p.playerId, today())).status).toBe('in_progress');

    // Greedy play normally captures all 37 hexes; on a board where it gets stuck, the clock is expired instead.
    if (!(await playUntilOver(c, { solo: true }))) {
      const room = instance.rooms.roomOf(p.playerId);
      instance.timer.expire(room);
      await nextEvent(c, ['gameOver'], 4000);
    }
    await settled();

    const run = await instance.repo.getDailyRun(p.playerId, today());
    const over = lastOf(c, 'gameOver').d;
    expect(run.status).toBe('finished');
    expect(run.score).toBe(over.soloPoints);
    expect(run.score).toBeGreaterThan(0);
    expect(run.hexesClaimed).toBe(c.board.filter((h) => h.owner !== 0).length);
    expect(run.timeSeconds).toBeGreaterThanOrEqual(0);

    // Same player, new socket, and a rematch request: both refused.
    const again = await open(p.token);
    expect((await joinDaily(again)).extra).toBe('DAILY_ALREADY_PLAYED');
    // (the new connection took the finished room over, so it is the one that may ask)
    const rematch = await emitAndWait(again, 'requestRematch', undefined, ['errorMsg', 'initSession']);
    expect(rematch.extra).toBe('DAILY_NO_REMATCH');
  });

  it('only one of two simultaneous starts wins', async () => {
    const p = await newPlayer('Racer');
    const a = await open(p.token);
    const b = await open(p.token);
    const results = await Promise.all([joinDaily(a), joinDaily(b)]);
    expect(results.map((r) => r.e).sort()).toEqual(['errorMsg', 'initSession']);
    expect(results.find((r) => r.e === 'errorMsg').extra).toBe('DAILY_ALREADY_PLAYED');
  });

  it('leaving mid-run finishes it with the current score and closes the retry path', async () => {
    const p = await newPlayer('Quitter');
    const c = await open(p.token);
    await joinDaily(c);
    const mv = c.board[0];
    // Make one successful move: find any champion that satisfies the hex.
    const champ = Object.keys(engine.CHAMPIONS).find((n) => engine.matchesCriteria(n, mv.criteriaObj.name));
    const ok = await emitAndWait(c, 'submitMove', { hexId: mv.id, champName: champ }, ['moveSuccess', 'hexVibrate']);
    expect(ok.e).toBe('moveSuccess');
    c.s.emit('leaveGame');
    await sleep(50);
    await settled();

    const run = await instance.repo.getDailyRun(p.playerId, today());
    expect(run.status).toBe('finished');
    expect(run.score).toBe(ok.d.soloPoints);
    expect(run.hexesClaimed).toBeGreaterThan(0);

    const retry = await open(p.token);
    expect((await joinDaily(retry)).extra).toBe('DAILY_ALREADY_PLAYED');
  });

  it('a dropped connection finishes the run once the reconnect grace is over', async () => {
    const p = await newPlayer('Dropper');
    const c = await open(p.token);
    await joinDaily(c);
    c.s.disconnect();
    await sleep(100);
    expect((await instance.repo.getDailyRun(p.playerId, today())).status).toBe('in_progress'); // still within grace
    await sleep(GRACE_MS + 150);
    await settled();
    expect((await instance.repo.getDailyRun(p.playerId, today())).status).toBe('finished');
  });

  it('timer expiry finishes the run at the server-measured time', async () => {
    const p = await newPlayer('Slow');
    const c = await open(p.token);
    await joinDaily(c);
    const room = instance.rooms.roomOf(p.playerId);
    room.dailyRun.startedAtMs -= 200 * 1000; // pretend the run has been going for 200 s
    instance.timer.expire(room); // the clock runs out now
    await nextEvent(c, ['gameOver'], 4000);
    await settled();
    const run = await instance.repo.getDailyRun(p.playerId, today());
    expect(run.status).toBe('finished');
    expect(run.timeSeconds).toBe(150); // capped at the round duration
  });

  it('time_seconds is end - start on the server clock, also for runs closed with leaveGame', async () => {
    const cases = [
      { elapsedMs: 37000, expected: 37 },
      { elapsedMs: 200, expected: 1 }, // a run that lasted any time is never recorded as 0 s
    ];
    for (const { elapsedMs, expected } of cases) {
      const p = await newPlayer(`T${elapsedMs}`);
      const c = await open(p.token);
      await joinDaily(c);
      const room = instance.rooms.roomOf(p.playerId);
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(room.dailyRun.startedAtMs + elapsedMs);
      c.s.emit('leaveGame');
      await sleep(60);
      vi.useRealTimers();
      await settled();
      const run = await instance.repo.getDailyRun(p.playerId, today());
      expect(run.status).toBe('finished');
      expect(run.timeSeconds).toBe(expected);
    }
  });

  it('time_seconds is clamped to the 150 s of the run', async () => {
    const p = await newPlayer('Over');
    const c = await open(p.token);
    await joinDaily(c);
    instance.rooms.roomOf(p.playerId).dailyRun.startedAtMs -= 400000;
    c.s.emit('leaveGame');
    await sleep(60);
    await settled();
    expect((await instance.repo.getDailyRun(p.playerId, today())).timeSeconds).toBe(150);
  });

  it('refuses moves once the daily clock ran out', async () => {
    const p = await newPlayer('Late');
    const c = await open(p.token);
    await joinDaily(c);
    const room = instance.rooms.roomOf(p.playerId);
    const hex = c.board[0];
    const champ = Object.keys(engine.CHAMPIONS).find((n) => engine.matchesCriteria(n, hex.criteriaObj.name));

    room.turnEndsAt = Date.now() - 1; // the clock is over but its timeout has not fired yet
    const late = await emitAndWait(c, 'submitMove', { hexId: hex.id, champName: champ }, ['errorMsg', 'moveSuccess']);
    expect(late.extra).toBe('GAME_OVER');

    room.turnEndsAt = Date.now() + 60000;
    instance.timer.expire(room);
    await nextEvent(c, ['gameOver'], 4000);
    const after = await emitAndWait(c, 'submitMove', { hexId: hex.id, champName: champ }, ['errorMsg', 'moveSuccess']);
    expect(after.extra).toBe('GAME_OVER');
    await settled();
    expect((await instance.repo.getDailyRun(p.playerId, today())).score).toBe(0);
  });

  it('checkpoints the score in the background, at most once per interval', async () => {
    const p = await newPlayer('Checkpointer');
    const c = await open(p.token);
    await joinDaily(c);
    const original = instance.repo.checkpointDailyRun;
    let calls = 0;
    instance.repo.checkpointDailyRun = (args) => {
      calls++;
      return original(args);
    };
    try {
      await playUntilOver(c, { solo: true, maxMoves: 4 });
      const points = lastOf(c, 'moveSuccess').d.soloPoints;
      await sleep(500); // > checkpoint interval (300 ms)
      await settled();
      const run = await instance.repo.getDailyRun(p.playerId, today());
      expect(run.status).toBe('in_progress'); // still running, but the progress is stored
      expect(run.score).toBe(points);
      expect(run.hexesClaimed).toBeGreaterThan(0);
      expect(calls).toBeGreaterThanOrEqual(1);
      expect(calls).toBeLessThanOrEqual(2); // 4 quick moves are not 4 writes
    } finally {
      instance.repo.checkpointDailyRun = original;
    }
    c.s.emit('leaveGame');
    await sleep(60);
    await settled();
  });
});

describe('stale daily runs', () => {
  it('closes runs left in_progress by a crash with their last checkpoint and leaves fresh ones alone', async () => {
    const date = today();
    const crashed = await newPlayer('Crashed');
    await instance.repo.startDailyRun({ playerId: crashed.playerId, date });
    await instance.repo.checkpointDailyRun({ playerId: crashed.playerId, date, score: 42, hexesClaimed: 5 });
    instance.repo._backdateRun(crashed.playerId, date, 10 * 60 * 1000);

    const silentCrash = await newPlayer('NoCheckpoint');
    await instance.repo.startDailyRun({ playerId: silentCrash.playerId, date });
    instance.repo._backdateRun(silentCrash.playerId, date, 10 * 60 * 1000);

    const fresh = await newPlayer('Fresh');
    await instance.repo.startDailyRun({ playerId: fresh.playerId, date });

    expect(await instance.daily.cleanupStale()).toBeGreaterThanOrEqual(2);

    expect(await instance.repo.getDailyRun(crashed.playerId, date)).toMatchObject({
      status: 'finished',
      score: 42,
      hexesClaimed: 5,
      timeSeconds: 150,
    });
    expect(await instance.repo.getDailyRun(silentCrash.playerId, date)).toMatchObject({
      status: 'finished',
      score: 0,
      hexesClaimed: 0,
    });
    expect((await instance.repo.getDailyRun(fresh.playerId, date)).status).toBe('in_progress');
    expect(await instance.daily.cleanupStale()).toBe(0); // idempotent
  });

  it('a checkpoint never reopens or overwrites a finished run', async () => {
    const date = '2031-06-06';
    const p = await newPlayer('Closed');
    await instance.repo.startDailyRun({ playerId: p.playerId, date });
    await instance.repo.finishDailyRun({
      playerId: p.playerId,
      date,
      score: 9,
      timeSeconds: 3,
      hexesClaimed: 2,
      moves: [],
    });
    expect(await instance.repo.checkpointDailyRun({ playerId: p.playerId, date, score: 999, hexesClaimed: 9 })).toBe(
      false,
    );
    expect((await instance.repo.getDailyRun(p.playerId, date)).score).toBe(9);
  });
});

describe('leaderboard', () => {
  async function finishedRun(nickname, score, timeSeconds, date) {
    const p = await newPlayer(nickname);
    await instance.repo.startDailyRun({ playerId: p.playerId, date });
    await instance.repo.finishDailyRun({ playerId: p.playerId, date, score, timeSeconds, hexesClaimed: 1, moves: [] });
    return p;
  }

  it('orders by score desc then time asc, shares rank on exact ties, ignores unfinished runs', async () => {
    const date = '2030-01-15';
    await finishedRun('Low', 10, 5, date);
    const best = await finishedRun('Best', 99, 80, date);
    await finishedRun('FastTie', 50, 30, date);
    await finishedRun('SlowTie', 50, 60, date);
    await finishedRun('Twin', 50, 60, date);
    const ghost = await newPlayer('Ghost');
    await instance.repo.startDailyRun({ playerId: ghost.playerId, date });

    instance.leaderboard.invalidate(date);
    const res = await fetch(`${base}/api/leaderboard/daily?date=${date}`);
    const data = await res.json();
    expect(data.date).toBe(date);
    expect(data.leaderboard.map((r) => [r.nickname, r.score, r.timeSeconds, r.rank])).toEqual([
      ['Best', 99, 80, 1],
      ['FastTie', 50, 30, 2],
      ['SlowTie', 50, 60, 3],
      ['Twin', 50, 60, 3],
      ['Low', 10, 5, 5],
    ]);
    expect(typeof data.leaderboard[0].timestamp).toBe('number');

    const me = await (
      await fetch(`${base}/api/leaderboard/daily/me`, { headers: { Authorization: `Bearer ${best.token}` } })
    ).json();
    expect(me.date).toBe(today());
    expect(me.played).toBe(false);
  });

  it('GET /daily/me reports the signed-in player result and rank', async () => {
    const date = today();
    const p = await finishedRun('Me', 40, 20, date);
    await finishedRun('Ahead', 70, 90, date);
    instance.leaderboard.invalidate(date);
    const me = await (
      await fetch(`${base}/api/leaderboard/daily/me`, { headers: { Authorization: `Bearer ${p.token}` } })
    ).json();
    expect(me).toMatchObject({ date, played: true, status: 'finished', score: 40, timeSeconds: 20 });
    expect(me.rank).toBeGreaterThanOrEqual(2);
  });

  it('marks the signed-in player with isMe without exposing any player id; anonymous responses have no isMe', async () => {
    const date = '2030-03-03';
    const me = await finishedRun('Mine', 80, 40, date);
    const other = await finishedRun('Other', 60, 50, date);
    instance.leaderboard.invalidate(date);
    const url = `${base}/api/leaderboard/daily?date=${date}`;
    const auth = (p) => ({ headers: { Authorization: `Bearer ${p.token}` } });

    const asMe = await (await fetch(url, auth(me))).json();
    expect(asMe.leaderboard.map((r) => [r.nickname, r.isMe])).toEqual([
      ['Mine', true],
      ['Other', false],
    ]);
    // the cached rows are shared: the next viewer gets their own flags
    const asOther = await (await fetch(url, auth(other))).json();
    expect(asOther.leaderboard.map((r) => r.isMe)).toEqual([false, true]);

    const anon = await fetch(url);
    expect(anon.headers.get('vary')).toContain('Authorization');
    const anonBody = await anon.json();
    expect(anonBody.leaderboard.every((r) => !('isMe' in r))).toBe(true);
    const junk = await (await fetch(url, { headers: { Authorization: 'Bearer nonsense' } })).json();
    expect(junk.leaderboard.every((r) => !('isMe' in r))).toBe(true);

    const everything = JSON.stringify([asMe, asOther, anonBody]);
    expect(everything).not.toContain(me.playerId);
    expect(everything).not.toContain(other.playerId);
    expect(Object.keys(asMe.leaderboard[0]).sort()).toEqual(
      ['isMe', 'nickname', 'rank', 'score', 'timeSeconds', 'timestamp'].sort(),
    );
  });

  it('caps the list at 100 entries', async () => {
    const date = '2030-02-01';
    for (let i = 0; i < 105; i++) await finishedRun(`P${i}`, i, 10, date);
    const data = await (await fetch(`${base}/api/leaderboard/daily?date=${date}`)).json();
    expect(data.leaderboard).toHaveLength(100);
    expect(data.leaderboard[0].score).toBe(104);
  });
});

describe('match records', () => {
  it('stores a finished same_screen game with player id, winner, scores, settings and moves', async () => {
    const p = await newPlayer('Local');
    const c = await open(p.token);
    await emitAndWait(
      c,
      'joinRoom',
      { mode: 'same_screen', settings: { chainingEnabled: true, championLocking: false, roundDuration: 0 } },
      ['initSession'],
    );
    expect(await playUntilOver(c, { solo: false })).toBe(true);
    await instance.recorder.drain();

    const rows = instance.repo._matches().filter((m) => m.p1PlayerId === p.playerId);
    expect(rows).toHaveLength(1);
    const over = lastOf(c, 'gameOver').d;
    expect(rows[0]).toMatchObject({
      mode: 'same_screen',
      p2PlayerId: null,
      winner: over.winner,
      p1Score: over.p1Score,
      p2Score: over.p2Score,
      settings: { chainingEnabled: true, championLocking: false, roundDuration: 0 },
    });
    expect(rows[0].moves.length).toBeGreaterThan(0);
    expect(rows[0].endedAt).toBeInstanceOf(Date);
  });

  it('does not record solo games', async () => {
    const before = instance.repo._matches().length;
    const c = await open(undefined);
    await emitAndWait(
      c,
      'joinRoom',
      { mode: 'solo', settings: { chainingEnabled: true, championLocking: false, roundDuration: 0 } },
      ['initSession'],
    );
    expect(await playUntilOver(c, { solo: true })).toBe(true);
    await instance.recorder.drain();
    expect(instance.repo._matches().length).toBe(before);
  });
});

describe('database failures never break the game', () => {
  it('a failing match insert is logged and the game over still arrives', async () => {
    const original = instance.repo.recordMatch;
    instance.repo.recordMatch = async () => {
      throw new Error('db exploded');
    };
    try {
      const c = await open(undefined);
      await emitAndWait(
        c,
        'joinRoom',
        { mode: 'same_screen', settings: { chainingEnabled: true, championLocking: false, roundDuration: 0 } },
        ['initSession'],
      );
      expect(await playUntilOver(c, { solo: false })).toBe(true);
      await instance.recorder.drain();
    } finally {
      instance.repo.recordMatch = original;
    }
  });
});
