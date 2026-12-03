'use strict';
// Daily leaderboard read model over the repository. Short per-date cache keeps free-tier DB load low;
// it is dropped whenever a run finishes in this process.

const MAX_ENTRIES = 100;
const CACHE_TTL_MS = 5000;
const MAX_CACHED_DATES = 8;

function createLeaderboardService({ repo, now = () => Date.now() }) {
  const cache = new Map(); // date -> { at, rows }

  // Equal (score, time) share a rank; the next distinct result continues at its position.
  function rankRows(rows) {
    return rows.map((r, i) => {
      const prev = rows[i - 1];
      const same = prev && prev.score === r.score && prev.timeSeconds === r.timeSeconds;
      r.rank = same ? prev.rank : i + 1;
      return r;
    });
  }

  // Public shape of cached rows. The cache holds player ids; they never leave this function:
  // `isMe` is computed per request (only when a valid viewer is given) and the id is dropped.
  function present(rows, viewerId) {
    return rows.map(({ playerId, ...pub }) => (viewerId === undefined ? pub : { ...pub, isMe: playerId === viewerId }));
  }

  async function getDaily(date, viewerId) {
    const hit = cache.get(date);
    if (hit && now() - hit.at < CACHE_TTL_MS) return present(hit.rows, viewerId);
    const raw = await repo.getDailyLeaderboard(date, MAX_ENTRIES);
    const rows = rankRows(
      raw.map((r) => ({
        playerId: r.playerId,
        nickname: r.nickname,
        score: r.score,
        timeSeconds: r.timeSeconds,
        timestamp: r.finishedAt instanceof Date ? r.finishedAt.getTime() : Number(r.finishedAt) || 0,
      })),
    );
    if (cache.size >= MAX_CACHED_DATES) cache.delete(cache.keys().next().value);
    cache.set(date, { at: now(), rows });
    return present(rows, viewerId);
  }

  // The player's own result for a date, with rank among all finished runs (not limited to the top 100).
  async function getMine(playerId, date) {
    const run = await repo.getDailyRun(playerId, date);
    if (!run) return { date, played: false };
    const out = {
      date,
      played: true,
      status: run.status,
      score: run.score,
      timeSeconds: run.timeSeconds,
      hexesClaimed: run.hexesClaimed,
      rank: null,
    };
    if (run.status === 'finished') out.rank = (await repo.countFinishedAhead(date, run.score, run.timeSeconds)) + 1;
    return out;
  }

  return {
    getDaily,
    getMine,
    invalidate(date) {
      cache.delete(date);
    },
  };
}

module.exports = { createLeaderboardService, MAX_ENTRIES };
