import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createRequire } from 'node:module';
import { connect, emitAndWait, RELAXED_LIMITS } from './helpers/gameClient.js';

const require = createRequire(import.meta.url);
const { createApp } = require('../src/app.js');
const { buildConfig } = require('../src/config.js');
const engine = require('../src/engine.js');

const quiet = { log() {}, warn() {}, error() {} };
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

describe('hexVibrate rejection codes', () => {
  it('carries a machine-readable code next to the unchanged reason text', async () => {
    const c = await connect(base);
    clients.push(c);
    await emitAndWait(c, 'joinRoom', { mode: 'solo', settings: { championLocking: true } }, ['initSession']);
    const [a] = c.board;
    const names = Object.keys(engine.CHAMPIONS);
    const fits = (n, hex) => engine.matchesCriteria(n, hex.criteriaObj.name);
    const submit = async (hex, champName) =>
      (await emitAndWait(c, 'submitMove', { hexId: hex.id, champName }, ['moveSuccess', 'hexVibrate'])).d;

    const bad = await submit(a, 'zzzz-not-a-champion');
    expect(bad).toMatchObject({ code: 'INVALID_CHAMPION', reason: 'Invalid champion! Try again.', hexId: a.id });

    const wrong = names.find((n) => !fits(n, a));
    expect(await submit(a, wrong)).toMatchObject({
      code: 'CRITERIA_MISMATCH',
      reason: 'Criteria mismatch! Try again.',
    });

    const good = names.find((n) => fits(n, a));
    const ok = await emitAndWait(c, 'submitMove', { hexId: a.id, champName: good }, ['moveSuccess', 'hexVibrate']);
    expect(ok.e).toBe('moveSuccess');

    // Same champion again: on the same hex it was already played there (solo checks that first), on another hex it is locked.
    expect(await submit(a, good)).toMatchObject({ code: 'ALREADY_PLAYED_ON_HEX' });
    // Hex b must lie outside the chain the first move captured (board and chain are random per room), else the
    // "already played on this hex" check would fire first.
    const captured = new Set([ok.d.primaryHexId, ...ok.d.stolenHexIds]);
    const other = c.board.find((h) => !captured.has(h.id));
    expect(other, 'a hex outside the captured chain').toBeDefined();
    expect(await submit(other, good)).toMatchObject({ code: 'CHAMPION_LOCKED' });
  });
});
