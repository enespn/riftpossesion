import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRequire } from 'node:module';
import crypto from 'node:crypto';

const require = createRequire(import.meta.url);
const { createAnalyticsService } = require('../src/services/analyticsService.js');
const { createMemoryRepository } = require('../src/db/repositories/memory.js');

const quiet = { info() {}, warn() {}, error() {} };
const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const uuid = () => crypto.randomUUID();

let repo;
let svc;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-06-15T12:00:00Z'));
  repo = createMemoryRepository();
  svc = createAnalyticsService({ repo, logger: quiet });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('aggregation', () => {
  it('counts distinct visitors and sessions, averages durations', async () => {
    const v1 = uuid();
    const v2 = uuid();
    const a = uuid();
    const b = uuid();
    const c = uuid();
    svc.record({ visitorId: v1, sessionId: a, type: 'start' });
    svc.record({ visitorId: v1, sessionId: b, type: 'start' });
    svc.record({ visitorId: v2, sessionId: c, type: 'start' });
    vi.advanceTimersByTime(60 * 1000);
    svc.record({ visitorId: v1, sessionId: a, type: 'beat' }); // 60 s
    vi.advanceTimersByTime(60 * 1000);
    svc.record({ visitorId: v2, sessionId: c, type: 'end' }); // 120 s
    // b never beats again: 0 s, ignored in the average

    const s = await svc.stats();
    expect(s.today).toEqual({ visitors: 2, sessions: 3, avgDurationSec: 90 });
    expect(s.last7d.sessions).toBe(3);
    expect(s.last30d.visitors).toBe(2);
    expect(s.daily).toHaveLength(30);
    expect(s.daily[29]).toEqual({ date: '2026-06-15', visitors: 2, sessions: 3, avgDurationSec: 90 });
    expect(s.daily[0].date).toBe('2026-05-17');
    expect(s.daily[0]).toEqual({ date: '2026-05-17', visitors: 0, sessions: 0, avgDurationSec: 0 });
    expect(s.generatedAt).toBe('2026-06-15T12:02:00.000Z');
  });

  it('caps a session at 3 hours and ignores sub-second sessions in the average', async () => {
    const v = uuid();
    const long = uuid();
    const blip = uuid();
    svc.record({ visitorId: v, sessionId: long, type: 'start' });
    svc.record({ visitorId: v, sessionId: blip, type: 'start' });
    vi.advanceTimersByTime(500);
    svc.record({ visitorId: v, sessionId: blip, type: 'end' });
    vi.advanceTimersByTime(5 * HOUR);
    svc.record({ visitorId: v, sessionId: long, type: 'beat' });
    const s = await svc.stats();
    expect(s.today.sessions).toBe(2);
    expect(s.today.avgDurationSec).toBe(3 * 3600);
  });

  it('liveNow counts sessions with a beat in the last 90 s', async () => {
    const old = uuid();
    const fresh = uuid();
    svc.record({ visitorId: uuid(), sessionId: old, type: 'start' });
    vi.advanceTimersByTime(100 * 1000);
    svc.record({ visitorId: uuid(), sessionId: fresh, type: 'start' });
    expect((await svc.stats()).liveNow).toBe(1);
  });

  it('ignores an end for an unknown session and ids moved to another visitor', async () => {
    const sid = uuid();
    expect(svc.record({ visitorId: uuid(), sessionId: sid, type: 'end' })).toBe(false);
    svc.record({ visitorId: 'visitor-a', sessionId: sid, type: 'start' });
    expect(svc.record({ visitorId: 'visitor-b', sessionId: sid, type: 'beat' })).toBe(false);
    expect(svc._activeSize()).toBe(1);
  });

  it('bounds the number of active sessions', () => {
    const small = createAnalyticsService({ repo, logger: quiet, maxActive: 2 });
    for (let i = 0; i < 5; i++) small.record({ visitorId: uuid(), sessionId: uuid(), type: 'start' });
    expect(small._activeSize()).toBe(2);
  });
});

describe('flush batching', () => {
  it('writes nothing when nothing is new, then one batch, then nothing again', async () => {
    const spy = vi.spyOn(repo, 'upsertSiteSessions');
    expect(await svc.flush()).toMatchObject({ flushed: 0 });
    expect(spy).not.toHaveBeenCalled();

    svc.record({ visitorId: uuid(), sessionId: uuid(), type: 'start' });
    svc.record({ visitorId: uuid(), sessionId: uuid(), type: 'start' });
    expect((await svc.flush()).flushed).toBe(2);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toHaveLength(2);

    expect((await svc.flush()).flushed).toBe(0);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('the timer flushes every interval and stop() flushes the rest', async () => {
    const spy = vi.spyOn(repo, 'upsertSiteSessions');
    svc.start();
    svc.record({ visitorId: uuid(), sessionId: uuid(), type: 'start' });
    await vi.advanceTimersByTimeAsync(5 * MIN + 10);
    expect(spy).toHaveBeenCalledTimes(1);
    svc.record({ visitorId: uuid(), sessionId: uuid(), type: 'start' });
    await svc.stop();
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('keeps data dirty and retries when the write fails', async () => {
    svc.record({ visitorId: uuid(), sessionId: uuid(), type: 'start' });
    const spy = vi.spyOn(repo, 'upsertSiteSessions').mockRejectedValueOnce(new Error('down'));
    expect((await svc.flush()).error).toBe(true);
    expect((await svc.flush()).flushed).toBe(1);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('stats merge flushed rows with unflushed memory without double counting', async () => {
    const v = uuid();
    const sid = uuid();
    svc.record({ visitorId: v, sessionId: sid, type: 'start' });
    await svc.flush();
    vi.advanceTimersByTime(30 * 1000);
    svc.record({ visitorId: v, sessionId: sid, type: 'beat' });
    svc.record({ visitorId: uuid(), sessionId: uuid(), type: 'start' });
    const s = await svc.stats();
    expect(s.today.sessions).toBe(2);
    expect(s.today.avgDurationSec).toBe(30);
  });

  it('a session evicted from memory after idling is still counted from the database', async () => {
    const sid = uuid();
    svc.record({ visitorId: uuid(), sessionId: sid, type: 'start' });
    vi.advanceTimersByTime(30 * 1000);
    svc.record({ visitorId: uuid(), sessionId: uuid(), type: 'start' });
    await svc.flush();
    vi.advanceTimersByTime(11 * MIN);
    svc.record({ visitorId: uuid(), sessionId: uuid(), type: 'start' });
    await svc.flush();
    expect(svc._activeSize()).toBe(1);
    expect((await svc.stats()).today.sessions).toBe(3);
  });
});

describe('retention', () => {
  it('deletes rows older than 90 days, at most once a day, only during a flush', async () => {
    const old = uuid();
    const when = new Date(Date.now() - 100 * 24 * HOUR);
    await repo.upsertSiteSessions([{ sessionId: old, visitorId: uuid(), startedAt: when, lastSeenAt: when }]);
    const del = vi.spyOn(repo, 'deleteSiteSessionsBefore');

    expect((await svc.flush()).deleted).toBe(0); // nothing new: no DB work at all
    expect(del).not.toHaveBeenCalled();

    svc.record({ visitorId: uuid(), sessionId: uuid(), type: 'start' });
    expect((await svc.flush()).deleted).toBe(1);
    expect(await repo.listSiteSessions(new Date(0))).toHaveLength(1);

    vi.advanceTimersByTime(HOUR);
    svc.record({ visitorId: uuid(), sessionId: uuid(), type: 'start' });
    await svc.flush();
    expect(del).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(24 * HOUR);
    svc.record({ visitorId: uuid(), sessionId: uuid(), type: 'start' });
    await svc.flush();
    expect(del).toHaveBeenCalledTimes(2);
  });
});
