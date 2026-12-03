'use strict';
// PostgreSQL repository (node-postgres, plain SQL). The only module that talks to the database.
// Contract (shared with ./memory.js): see the method list below; dates are 'YYYY-MM-DD' strings.
const { createPool } = require('../pool');
const { isSchemaCurrent, assertSchemaName } = require('../migrate');

function createPgRepository({ databaseUrl, schema = null, logger = console }) {
  const { pool, sanitize } = createPool(databaseUrl, { logger });
  // Table names are qualified instead of relying on search_path: session settings do not survive
  // transaction-mode poolers. `schema` is only used by the integration tests (validated name).
  const t = (name) => (schema ? `${assertSchemaName(schema)}.${name}` : name);

  const playerFromRow = (r) => ({
    id: r.id,
    nickname: r.nickname,
    createdAt: r.created_at,
    lastSeenAt: r.last_seen_at,
  });

  return {
    kind: 'pg',
    pool,
    sanitize,

    async ping() {
      try {
        await pool.query('SELECT 1');
        return true;
      } catch (err) {
        logger.error({ event: 'db_ping_failed', err: sanitize(err && err.message) }, 'db ping failed');
        return false;
      }
    },

    async assertReady() {
      let current;
      try {
        current = await isSchemaCurrent(pool, { schema });
      } catch (err) {
        // eslint-disable-next-line preserve-caught-error -- the raw error may carry connection details; only the sanitised text is kept
        throw new Error(`Cannot reach the database: ${sanitize(err && err.message)}`);
      }
      if (!current) throw new Error('Database schema is missing or outdated. Run "npm run db:migrate" first.');
    },

    async close() {
      await pool.end();
    },

    async createPlayer({ nickname }) {
      const { rows } = await pool.query(
        `INSERT INTO ${t('players')} (nickname) VALUES ($1) RETURNING id, nickname, created_at, last_seen_at`,
        [nickname],
      );
      return playerFromRow(rows[0]);
    },

    async getPlayer(id) {
      const { rows } = await pool.query(
        `SELECT id, nickname, created_at, last_seen_at FROM ${t('players')} WHERE id = $1`,
        [id],
      );
      return rows[0] ? playerFromRow(rows[0]) : null;
    },

    async updateNickname(id, nickname) {
      const { rows } = await pool.query(
        `UPDATE ${t('players')} SET nickname = $2 WHERE id = $1 RETURNING id, nickname, created_at, last_seen_at`,
        [id, nickname],
      );
      return rows[0] ? playerFromRow(rows[0]) : null;
    },

    async touchPlayer(id) {
      const { rowCount } = await pool.query(`UPDATE ${t('players')} SET last_seen_at = now() WHERE id = $1`, [id]);
      return rowCount > 0;
    },

    async deletePlayer(id) {
      await pool.query(`DELETE FROM ${t('players')} WHERE id = $1`, [id]);
    },

    async startDailyRun({ playerId, date }) {
      try {
        const { rowCount } = await pool.query(
          `INSERT INTO ${t('daily_runs')} (player_id, date, status) VALUES ($1, $2::date, 'in_progress')
           ON CONFLICT (player_id, date) DO NOTHING`,
          [playerId, date],
        );
        return { created: rowCount > 0 };
      } catch (err) {
        if (err.code === '23503') {
          const e = new Error('player not found');
          e.code = 'PLAYER_NOT_FOUND';
          throw e;
        }
        throw err;
      }
    },

    async finishDailyRun({ playerId, date, score, timeSeconds, hexesClaimed, moves }) {
      const { rowCount } = await pool.query(
        `UPDATE ${t('daily_runs')}
         SET status = 'finished', score = $3, time_seconds = $4, hexes_claimed = $5, moves = $6::jsonb, finished_at = now()
         WHERE player_id = $1 AND date = $2::date AND status = 'in_progress'`,
        [playerId, date, score, timeSeconds, hexesClaimed, JSON.stringify(moves === undefined ? null : moves)],
      );
      return rowCount > 0;
    },

    // Progress snapshot of an open run (survives a crash); no-op once the run finished.
    async checkpointDailyRun({ playerId, date, score, hexesClaimed }) {
      const { rowCount } = await pool.query(
        `UPDATE ${t('daily_runs')} SET score = $3, hexes_claimed = $4
         WHERE player_id = $1 AND date = $2::date AND status = 'in_progress'`,
        [playerId, date, score, hexesClaimed],
      );
      return rowCount > 0;
    },

    // Closes runs left open by a crash: started before `cutoff`, finished with their last checkpoint,
    // time = min(maxTimeSeconds, seconds since the start). Returns { count, dates }.
    async finishStaleDailyRuns({ cutoff, maxTimeSeconds }) {
      const { rows } = await pool.query(
        `UPDATE ${t('daily_runs')}
         SET status = 'finished',
             time_seconds = LEAST($2::int, GREATEST(0, floor(extract(epoch FROM (now() - started_at)))::int)),
             hexes_claimed = COALESCE(hexes_claimed, 0),
             finished_at = started_at + LEAST($2::int, GREATEST(0, floor(extract(epoch FROM (now() - started_at)))::int)) * interval '1 second'
         WHERE status = 'in_progress' AND started_at < $1
         RETURNING to_char(date, 'YYYY-MM-DD') AS date`,
        [cutoff, maxTimeSeconds],
      );
      return { count: rows.length, dates: [...new Set(rows.map((r) => r.date))] };
    },

    async getDailyRun(playerId, date) {
      const { rows } = await pool.query(
        `SELECT status, score, time_seconds, hexes_claimed, started_at, finished_at
         FROM ${t('daily_runs')} WHERE player_id = $1 AND date = $2::date`,
        [playerId, date],
      );
      const r = rows[0];
      if (!r) return null;
      return {
        playerId,
        date,
        status: r.status,
        score: r.score,
        timeSeconds: r.time_seconds,
        hexesClaimed: r.hexes_claimed,
        startedAt: r.started_at,
        finishedAt: r.finished_at,
      };
    },

    async getDailyLeaderboard(date, limit) {
      const { rows } = await pool.query(
        `SELECT r.player_id, p.nickname, r.score, r.time_seconds, r.finished_at
         FROM ${t('daily_runs')} r JOIN ${t('players')} p ON p.id = r.player_id
         WHERE r.date = $1::date AND r.status = 'finished'
         ORDER BY r.score DESC, r.time_seconds ASC, r.finished_at ASC
         LIMIT $2`,
        [date, limit],
      );
      return rows.map((r) => ({
        playerId: r.player_id,
        nickname: r.nickname,
        score: r.score,
        timeSeconds: r.time_seconds,
        finishedAt: r.finished_at,
      }));
    },

    async countFinishedAhead(date, score, timeSeconds) {
      const { rows } = await pool.query(
        `SELECT count(*)::int AS n FROM ${t('daily_runs')}
         WHERE date = $1::date AND status = 'finished' AND (score > $2 OR (score = $2 AND time_seconds < $3))`,
        [date, score, timeSeconds],
      );
      return rows[0].n;
    },

    // Site analytics. Batched upsert (one statement per chunk); an existing row keeps the earliest start / latest beat.
    async upsertSiteSessions(rows) {
      for (let i = 0; i < rows.length; i += 1000) {
        const chunk = rows.slice(i, i + 1000);
        await pool.query(
          `INSERT INTO ${t('site_sessions')} (session_id, visitor_id, started_at, last_seen_at)
           SELECT * FROM unnest($1::uuid[], $2::uuid[], $3::timestamptz[], $4::timestamptz[])
           ON CONFLICT (session_id) DO UPDATE SET
             started_at = LEAST(${t('site_sessions')}.started_at, EXCLUDED.started_at),
             last_seen_at = GREATEST(${t('site_sessions')}.last_seen_at, EXCLUDED.last_seen_at)`,
          [
            chunk.map((r) => r.sessionId),
            chunk.map((r) => r.visitorId),
            chunk.map((r) => r.startedAt),
            chunk.map((r) => r.lastSeenAt),
          ],
        );
      }
    },

    async listSiteSessions(since) {
      const { rows } = await pool.query(
        `SELECT session_id, visitor_id, started_at, last_seen_at FROM ${t('site_sessions')}
         WHERE started_at >= $1 LIMIT 500000`,
        [since],
      );
      return rows.map((r) => ({
        sessionId: r.session_id,
        visitorId: r.visitor_id,
        startedAt: r.started_at,
        lastSeenAt: r.last_seen_at,
      }));
    },

    async deleteSiteSessionsBefore(cutoff) {
      const { rowCount } = await pool.query(`DELETE FROM ${t('site_sessions')} WHERE started_at < $1`, [cutoff]);
      return rowCount;
    },

    async recordMatch(m) {
      await pool.query(
        `INSERT INTO ${t('matches')}
           (mode, room_code, settings, p1_player_id, p2_player_id, winner, p1_score, p2_score, moves, started_at, ended_at)
         VALUES ($1, $2, $3::jsonb, $4, $5, $6, $7, $8, $9::jsonb, $10, $11)`,
        [
          m.mode,
          m.roomCode,
          JSON.stringify(m.settings),
          m.p1PlayerId,
          m.p2PlayerId,
          m.winner,
          m.p1Score,
          m.p2Score,
          JSON.stringify(m.moves),
          m.startedAt,
          m.endedAt,
        ],
      );
    },
  };
}

module.exports = { createPgRepository };
