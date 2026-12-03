'use strict';
// In-memory repository: development without DATABASE_URL, unit tests and golden sessions.
// Mirrors the semantics of the pg repository (see ./pg.js for the contract).
const crypto = require('node:crypto');

function createMemoryRepository() {
  const players = new Map(); // id -> { id, nickname, createdAt, lastSeenAt }
  const dailyRuns = new Map(); // `${playerId}|${date}` -> run
  const matches = [];
  const siteSessions = new Map(); // sessionId -> { sessionId, visitorId, startedAt, lastSeenAt }
  let finishSeq = 0;

  const key = (playerId, date) => `${playerId}|${date}`;

  return {
    kind: 'memory',

    async ping() {
      return true;
    },
    async assertReady() {},
    async close() {},

    async createPlayer({ nickname }) {
      const player = { id: crypto.randomUUID(), nickname, createdAt: new Date(), lastSeenAt: null };
      players.set(player.id, player);
      return { ...player };
    },

    async getPlayer(id) {
      const p = players.get(id);
      return p ? { ...p } : null;
    },

    async updateNickname(id, nickname) {
      const p = players.get(id);
      if (!p) return null;
      p.nickname = nickname;
      return { ...p };
    },

    // Marks the player as seen; returns false when the player does not exist.
    async touchPlayer(id) {
      const p = players.get(id);
      if (!p) return false;
      p.lastSeenAt = new Date();
      return true;
    },

    async deletePlayer(id) {
      players.delete(id);
      for (const [k, run] of dailyRuns) if (run.playerId === id) dailyRuns.delete(k);
      for (const m of matches) {
        if (m.p1PlayerId === id) m.p1PlayerId = null;
        if (m.p2PlayerId === id) m.p2PlayerId = null;
      }
    },

    // Returns { created: true } or { created: false } when the player already has a run for that date.
    async startDailyRun({ playerId, date }) {
      if (!players.has(playerId)) {
        const err = new Error('player not found');
        err.code = 'PLAYER_NOT_FOUND';
        throw err;
      }
      const k = key(playerId, date);
      if (dailyRuns.has(k)) return { created: false };
      dailyRuns.set(k, {
        playerId,
        date,
        status: 'in_progress',
        score: 0,
        timeSeconds: null,
        hexesClaimed: null,
        moves: null,
        startedAt: new Date(),
        finishedAt: null,
        finishSeq: 0,
      });
      return { created: true };
    },

    // Only an in_progress run can finish; returns true when it did.
    async finishDailyRun({ playerId, date, score, timeSeconds, hexesClaimed, moves }) {
      const run = dailyRuns.get(key(playerId, date));
      if (!run || run.status !== 'in_progress') return false;
      Object.assign(run, {
        status: 'finished',
        score,
        timeSeconds,
        hexesClaimed,
        moves: moves === undefined ? null : JSON.parse(JSON.stringify(moves)),
        finishedAt: new Date(),
        finishSeq: ++finishSeq,
      });
      return true;
    },

    async checkpointDailyRun({ playerId, date, score, hexesClaimed }) {
      const run = dailyRuns.get(key(playerId, date));
      if (!run || run.status !== 'in_progress') return false;
      run.score = score;
      run.hexesClaimed = hexesClaimed;
      return true;
    },

    async finishStaleDailyRuns({ cutoff, maxTimeSeconds }) {
      const dates = new Set();
      let count = 0;
      for (const run of dailyRuns.values()) {
        if (run.status !== 'in_progress' || run.startedAt >= cutoff) continue;
        const elapsed = Math.floor((Date.now() - run.startedAt.getTime()) / 1000);
        run.timeSeconds = Math.min(maxTimeSeconds, Math.max(0, elapsed));
        run.hexesClaimed = run.hexesClaimed || 0;
        run.status = 'finished';
        run.finishedAt = new Date(run.startedAt.getTime() + run.timeSeconds * 1000);
        run.finishSeq = ++finishSeq;
        dates.add(run.date);
        count++;
      }
      return { count, dates: [...dates] };
    },

    async getDailyRun(playerId, date) {
      const run = dailyRuns.get(key(playerId, date));
      return run ? { ...run } : null;
    },

    async getDailyLeaderboard(date, limit) {
      return [...dailyRuns.values()]
        .filter((r) => r.date === date && r.status === 'finished')
        .sort((a, b) => b.score - a.score || a.timeSeconds - b.timeSeconds || a.finishSeq - b.finishSeq)
        .slice(0, limit)
        .map((r) => ({
          playerId: r.playerId,
          nickname: players.get(r.playerId).nickname,
          score: r.score,
          timeSeconds: r.timeSeconds,
          finishedAt: r.finishedAt,
        }));
    },

    // Number of finished runs strictly ahead of (score, timeSeconds) on that date.
    async countFinishedAhead(date, score, timeSeconds) {
      return [...dailyRuns.values()].filter(
        (r) =>
          r.date === date &&
          r.status === 'finished' &&
          (r.score > score || (r.score === score && r.timeSeconds < timeSeconds)),
      ).length;
    },

    async recordMatch(match) {
      matches.push({ ...match, id: matches.length + 1 });
    },

    // Site analytics (see services/analyticsService.js). rows: [{ sessionId, visitorId, startedAt: Date, lastSeenAt: Date }]
    async upsertSiteSessions(rows) {
      for (const r of rows) {
        const cur = siteSessions.get(r.sessionId);
        siteSessions.set(r.sessionId, {
          sessionId: r.sessionId,
          visitorId: cur ? cur.visitorId : r.visitorId,
          startedAt: cur && cur.startedAt < r.startedAt ? cur.startedAt : r.startedAt,
          lastSeenAt: cur && cur.lastSeenAt > r.lastSeenAt ? cur.lastSeenAt : r.lastSeenAt,
        });
      }
    },

    async listSiteSessions(since) {
      return [...siteSessions.values()].filter((s) => s.startedAt >= since).map((s) => ({ ...s }));
    },

    // Returns the number of deleted rows.
    async deleteSiteSessionsBefore(cutoff) {
      let n = 0;
      for (const [id, s] of siteSessions) {
        if (s.startedAt < cutoff) {
          siteSessions.delete(id);
          n++;
        }
      }
      return n;
    },

    // Test helpers.
    _backdateRun(playerId, date, ms) {
      const run = dailyRuns.get(key(playerId, date));
      if (run) run.startedAt = new Date(run.startedAt.getTime() - ms);
    },
    _matches: () => matches.map((m) => ({ ...m })),
  };
}

module.exports = { createMemoryRepository };
