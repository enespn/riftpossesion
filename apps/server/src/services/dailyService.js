'use strict';
// Server-authoritative Daily Solo runs: one row per (player, UTC date). Score, time and hex count
// are taken from the room state the server itself maintains, never from the client.

const RETRY_DELAYS_MS = [200, 1000];
const DAILY_SECONDS = 150;

// options:
//   checkpointIntervalMs  at most one progress write per run per interval
//   staleAfterSeconds     an `in_progress` run older than this is closed by cleanupStale()
function createDailyService({
  repo,
  leaderboard,
  logger,
  now = () => Date.now(),
  retryDelays = RETRY_DELAYS_MS,
  checkpointIntervalMs = 5000,
  staleAfterSeconds = DAILY_SECONDS + 45 + 60,
}) {
  const pending = new Set(); // in-flight writes (awaited on shutdown)
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // Reserve today's attempt. { ok: true } or { ok: false, code } ('DAILY_ALREADY_PLAYED' | 'AUTH_REQUIRED').
  // The UNIQUE(player_id, date) constraint is the last line of defence against concurrent starts.
  async function begin({ playerId, date }) {
    if (!playerId) return { ok: false, code: 'AUTH_REQUIRED' };
    try {
      const { created } = await repo.startDailyRun({ playerId, date });
      return created ? { ok: true } : { ok: false, code: 'DAILY_ALREADY_PLAYED' };
    } catch (err) {
      if (err && err.code === 'PLAYER_NOT_FOUND') return { ok: false, code: 'AUTH_REQUIRED' };
      throw err;
    }
  }

  async function write(args) {
    for (let attempt = 0; ; attempt++) {
      try {
        await repo.finishDailyRun(args);
        leaderboard.invalidate(args.date);
        return;
      } catch (err) {
        if (attempt >= retryDelays.length) {
          logger.error({ event: 'daily_save_failed', err: err && err.message }, 'failed to save daily run');
          return;
        }
        await sleep(retryDelays[attempt]);
      }
    }
  }

  function track(promise) {
    pending.add(promise);
    promise.finally(() => pending.delete(promise));
    return promise;
  }

  // The room's run started now (its row was reserved by begin()).
  function attach(room, { playerId, date }) {
    room.dailyRun = {
      playerId,
      date,
      startedAtMs: now(),
      finished: false,
      dirty: false,
      lastCheckpointAt: 0,
      checkpointTimer: null,
      checkpointInFlight: false,
    };
  }

  // Score checkpoint, so a crash does not lose the run's progress. Called after every counted move; the write is
  // debounced (one per interval), asynchronous, and never blocks or breaks the game.
  function flush(room) {
    const run = room.dailyRun;
    if (!run) return;
    run.checkpointTimer = null;
    if (run.finished || !run.dirty) return;
    run.dirty = false;
    run.lastCheckpointAt = now();
    run.checkpointInFlight = true;
    track(
      repo
        .checkpointDailyRun({
          playerId: run.playerId,
          date: run.date,
          score: room.soloStats.totalPoints,
          hexesClaimed: room.soloStats.uniqueClaimedCount || 0,
        })
        .catch((err) => logger.warn({ event: 'daily_checkpoint_failed', err: err && err.message }, 'checkpoint failed'))
        .finally(() => {
          run.checkpointInFlight = false;
          if (run.dirty && !run.finished) schedule(room);
        }),
    );
  }

  function schedule(room) {
    const run = room.dailyRun;
    if (run.checkpointTimer || run.checkpointInFlight) return;
    const wait = Math.max(0, run.lastCheckpointAt + checkpointIntervalMs - now());
    run.checkpointTimer = setTimeout(() => flush(room), wait);
    if (run.checkpointTimer.unref) run.checkpointTimer.unref();
  }

  function noteProgress(room) {
    const run = room.dailyRun;
    if (!run || run.finished) return;
    run.dirty = true;
    schedule(room);
  }

  // Marks the room's run finished with the room's current score. Idempotent; the write happens
  // in the background and never throws. Returns a promise that resolves once the write settled.
  // time_seconds = end - start on the server clock, clamped to 0..roundDuration.
  function finishRoom(room) {
    const run = room.dailyRun;
    if (!run || run.finished) return Promise.resolve();
    run.finished = true;
    if (run.checkpointTimer) clearTimeout(run.checkpointTimer);
    run.checkpointTimer = null;
    const elapsed = Math.ceil((now() - run.startedAtMs) / 1000);
    const timeSeconds = Math.max(0, Math.min(elapsed, room.roundDuration));
    return track(
      write({
        playerId: run.playerId,
        date: run.date,
        score: room.soloStats.totalPoints,
        timeSeconds,
        hexesClaimed: room.soloStats.uniqueClaimedCount || 0,
        moves: room.stats ? room.stats.moves : [],
      }),
    );
  }

  // A run was reserved but the room never started (client vanished meanwhile): close it with no score.
  function abandon({ playerId, date }) {
    return track(write({ playerId, date, score: 0, timeSeconds: 0, hexesClaimed: 0, moves: [] }));
  }

  // Closes `in_progress` runs left behind by a crash: last checkpoint score, time = min(150, since start).
  async function cleanupStale() {
    try {
      const cutoff = new Date(now() - staleAfterSeconds * 1000);
      const { count, dates } = await repo.finishStaleDailyRuns({ cutoff, maxTimeSeconds: DAILY_SECONDS });
      for (const d of dates) leaderboard.invalidate(d);
      if (count > 0) logger.info({ event: 'daily_stale_closed', count }, 'closed stale daily runs');
      return count;
    } catch (err) {
      logger.error({ event: 'daily_cleanup_failed', err: err && err.message }, 'stale daily run cleanup failed');
      return 0;
    }
  }

  return {
    begin,
    attach,
    noteProgress,
    finishRoom,
    abandon,
    cleanupStale,
    drain: () => Promise.allSettled([...pending]),
  };
}

module.exports = { createDailyService, DAILY_SECONDS };
