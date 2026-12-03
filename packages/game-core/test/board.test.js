import { describe, it, expect } from 'vitest';
import { createGame, createSeededRng, hexNeighbors, BOARD_SIZE } from '../src/index.js';
import { game, pack, readGolden } from './helpers.js';

const GOLDEN_DATES = ['2026-01-01', '2026-10-29', '2026-12-02', '2027-02-28', '2027-06-15', '2028-02-29'];

function adjacentSameCategoryPairs(board) {
  let n = 0;
  for (const h of board) {
    for (const nb of hexNeighbors(board, h)) {
      if (nb.id > h.id && nb.criteriaObj.cat === h.criteriaObj.cat) n++;
    }
  }
  return n;
}

describe('seeded rng', () => {
  it('is deterministic and in [0,1)', () => {
    const a = createSeededRng('2026-12-02');
    const b = createSeededRng('2026-12-02');
    for (let i = 0; i < 100; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
    expect(createSeededRng('x')()).not.toBe(createSeededRng('y')());
  });
});

describe('generateBoard', () => {
  it('same seed gives the same board', () => {
    expect(game.generateBoard('2026-12-02')).toEqual(game.generateBoard('2026-12-02'));
    expect(game.generateBoard('2026-12-02')).not.toEqual(game.generateBoard('2026-12-03'));
  });

  it('matches the golden boards recorded from the pre-refactor server', () => {
    const golden = readGolden('boards.json');
    for (const date of GOLDEN_DATES) {
      expect(JSON.parse(JSON.stringify(game.generateBoard(date)))).toEqual(golden[date]);
    }
  });

  it('has 37 unique hexes in rows 4-5-6-7-6-5-4, all neutral', () => {
    const board = game.generateBoard('2026-12-02');
    expect(BOARD_SIZE).toBe(37);
    expect(board).toHaveLength(37);
    expect(new Set(board.map((h) => h.id)).size).toBe(37);
    const rows = {};
    board.forEach((h) => (rows[h.r] = (rows[h.r] || 0) + 1));
    expect(
      Object.keys(rows)
        .sort((a, b) => a - b)
        .map((r) => rows[r]),
    ).toEqual([4, 5, 6, 7, 6, 5, 4]);
    expect(board.every((h) => h.owner === 0)).toBe(true);
  });

  it('has no adjacent hexes of the same category on the golden boards', () => {
    for (const date of GOLDEN_DATES) {
      expect(adjacentSameCategoryPairs(game.generateBoard(date))).toBe(0);
    }
  });

  it('uses the supplied rng when there is no seed', () => {
    const board = game.generateBoard(null, createSeededRng('abc'));
    expect(board).toEqual(game.generateBoard(null, createSeededRng('abc')));
  });

  it('falls back to Math.random read at call time', () => {
    const orig = Math.random;
    try {
      Math.random = createSeededRng('stub');
      const a = game.generateBoard();
      Math.random = createSeededRng('stub');
      expect(game.generateBoard()).toEqual(a);
    } finally {
      Math.random = orig;
    }
  });
});

describe('LoL pack quotas', () => {
  it('quota sum', () => {
    const total = Object.values(pack.quotas).reduce((s, n) => s + n, 0);
    // KNOWN: CATEGORY_QUOTAS sums to 39, not 37 (CLAUDE.md invariant says 37). generateBoard picks 39 criteria,
    // shuffles/anneals all 39 and only the first 37 reach the board, so category counts on a board can differ
    // from the quotas (e.g. REGION 7 instead of 9, GENDER/RANGE sometimes absent). Golden boards depend on this.
    expect(total).toBe(39);
  });

  it('every quota category has enough criteria in the pack', () => {
    for (const [cat, quota] of Object.entries(pack.quotas)) {
      expect(pack.criteria.filter((c) => c.cat === cat).length).toBeGreaterThanOrEqual(quota);
    }
  });

  it('compilePack rejects quotas below the board size', () => {
    expect(() => createGame({ ...pack, quotas: { REGION: 5 } })).toThrow(/at least 37/);
  });
});
