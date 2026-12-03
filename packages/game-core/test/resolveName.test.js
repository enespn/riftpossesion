import { describe, it, expect } from 'vitest';
import { game } from './helpers.js';

const r = (input, opts) => game.resolveChampionName(input, opts);

describe('resolveChampionName', () => {
  it('exact match is case-insensitive and trims', () => {
    expect(r('ahri')).toBe('Ahri');
    expect(r('  AHRI  ')).toBe('Ahri');
    expect(r("kai'sa")).toBe("Kai'Sa");
    expect(r('aurelion sol')).toBe('Aurelion Sol');
  });

  it('prefix match needs >= 3 characters', () => {
    expect(r('voli')).toBe('Volibear');
    expect(r('vol')).toBe('Volibear');
    expect(r('vo')).toBe(null);
    expect(r('ah')).toBe(null);
  });

  it('prefix beats substring', () => {
    // "kai" is a prefix of Kai'Sa; no champion has to be picked by substring
    expect(r('kai')).toBe("Kai'Sa");
  });

  it('substring match when there is no prefix match', () => {
    const names = game.championNames.filter((n) => n.toLowerCase().includes('ayn'));
    expect(names.length).toBeGreaterThan(0);
    expect(game.championNames.some((n) => n.toLowerCase().startsWith('ayn'))).toBe(false);
    expect(r('ayn')).toBe(names[0]);
  });

  it('returns null for empty, unknown, or non-string input', () => {
    expect(r('')).toBe(null);
    expect(r('   ')).toBe(null);
    expect(r('zzzzzz')).toBe(null);
    expect(r(undefined)).toBe(null);
    expect(r(42)).toBe(null);
  });

  it('alias rhaast resolves to Kayn', () => {
    expect(r('rhaast')).toBe('Kayn');
    expect(r('Rhaast')).toBe('Kayn');
  });

  it('with locking, a not-yet-used candidate is preferred (prefix and substring)', () => {
    const prefix = game.championNames
      .map((n) => n.slice(0, 3).toLowerCase())
      .find((p, i, all) => all.indexOf(p) !== i && game.championNames.every((n) => n.toLowerCase() !== p));
    const list = game.championNames.filter((n) => n.toLowerCase().startsWith(prefix));
    expect(list.length).toBeGreaterThan(1);
    expect(r(prefix, { championLocking: true, usedChampions: [] })).toBe(list[0]);
    expect(r(prefix, { championLocking: true, usedChampions: [list[0]] })).toBe(list[1]);
    expect(r(prefix, { championLocking: true, usedChampions: list })).toBe(list[0]);
    expect(r(prefix, { championLocking: false, usedChampions: [list[0]] })).toBe(list[0]);

    const subs = game.championNames.filter((n) => n.toLowerCase().includes('ayn'));
    expect(subs.length).toBeGreaterThan(1);
    expect(r('ayn', { championLocking: true, usedChampions: [subs[0]] })).toBe(subs[1]);
  });

  it('exact match ignores locking (a used champion is still returned)', () => {
    expect(r('Ahri', { championLocking: true, usedChampions: ['Ahri'] })).toBe('Ahri');
  });
});
