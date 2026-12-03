import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createRequire } from 'node:module';
import {
  connect,
  nextEvent,
  waitFor,
  emitAndWait,
  playUntilOver,
  sleep,
  lastOf,
  RELAXED_LIMITS,
} from './helpers/gameClient.js';

const require = createRequire(import.meta.url);
const { createApp } = require('../src/app.js');
const { buildConfig } = require('../src/config.js');
const engine = require('../src/engine.js');

const GRACE_MS = 400;
const silent = { error() {}, warn() {}, info() {}, debug() {} };
const SETTINGS = { chainingEnabled: true, championLocking: true, roundDuration: 60 };
let instance;
let base;
const clients = [];

beforeAll(async () => {
  const config = buildConfig(
    { SESSION_SECRET: 'unit-test-secret-0123456789' },
    { ...RELAXED_LIMITS, reconnectGraceSeconds: GRACE_MS / 1000, daily: { checkpointIntervalMs: 40 } },
  );
  instance = createApp(config, { logger: silent });
  await new Promise((r) => instance.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${instance.server.address().port}`;
});

afterAll(async () => {
  clients.forEach((c) => c.s.close());
  await instance.shutdown();
});

const open = async (token) => {
  const c = await connect(base, token);
  clients.push(c);
  return c;
};

const count = (c, name) => c.events.filter((x) => x.e === name).length;
const silentFor = async (c, name, ms = 150) => {
  const before = count(c, name);
  await sleep(ms);
  return count(c, name) === before;
};

// Two guests matched online; returns the clients by seat. P1 is the one who queued first.
async function matched(settings = SETTINGS) {
  const [pa, pb] = [await instance.players.create('Aaa'), await instance.players.create('Bbb')];
  const a = await open(pa.token);
  const b = await open(pb.token);
  a.s.emit('findMatch', { settings });
  await nextEvent(a, ['matchmakingQueued']);
  const gotA = nextEvent(a, ['initSession']);
  const gotB = nextEvent(b, ['initSession']);
  b.s.emit('findMatch', { settings });
  await Promise.all([gotA, gotB]);
  return { a, b, pa, pb, roomOf: () => instance.rooms.roomOf(pa.playerId) };
}

function firstMove(c) {
  const hex = c.board.find((h) => h.owner === 0);
  const champName = Object.keys(engine.CHAMPIONS).find((n) => engine.matchesCriteria(n, hex.criteriaObj.name));
  return { hexId: hex.id, champName };
}

describe('online 2-player reconnect', () => {
  it('pauses the clock while the player on turn is away and continues from the remaining time', async () => {
    const { a, b, pa } = await matched();
    const room = instance.rooms.roomOf(pa.playerId);
    expect(room.currentPlayer).toBe(1);

    a.s.disconnect();
    const away = await nextEvent(b, ['opponentConnectionChanged']);
    expect(away.d).toMatchObject({ playerNum: 1, connected: false });
    expect(away.d.reconnectDeadline).toBeGreaterThan(Date.now());
    const paused = (await waitFor(b, 'turnTimer', { where: (x) => x.d.paused })).d;
    expect(paused).toMatchObject({ paused: true, turnEndsAt: null, currentPlayer: 1 });
    expect(paused.remainingMs).toBeGreaterThan(55000);
    expect(count(b, 'playerDisconnected')).toBe(0);

    await sleep(100);
    const a2 = await open(pa.token);
    const resume = await waitFor(a2, 'resumeSession');
    expect(resume.d).toMatchObject({ playerNum: 1, isSpectator: false, mode: 'online_summoners', gameStarted: true });
    expect(resume.d.paused).toBe(false);
    expect(resume.d.turnEndsAt).toBeGreaterThan(Date.now() + 50000);
    expect(resume.d.rematchNeeded).toBe(2);

    const back = await waitFor(b, 'opponentConnectionChanged', { where: (x) => x.d.connected });
    expect(back.d).toEqual({ playerNum: 1, connected: true, reconnectDeadline: null });
    const resumed = (await waitFor(a2, 'turnTimer')).d;
    expect(resumed.paused).toBe(false);
    expect(resumed.turnEndsAt - resumed.serverNow).toBeGreaterThan(paused.remainingMs - 400);
    expect(resumed.turnEndsAt - resumed.serverNow).toBeLessThanOrEqual(paused.remainingMs);

    // the game goes on, nobody forfeited
    await sleep(GRACE_MS + 100);
    expect(count(b, 'gameOver')).toBe(0);
    const mv = firstMove(a2);
    const ok = await emitAndWait(a2, 'submitMove', mv, ['moveSuccess', 'errorMsg']);
    expect(ok.e).toBe('moveSuccess');
  });

  it('keeps the clock running when the player who is not on turn is away, and starts paused when the turn reaches them', async () => {
    const { a, b, pb } = await matched();
    b.s.disconnect(); // P2 away while P1 is on turn
    const away = await nextEvent(a, ['opponentConnectionChanged']);
    expect(away.d).toMatchObject({ playerNum: 2, connected: false });
    expect(await silentFor(a, 'turnTimer')).toBe(true);

    const pass = await emitAndWait(a, 'submitMove', firstMove(a), ['turnPass', 'errorMsg']);
    expect(pass.e).toBe('turnPass');
    expect(pass.d).toMatchObject({ currentPlayer: 2, paused: true, turnEndsAt: null });

    const b2 = await open(pb.token);
    await waitFor(b2, 'resumeSession');
    const resumed = await waitFor(a, 'turnTimer', { where: (x) => !x.d.paused && x.d.currentPlayer === 2 });
    expect(resumed.d.paused).toBe(false);
    expect(resumed.d.turnEndsAt).toBeGreaterThan(Date.now() + 50000);
  });

  it('forfeits after the grace: opponent wins, gameOver carries the reason and the match is recorded', async () => {
    const { a, b, pa, pb } = await matched();
    const mv = firstMove(a);
    await emitAndWait(a, 'submitMove', mv, ['turnPass']); // P2 on turn now
    b.s.disconnect(); // the player on turn leaves for good
    const t0 = Date.now();
    const over = await nextEvent(a, ['gameOver'], GRACE_MS + 2000);
    expect(Date.now() - t0).toBeGreaterThanOrEqual(GRACE_MS - 50);
    expect(over.d).toMatchObject({
      winner: 1,
      reason: 'forfeit',
      forfeitedPlayerNum: 2,
      forfeitCause: 'disconnect',
      mode: 'online_summoners',
    });
    expect(over.d.p1Score).toBeGreaterThan(over.d.p2Score);
    expect(over.d.optimalChampions.length).toBeGreaterThan(0);
    await waitFor(a, 'playerDisconnected');

    await instance.recorder.drain();
    const rows = instance.repo._matches().filter((m) => m.p1PlayerId === pa.playerId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ winner: 1, p2PlayerId: pb.playerId, mode: 'online_summoners' });
    expect(rows[0].p1Score).toBe(over.d.p1Score);

    // the forfeited player can still read the result, and nothing is playable afterwards
    const b2 = await open(pb.token);
    const resume = (await waitFor(b2, 'resumeSession')).d;
    expect(resume.ended).toBe(true);
    expect(resume.gameOver).toMatchObject({ reason: 'forfeit', winner: 1 });
    const refused = await emitAndWait(a, 'submitMove', firstMove(a), ['errorMsg', 'moveSuccess', 'turnPass']);
    expect(refused.extra).toBe('GAME_OVER');
  });

  it('leaveGame in a running online game forfeits at once: the opponent wins, cause is "left"', async () => {
    const { a, b, pa, pb } = await matched();
    const t0 = Date.now();
    b.s.emit('leaveGame'); // P2 leaves while P1 is on turn
    const over = await nextEvent(a, ['gameOver'], 2000);
    expect(Date.now() - t0).toBeLessThan(GRACE_MS);
    expect(over.d).toMatchObject({ winner: 1, reason: 'forfeit', forfeitedPlayerNum: 2, forfeitCause: 'left' });
    await waitFor(a, 'playerDisconnected');
    await instance.recorder.drain();
    const rows = instance.repo._matches().filter((m) => m.p1PlayerId === pa.playerId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ winner: 1, p2PlayerId: pb.playerId });
  });

  it('leaveGame before the game starts or after it ended does not forfeit; a spectator leaving changes nothing', async () => {
    const [h, g, s] = [
      await instance.players.create('Hst'),
      await instance.players.create('Gst'),
      await instance.players.create('Spc'),
    ];
    const host = await open(h.token);
    const guest = await open(g.token);
    const spec = await open(s.token);
    const created = await emitAndWait(host, 'createRoom', { settings: SETTINGS }, ['initSession']);
    const code = created.d.roomCode;
    host.s.emit('leaveGame'); // alone in the room, game not started
    await sleep(100);
    expect(count(host, 'gameOver')).toBe(0);
    expect(instance.rooms.get(code)).toBeFalsy();

    const created2 = await emitAndWait(host, 'createRoom', { settings: SETTINGS }, ['initSession']);
    const code2 = created2.d.roomCode;
    await emitAndWait(guest, 'joinRoom', { roomCode: code2, mode: 'friend' }, ['initSession']);
    await emitAndWait(spec, 'joinRoom', { roomCode: code2, mode: 'friend' }, ['initSession']);
    spec.s.emit('leaveGame');
    await sleep(100);
    expect(count(host, 'gameOver')).toBe(0);
    expect(instance.rooms.get(code2).ended).toBe(false);

    const room = instance.rooms.get(code2);
    instance.lifecycle.forfeit(room, 2, 'left'); // game over now
    await sleep(50);
    const before = count(host, 'gameOver');
    guest.s.emit('leaveGame');
    await sleep(100);
    expect(count(host, 'gameOver')).toBe(before);
  });

  it('anonymous players get no grace: the opponent is told at once', async () => {
    const a = await open(undefined);
    const b = await open(undefined);
    a.s.emit('findMatch', { settings: SETTINGS });
    await nextEvent(a, ['matchmakingQueued']);
    b.s.emit('findMatch', { settings: SETTINGS });
    await nextEvent(b, ['initSession']);
    a.s.disconnect();
    await nextEvent(b, ['playerDisconnected']);
    expect(count(b, 'opponentConnectionChanged')).toBe(0);
  });

  it('a friend-room spectator with an identity resumes as spectator', async () => {
    const [h, g, s] = [
      await instance.players.create('Host'),
      await instance.players.create('Guest'),
      await instance.players.create('Spec'),
    ];
    const host = await open(h.token);
    const guest = await open(g.token);
    const spec = await open(s.token);
    const created = await emitAndWait(host, 'createRoom', { settings: SETTINGS }, ['initSession']);
    const code = created.d.roomCode;
    await emitAndWait(guest, 'joinRoom', { roomCode: code, mode: 'friend' }, ['initSession']);
    const joined = await emitAndWait(spec, 'joinRoom', { roomCode: code, mode: 'friend' }, ['initSession']);
    expect(joined.d.isSpectator).toBe(true);
    spec.s.disconnect();
    await sleep(80);
    const spec2 = await open(s.token);
    const resume = (await waitFor(spec2, 'resumeSession')).d;
    expect(resume).toMatchObject({ isSpectator: true, playerNum: 0, roomCode: code, gameStarted: true });
    expect(count(host, 'opponentConnectionChanged')).toBe(0); // spectators are invisible to the players
  });
});

describe('single-client reconnect', () => {
  it('a refresh keeps the solo game; resumeSession carries the whole state', async () => {
    const p = await instance.players.create('Solo');
    const c = await open(p.token);
    await emitAndWait(c, 'joinRoom', { mode: 'solo', settings: SETTINGS }, ['initSession']);
    const mv = firstMove(c);
    const ok = await emitAndWait(c, 'submitMove', mv, ['moveSuccess']);
    c.s.disconnect();
    await sleep(80);
    expect(instance.rooms.roomOf(p.playerId).paused).toBe(true); // nobody is playing: the clock waits

    const c2 = await open(p.token);
    const r = (await waitFor(c2, 'resumeSession')).d;
    expect(r).toMatchObject({
      playerNum: 1,
      isSpectator: false,
      mode: 'solo',
      isDaily: false,
      gameStarted: true,
      ended: false,
      gameOver: null,
      soloPoints: ok.d.soloPoints,
      currentPlayer: 1,
      totalDuration: 60,
      paused: false,
      rematchNeeded: 1,
    });
    expect(r.turnEndsAt).toBeGreaterThan(Date.now() + 50000);
    expect(r.usedChampions).toContain(mv.champName.toString());
    expect(r.board.filter((h) => h.owner !== 0).length).toBe(ok.d.uniqueClaimed);
    expect(r.claimedChampions[mv.hexId]).toContain(mv.champName);
    expect(r.hexClaimCounts[mv.hexId]).toBe(1);
    expect(r.soloStats.totalPoints).toBe(ok.d.soloPoints);
    expect(r.stats.moves).toHaveLength(1);
    expect(r.championPool.length).toBeGreaterThan(100);

    const turn = (await waitFor(c2, 'turnTimer')).d;
    expect(turn.paused).toBe(false);
    expect(turn.turnEndsAt).toBeGreaterThan(Date.now() + 50000);
    expect(instance.rooms.roomOf(p.playerId).paused).toBe(false);

    const next = c2.board.find((h) => h.owner === 0);
    const champ = Object.keys(engine.CHAMPIONS).find(
      (n) => !c2.used.has(n) && engine.matchesCriteria(n, next.criteriaObj.name),
    );
    expect(
      (await emitAndWait(c2, 'submitMove', { hexId: next.id, champName: champ }, ['moveSuccess', 'hexVibrate'])).e,
    ).toBe('moveSuccess');
  });

  it('the room is closed when the player does not come back within the grace', async () => {
    const p = await instance.players.create('Gone');
    const c = await open(p.token);
    await emitAndWait(c, 'joinRoom', { mode: 'same_screen', settings: SETTINGS }, ['initSession']);
    c.s.disconnect();
    await sleep(GRACE_MS + 150);
    expect(instance.rooms.roomOf(p.playerId)).toBeNull();
    const c2 = await open(p.token);
    expect(await silentFor(c2, 'resumeSession')).toBe(true);
  });

  it('the daily clock keeps running while away and the run survives a refresh inside the grace', async () => {
    const p = await instance.players.create('DailyRefresh');
    const c = await open(p.token);
    const start = await emitAndWait(c, 'joinRoom', { mode: 'daily_solo' }, ['initSession']);
    const endsAt = start.d.turnEndsAt;
    expect(endsAt).toBeGreaterThan(Date.now() + 140000);
    c.s.disconnect();
    await sleep(100);
    const room = instance.rooms.roomOf(p.playerId);
    expect(room.paused).toBe(false);

    const c2 = await open(p.token);
    const r = (await waitFor(c2, 'resumeSession')).d;
    expect(r).toMatchObject({
      isDaily: true,
      mode: 'daily_solo',
      paused: false,
      turnEndsAt: endsAt,
      totalDuration: 150,
    });
    expect((await instance.repo.getDailyRun(p.playerId, engine.getDailyDateKey())).status).toBe('in_progress');

    // an expired clock while away: the finished run is waiting on the next connection
    instance.timer.expire(room);
    await instance.daily.drain();
    expect((await instance.repo.getDailyRun(p.playerId, engine.getDailyDateKey())).status).toBe('finished');
  });
});

describe('second connection of the same player', () => {
  it('takes the room over; the first connection gets SESSION_REPLACED and goes inert', async () => {
    const p = await instance.players.create('TwoTabs');
    const first = await open(p.token);
    await emitAndWait(first, 'joinRoom', { mode: 'solo', settings: SETTINGS }, ['initSession']);
    const second = await open(p.token);
    const err = await waitFor(first, 'errorMsg', { where: (x) => x.extra === 'SESSION_REPLACED' });
    expect(err.extra).toBe('SESSION_REPLACED');
    const resume = await waitFor(second, 'resumeSession');
    expect(resume.d.mode).toBe('solo');

    // the replaced connection can no longer play, leave, or disturb the room
    first.s.emit('submitMove', firstMove(first));
    first.s.emit('leaveGame');
    await sleep(120);
    expect(count(first, 'moveSuccess')).toBe(0);
    expect(instance.rooms.roomOf(p.playerId)).not.toBeNull();

    first.s.disconnect();
    await sleep(100);
    expect(instance.rooms.roomOf(p.playerId).players[p.playerId].connected).toBe(true);
    expect((await emitAndWait(second, 'submitMove', firstMove(second), ['moveSuccess', 'hexVibrate'])).e).toBe(
      'moveSuccess',
    );
  });
});

describe('game over and rematch gating', () => {
  it('refuses moves after the game ended; rematch only works after it', async () => {
    const c = await open(undefined);
    await emitAndWait(
      c,
      'joinRoom',
      { mode: 'same_screen', settings: { chainingEnabled: true, championLocking: false, roundDuration: 0 } },
      ['initSession'],
    );
    c.s.emit('requestRematch'); // too early: ignored
    await sleep(120);
    expect(count(c, 'rematchStatusUpdate')).toBe(0);
    expect(count(c, 'initSession')).toBe(1);

    expect(await playUntilOver(c, { solo: false })).toBe(true);
    const refused = await emitAndWait(c, 'submitMove', { hexId: c.board[0].id, champName: 'Ahri' }, [
      'errorMsg',
      'moveSuccess',
    ]);
    expect(refused.extra).toBe('GAME_OVER');

    const again = await emitAndWait(c, 'requestRematch', undefined, ['initSession']);
    expect(again.e).toBe('initSession');
    expect(instance.rooms.roomOf(c.s.id).ended).toBe(false);
    expect(lastOf(c, 'gameStart').d.turnStartedAt).toBeGreaterThan(0);
  });
});
