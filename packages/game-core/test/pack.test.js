import { describe, it, expect } from 'vitest';
import { createGame } from '../src/index.js';

// A tiny non-LoL pack: proves the engine only depends on pack data.
const miniPack = {
  id: 'mini',
  champions: {
    Apple: { colors: ['Red'], kind: 'Fruit', size: 3 },
    Cherry: { colors: ['Red'], kind: 'Fruit', size: 1 },
    Carrot: { colors: ['Orange'], kind: 'Veg', size: 5 },
    Lime: { colors: ['Green'], kind: 'Fruit', size: 2 },
  },
  groups: { Snacks: ['Apple', 'Carrot'] },
  criteria: [
    { name: 'Red', cat: 'COLOR', color: '#f00', weight: 10 },
    { name: 'Orange', cat: 'COLOR', color: '#fa0', weight: 10 },
    { name: 'Green', cat: 'COLOR', color: '#0f0', weight: 10 },
    { name: 'Fruit', cat: 'KIND', color: '#00f', weight: 10 },
    { name: 'Veg', cat: 'KIND', color: '#00f', weight: 10 },
    { name: 'Snacks', cat: 'GROUP', color: '#999', weight: 10 },
    { name: 'Big', cat: 'SIZE', color: '#333', weight: 10 },
    // filler categories so the quotas can cover a 37-hex board
    ...['F1', 'F2', 'F3', 'F4'].flatMap((cat) =>
      Array.from({ length: 8 }, (_, i) => ({ name: `${cat}-${i}`, cat, color: '#fff', weight: 5 + i })),
    ),
  ],
  quotas: { COLOR: 3, KIND: 2, GROUP: 1, SIZE: 1, F1: 8, F2: 8, F3: 8, F4: 8 },
  aliases: { cherrie: 'Cherry' },
  matchFields: ['colors', 'kind'],
  matchRules: { Big: [{ field: 'size', op: 'gt', value: 4 }] },
};

describe('pack independence', () => {
  const g = createGame(miniPack);

  it('matches via fields, groups and rules', () => {
    expect(g.matchesCriteria('Apple', 'Red')).toBe(true);
    expect(g.matchesCriteria('Apple', 'Fruit')).toBe(true);
    expect(g.matchesCriteria('Apple', 'Veg')).toBe(false);
    expect(g.matchesCriteria('Carrot', 'Snacks')).toBe(true);
    expect(g.matchesCriteria('Cherry', 'Snacks')).toBe(false);
    expect(g.matchesCriteria('Carrot', 'Big')).toBe(true);
    expect(g.matchesCriteria('Apple', 'Big')).toBe(false);
  });

  it('resolves names and aliases', () => {
    expect(g.resolveChampionName('cherrie')).toBe('Cherry');
    expect(g.resolveChampionName('car')).toBe('Carrot');
  });

  it('rejects a quota larger than its criteria pool', () => {
    expect(() => createGame({ ...miniPack, quotas: { ...miniPack.quotas, COLOR: 9 } })).toThrow(/COLOR/);
  });

  it('rejects a quota larger than its criteria pool', () => {
    expect(() => createGame({ ...miniPack, quotas: { ...miniPack.quotas, COLOR: 9 } })).toThrow(/COLOR/);
  });

  it('generates a deterministic 37-hex board from the pack criteria', () => {
    const board = g.generateBoard('seed');
    expect(board).toHaveLength(37);
    expect(g.generateBoard('seed')).toEqual(board);
  });
});
