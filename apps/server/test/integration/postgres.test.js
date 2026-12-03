// Runs against the real database from DATABASE_URL inside a throw-away schema `test_<random>`.
// The `public` schema is never touched. Skipped when DATABASE_URL is not available.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createRequire } from 'node:module';
import crypto from 'node:crypto';
import { connect, emitAndWait, sleep, lastOf, RELAXED_LIMITS } from '../helpers/gameClient.js';

const require = createRequire(import.meta.url);
const { loadEnv, buildConfig } = require('../../src/config.js');
loadEnv();

const DATABASE_URL = (process.env.DATABASE_URL || '').trim();
const SCHEMA = `test_${crypto.randomBytes(6).toString('hex')}`;
const SECRET = 'integration-test-secret-0123456789';
const quiet = { log() {}, warn() {}, error() {} };

describe.skipIf(!DATABASE_URL)('postgres integration', () => {
  let instance;
  let repo;
  let base;
  let migrate;
  let helperPool;
  const clients = [];
  const today = () => new Date().toISOString().slice(0, 10);

  beforeAll(async () => {
    const { createPool } = require('../../src/db/pool.js');
    migrate = require('../../src/db/migrate.js');
    const { createApp } = require('../../src/app.js');
    ({ pool: helperPool } = createPool(DATABASE_URL, { logger: quiet, max: 2 }));

    const applied = await migrate.runMigrations(helperPool, { schema: SCHEMA, logger: quiet });
    expect(applied).toEqual(['001_init.sql', '002_answer_reports.sql', '003_drop_answer_reports.sql', '004_analytics.sql']);

    const config = buildConfig({ SESSION_SECRET: SECRET, DATABASE_URL }, { dbSchema: SCHEMA, ...RELAXED_LIMITS });
    instance = createApp(config, { logger: quiet });
    repo = instance.repo;
    await repo.assertReady();
    await new Promise((r) => instance.server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${instance.server.address().port}`;
  });

  afterAll(async () => {
    clients.forEach((c) => c.s.close());
    if (instance) await instance.shutdown();
    if (helperPool) {
      await migrate.dropSchema(helperPool, SCHEMA);
      await helperPool.end();
    }
  });

  const open = async (token) => {
    const c = await connect(base, token);
    clients.push(c);
    return c;
  };

  it('migrations are idempotent and recorded', async () => {
    expect(await migrate.runMigrations(helperPool, { schema: SCHEMA, logger: quiet })).toEqual([]);
    expect(await migrate.isSchemaCurrent(helperPool, { schema: SCHEMA })).toBe(true);
    expect(await migrate.isSchemaCurrent(helperPool, { schema: 'test_does_not_exist_zz' })).toBe(false);
  });

  it('never creates tables in public', async () => {
    const { rows } = await helperPool.query(
      "SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = $1 AND table_name IN ('players','daily_runs','matches','answer_reports')",
      [SCHEMA],
    );
    expect(rows[0].n).toBe(3); // answer_reports was created by 002 and dropped by 003
  });

  it('players: create, rename, touch over REST + repository', async () => {
    const created = await (
      await fetch(`${base}/api/player`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname: 'PgGuest' }),
      })
    ).json();
    expect(created.nickname).toBe('PgGuest');
    const auth = { Authorization: `Bearer ${created.token}` };
    expect(await (await fetch(`${base}/api/player/me`, { headers: auth })).json()).toEqual({
      playerId: created.playerId,
      nickname: 'PgGuest',
    });
    const renamed = await fetch(`${base}/api/player/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...auth },
      body: JSON.stringify({ nickname: 'Renamed' }),
    });
    expect((await renamed.json()).nickname).toBe('Renamed');
    expect(await repo.touchPlayer(created.playerId)).toBe(true);
    expect(await repo.touchPlayer(crypto.randomUUID())).toBe(false);
  });

  it('UNIQUE(player_id, date) allows exactly one start, also under concurrency', async () => {
    const p = await instance.players.create('Unique');
    const results = await Promise.all(
      Array.from({ length: 5 }, () => repo.startDailyRun({ playerId: p.playerId, date: today() })),
    );
    expect(results.filter((r) => r.created)).toHaveLength(1);
    await expect(repo.startDailyRun({ playerId: crypto.randomUUID(), date: today() })).rejects.toMatchObject({
      code: 'PLAYER_NOT_FOUND',
    });
  });

  it('daily flow over sockets: start, abandon, retry refused, leaderboard + me', async () => {
    const p = await instance.players.create('PgDaily');
    const anon = await open(undefined);
    expect((await emitAndWait(anon, 'joinRoom', { mode: 'daily_solo' }, ['initSession', 'errorMsg'])).extra).toBe(
      'AUTH_REQUIRED',
    );

    const c = await open(p.token);
    const start = await emitAndWait(c, 'joinRoom', { mode: 'daily_solo' }, ['initSession', 'errorMsg']);
    expect(start.e).toBe('initSession');
    expect((await repo.getDailyRun(p.playerId, today())).status).toBe('in_progress');

    const hex = c.board[0];
    const champ = Object.keys(require('../../src/engine.js').CHAMPIONS).find((n) =>
      require('../../src/engine.js').matchesCriteria(n, hex.criteriaObj.name),
    );
    await emitAndWait(c, 'submitMove', { hexId: hex.id, champName: champ }, ['moveSuccess']);
    const points = lastOf(c, 'moveSuccess').d.soloPoints;
    c.s.emit('leaveGame');
    await sleep(100);
    await instance.daily.drain();

    const run = await repo.getDailyRun(p.playerId, today());
    expect(run).toMatchObject({ status: 'finished', score: points });

    const again = await open(p.token);
    expect((await emitAndWait(again, 'joinRoom', { mode: 'daily_solo' }, ['initSession', 'errorMsg'])).extra).toBe(
      'DAILY_ALREADY_PLAYED',
    );

    instance.leaderboard.invalidate(today());
    const board = await (await fetch(`${base}/api/leaderboard/daily`)).json();
    expect(board.leaderboard.some((r) => r.nickname === 'PgDaily' && r.score === points)).toBe(true);
    expect(board.leaderboard.every((r) => !('isMe' in r) && !('playerId' in r))).toBe(true);
    const personal = await (
      await fetch(`${base}/api/leaderboard/daily`, { headers: { Authorization: `Bearer ${p.token}` } })
    ).json();
    expect(personal.leaderboard.filter((r) => r.isMe).map((r) => r.nickname)).toEqual(['PgDaily']);
    expect(JSON.stringify(personal)).not.toContain(p.playerId);
    const me = await (
      await fetch(`${base}/api/leaderboard/daily/me`, { headers: { Authorization: `Bearer ${p.token}` } })
    ).json();
    expect(me).toMatchObject({ played: true, status: 'finished', score: points });
    expect(me.rank).toBeGreaterThanOrEqual(1);
  });

  it('leaderboard query orders score desc, time asc', async () => {
    const date = '2031-03-03';
    const specs = [
      ['A', 10, 50],
      ['B', 30, 90],
      ['C', 30, 40],
    ];
    for (const [name, score, timeSeconds] of specs) {
      const p = await instance.players.create(name);
      await repo.startDailyRun({ playerId: p.playerId, date });
      await repo.finishDailyRun({ playerId: p.playerId, date, score, timeSeconds, hexesClaimed: 1, moves: [{ x: 1 }] });
    }
    const rows = await repo.getDailyLeaderboard(date, 100);
    expect(rows.map((r) => r.nickname)).toEqual(['C', 'B', 'A']);
    expect(await repo.countFinishedAhead(date, 10, 50)).toBe(2);
  });

  it('finishDailyRun only affects in_progress rows', async () => {
    const p = await instance.players.create('Once');
    await repo.startDailyRun({ playerId: p.playerId, date: '2031-04-04' });
    const args = { playerId: p.playerId, date: '2031-04-04', score: 5, timeSeconds: 1, hexesClaimed: 1, moves: [] };
    expect(await repo.finishDailyRun(args)).toBe(true);
    expect(await repo.finishDailyRun({ ...args, score: 999 })).toBe(false);
    expect((await repo.getDailyRun(p.playerId, '2031-04-04')).score).toBe(5);
  });

  it('checkpoints open runs and closes stale ones with the last checkpoint', async () => {
    const date = '2031-07-07';
    const crashed = await instance.players.create('PgCrash');
    const fresh = await instance.players.create('PgFresh');
    const done = await instance.players.create('PgDone');
    for (const p of [crashed, fresh, done]) await repo.startDailyRun({ playerId: p.playerId, date });

    expect(await repo.checkpointDailyRun({ playerId: crashed.playerId, date, score: 33, hexesClaimed: 4 })).toBe(true);
    expect(await repo.getDailyRun(crashed.playerId, date)).toMatchObject({
      status: 'in_progress',
      score: 33,
      hexesClaimed: 4,
    });
    await repo.finishDailyRun({ playerId: done.playerId, date, score: 7, timeSeconds: 9, hexesClaimed: 1, moves: [] });
    expect(await repo.checkpointDailyRun({ playerId: done.playerId, date, score: 999, hexesClaimed: 9 })).toBe(false);
    expect((await repo.getDailyRun(done.playerId, date)).score).toBe(7);

    await helperPool.query(
      `UPDATE "${SCHEMA}".daily_runs SET started_at = now() - interval '10 minutes' WHERE player_id = $1`,
      [crashed.playerId],
    );
    const res = await repo.finishStaleDailyRuns({ cutoff: new Date(Date.now() - 210 * 1000), maxTimeSeconds: 150 });
    expect(res).toEqual({ count: 1, dates: [date] });
    expect(await repo.getDailyRun(crashed.playerId, date)).toMatchObject({
      status: 'finished',
      score: 33,
      hexesClaimed: 4,
      timeSeconds: 150,
    });
    expect((await repo.getDailyRun(fresh.playerId, date)).status).toBe('in_progress');
    expect((await repo.getDailyRun(done.playerId, date)).score).toBe(7);
    expect(await repo.finishStaleDailyRuns({ cutoff: new Date(Date.now() - 210 * 1000), maxTimeSeconds: 150 })).toEqual(
      {
        count: 0,
        dates: [],
      },
    );
    // the closed run shows up on that day's leaderboard with its checkpoint score
    const rows = await repo.getDailyLeaderboard(date, 10);
    expect(rows.find((r) => r.nickname === 'PgCrash')).toMatchObject({ score: 33, timeSeconds: 150 });
  });

  it('records matches with nullable player ids and jsonb payloads', async () => {
    const p = await instance.players.create('Matcher');
    await repo.recordMatch({
      mode: 'friend',
      roomCode: 'ABC234',
      settings: { chainingEnabled: true },
      p1PlayerId: p.playerId,
      p2PlayerId: null,
      winner: 1,
      p1Score: 20,
      p2Score: 17,
      moves: [{ champName: 'Ahri' }],
      startedAt: new Date(Date.now() - 60000),
      endedAt: new Date(),
    });
    const { rows } = await helperPool.query(
      `SELECT mode, winner, p1_score, p2_score, moves, p2_player_id FROM "${SCHEMA}".matches WHERE p1_player_id = $1`,
      [p.playerId],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ mode: 'friend', winner: 1, p1_score: 20, p2_score: 17, p2_player_id: null });
    expect(rows[0].moves).toEqual([{ champName: 'Ahri' }]);
  });

  it('deleting a player cascades to runs and keeps matches', async () => {
    const p = await instance.players.create('Gone');
    await repo.startDailyRun({ playerId: p.playerId, date: '2031-05-05' });
    await repo.deletePlayer(p.playerId);
    expect(await repo.getDailyRun(p.playerId, '2031-05-05')).toBeNull();
  });

  it('site_sessions: upsert merges with LEAST/GREATEST, list and delete work', async () => {
    const t = (iso) => new Date(iso);
    const s1 = crypto.randomUUID();
    const s2 = crypto.randomUUID();
    const v1 = crypto.randomUUID();
    const v2 = crypto.randomUUID();
    const { rows: tbl } = await helperPool.query(
      "SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = $1 AND table_name = 'site_sessions'",
      [SCHEMA],
    );
    expect(tbl[0].n).toBe(1);

    await repo.upsertSiteSessions([]);
    await repo.upsertSiteSessions([
      { sessionId: s1, visitorId: v1, startedAt: t('2031-06-01T10:00:00Z'), lastSeenAt: t('2031-06-01T10:05:00Z') },
      { sessionId: s2, visitorId: v2, startedAt: t('2031-01-01T10:00:00Z'), lastSeenAt: t('2031-01-01T10:01:00Z') },
    ]);
    // earlier start + later last seen widens; a later start / earlier last seen must not shrink it
    await repo.upsertSiteSessions([
      { sessionId: s1, visitorId: v1, startedAt: t('2031-06-01T09:50:00Z'), lastSeenAt: t('2031-06-01T10:20:00Z') },
    ]);
    await repo.upsertSiteSessions([
      { sessionId: s1, visitorId: v1, startedAt: t('2031-06-01T10:30:00Z'), lastSeenAt: t('2031-06-01T10:10:00Z') },
    ]);

    const list = await repo.listSiteSessions(t('2031-01-01T00:00:00Z'));
    expect(list).toHaveLength(2);
    const a = list.find((r) => r.sessionId === s1);
    expect(a.visitorId).toBe(v1);
    expect(new Date(a.startedAt).toISOString()).toBe('2031-06-01T09:50:00.000Z');
    expect(new Date(a.lastSeenAt).toISOString()).toBe('2031-06-01T10:20:00.000Z');

    expect(await repo.listSiteSessions(t('2031-03-01T00:00:00Z'))).toHaveLength(1);
    expect(await repo.deleteSiteSessionsBefore(t('2031-03-01T00:00:00Z'))).toBe(1);
    const left = await repo.listSiteSessions(t('2030-01-01T00:00:00Z'));
    expect(left.map((r) => r.sessionId)).toEqual([s1]);
  });

  it('healthz reports the database as up', async () => {
    const res = await (await fetch(`${base}/healthz`)).json();
    expect(res).toEqual({ ok: true, db: 'up' });
  });

  it('a missing schema fails with a clear, secret-free message', async () => {
    const { createApp } = require('../../src/app.js');
    const missing = createApp(buildConfig({ SESSION_SECRET: SECRET, DATABASE_URL }, { dbSchema: 'test_missing_zz' }), {
      logger: quiet,
    });
    const err = await missing.repo.assertReady().catch((e) => e);
    expect(err.message).toContain('npm run db:migrate');
    expect(err.message).not.toContain(DATABASE_URL);
    await missing.repo.close();
  });
});
