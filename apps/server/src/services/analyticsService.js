'use strict';
// Anonymous site analytics. Active sessions live in memory and are flushed to the repository in batches, so the
// (scale-to-zero) database is only woken every few minutes and only when there is something new.
// Nothing personal is stored: random visitor/session ids and timestamps only (no IP, no user agent).

const DAY_MS = 24 * 60 * 60 * 1000;
const SESSION_CAP_MS = 3 * 60 * 60 * 1000; // a session counts for at most 3 h
const MIN_SESSION_MS = 1000; // shorter sessions are ignored in the average
const LIVE_WINDOW_MS = 90 * 1000;
const RETENTION_MS = 90 * DAY_MS;
const RETENTION_EVERY_MS = DAY_MS;
const EVICT_IDLE_MS = 10 * 60 * 1000; // flushed sessions idle this long leave memory
const MAX_ACTIVE_SESSIONS = 20000;
const DAILY_DAYS = 30;

const utcDayStart = (ms) => Math.floor(ms / DAY_MS) * DAY_MS;
const dateKey = (ms) => new Date(ms).toISOString().slice(0, 10);

function summarize(sessions) {
  const visitors = new Set();
  let durationSum = 0;
  let durationCount = 0;
  for (const s of sessions) {
    visitors.add(s.visitorId);
    const d = Math.min(s.lastSeenAt - s.startedAt, SESSION_CAP_MS);
    if (d >= MIN_SESSION_MS) {
      durationSum += d;
      durationCount++;
    }
  }
  return {
    visitors: visitors.size,
    sessions: sessions.length,
    avgDurationSec: durationCount ? Math.round(durationSum / durationCount / 1000) : 0,
  };
}

function createAnalyticsService({
  repo,
  logger,
  now = Date.now,
  flushIntervalMs = 5 * 60 * 1000,
  maxActive = MAX_ACTIVE_SESSIONS,
}) {
  const active = new Map(); // sessionId -> { visitorId, startedAt, lastSeenAt, dirty }
  let timer = null;
  let flushing = null;
  let lastRetentionAt = 0;

  // type: 'start' | 'beat' | 'end'. Returns true when the hit changed state.
  function record({ visitorId, sessionId, type }) {
    const t = now();
    const s = active.get(sessionId);
    if (s) {
      if (s.visitorId !== visitorId) return false; // an id cannot move to another visitor
      if (t > s.lastSeenAt) s.lastSeenAt = t;
      s.dirty = true;
      return true;
    }
    if (type === 'end') return false; // an end without a known session carries no information
    if (active.size >= maxActive) return false;
    active.set(sessionId, { visitorId, startedAt: t, lastSeenAt: t, dirty: true });
    return true;
  }

  async function flush() {
    if (flushing) return flushing;
    flushing = (async () => {
      const t = now();
      const batch = [];
      for (const [sessionId, s] of active) {
        if (s.dirty) batch.push({ sessionId, visitorId: s.visitorId, startedAt: s.startedAt, lastSeenAt: s.lastSeenAt });
      }
      if (batch.length === 0) return { flushed: 0, deleted: 0 };
      try {
        await repo.upsertSiteSessions(
          batch.map((r) => ({ ...r, startedAt: new Date(r.startedAt), lastSeenAt: new Date(r.lastSeenAt) })),
        );
        for (const r of batch) {
          const s = active.get(r.sessionId);
          if (s && s.lastSeenAt === r.lastSeenAt) s.dirty = false; // newer beats during the write stay dirty
        }
        for (const [sessionId, s] of active) if (!s.dirty && t - s.lastSeenAt > EVICT_IDLE_MS) active.delete(sessionId);
        let deleted = 0;
        if (t - lastRetentionAt >= RETENTION_EVERY_MS) {
          deleted = await repo.deleteSiteSessionsBefore(new Date(t - RETENTION_MS));
          lastRetentionAt = t;
        }
        return { flushed: batch.length, deleted };
      } catch (err) {
        // Data stays dirty in memory and is retried on the next tick.
        logger.error({ event: 'analytics_flush_failed', err: err && err.message }, 'analytics flush failed');
        return { flushed: 0, deleted: 0, error: true };
      }
    })().finally(() => {
      flushing = null;
    });
    return flushing;
  }

  function start() {
    if (timer) return;
    timer = setInterval(() => flush(), flushIntervalMs);
    if (timer.unref) timer.unref();
  }

  async function stop() {
    if (timer) clearInterval(timer);
    timer = null;
    await flush();
  }

  async function stats() {
    const t = now();
    const todayStart = utcDayStart(t);
    const since30 = todayStart - (DAILY_DAYS - 1) * DAY_MS;
    const merged = new Map();
    for (const r of await repo.listSiteSessions(new Date(since30))) {
      merged.set(r.sessionId, {
        visitorId: r.visitorId,
        startedAt: new Date(r.startedAt).getTime(),
        lastSeenAt: new Date(r.lastSeenAt).getTime(),
      });
    }
    for (const [sessionId, s] of active) {
      const cur = merged.get(sessionId);
      merged.set(sessionId, {
        visitorId: s.visitorId,
        startedAt: cur ? Math.min(cur.startedAt, s.startedAt) : s.startedAt,
        lastSeenAt: cur ? Math.max(cur.lastSeenAt, s.lastSeenAt) : s.lastSeenAt,
      });
    }
    const all = [...merged.values()].filter((s) => s.startedAt >= since30);

    const byDay = new Map();
    for (const s of all) {
      const k = dateKey(s.startedAt);
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k).push(s);
    }
    const daily = [];
    for (let i = 0; i < DAILY_DAYS; i++) {
      const k = dateKey(since30 + i * DAY_MS);
      daily.push({ date: k, ...summarize(byDay.get(k) || []) });
    }

    const since7 = todayStart - 6 * DAY_MS;
    return {
      liveNow: all.filter((s) => t - s.lastSeenAt <= LIVE_WINDOW_MS).length,
      today: summarize(all.filter((s) => s.startedAt >= todayStart)),
      last7d: summarize(all.filter((s) => s.startedAt >= since7)),
      last30d: summarize(all),
      daily,
      generatedAt: new Date(t).toISOString(),
    };
  }

  return { record, flush, start, stop, stats, _activeSize: () => active.size };
}

module.exports = { createAnalyticsService, SESSION_CAP_MS };
