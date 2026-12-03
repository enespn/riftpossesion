import { test } from 'node:test';
import assert from 'node:assert/strict';
import N from '../../../scripts/data/lib/normalize.js';
import C from '../../../scripts/data/lib/compare.js';
import B from '../../../scripts/data/lib/build.js';
import M from '../../../scripts/data/lib/mechanics.js';

const { deriveMechanics } = M;

test('normName strips punctuation and curly quotes', () => {
  assert.equal(N.normName('Bel’Veth'), N.normName("Bel'Veth"));
  assert.equal(N.normName('Nunu & Willump'), 'nunuwillump');
});

test('normalizeDDragon keeps display name, tags, partype, attackrange', () => {
  const r = N.normalizeDDragon({
    version: '1.0.0',
    data: {
      MonkeyKing: {
        key: '62',
        id: 'MonkeyKing',
        name: 'Wukong',
        tags: ['Fighter'],
        partype: 'Mana',
        stats: { attackrange: 175 },
      },
    },
  });
  assert.equal(r.version, '1.0.0');
  assert.deepEqual(r.champions.Wukong, {
    key: 62,
    id: 'MonkeyKing',
    name: 'Wukong',
    tags: ['Fighter'],
    partype: 'Mana',
    attackrange: 175,
  });
});

test('classifyResource: Mana/Energy kept, everything else Manaless', () => {
  assert.equal(N.classifyResource('Mana'), 'Mana');
  assert.equal(N.classifyResource('Energy'), 'Energy');
  for (const p of ['None', '', 'Blood Well', 'Fury', 'Flow']) assert.equal(N.classifyResource(p), 'Manaless');
  assert.equal(N.classifyOurResource('Fury/Other'), 'Manaless');
  assert.equal(N.classifyOurResource('Manaless'), 'Manaless');
});

test('deriveRange threshold is inclusive at 300', () => {
  assert.equal(N.deriveRange(299), 'Melee');
  assert.equal(N.deriveRange(300), 'Ranged');
  assert.equal(N.deriveRange(550), 'Ranged');
  assert.equal(N.deriveRange(200, 150), 'Ranged');
});

const skinsRaw = {
  1000: { id: 1000, name: 'Annie', isBase: true, skinLines: [] },
  1001: { id: 1001, name: 'Goth Annie', isBase: false, skinLines: [{ id: 110 }] },
  2001: { id: 2001, name: 'K/DA Ahri', isBase: false, skinLines: [{ id: 91 }] },
  2002: { id: 2002, name: 'K/DA ALL OUT Ahri', isBase: false, skinLines: [{ id: 91 }] },
  3001: { id: 3001, name: 'Star Guardian Lux', isBase: false, skinLines: [{ id: 19 }] },
  3002: { id: 3002, name: 'Star Guardian Lux 2', isBase: false, skinLines: [{ id: 161 }] },
  999001: { id: 999001, name: 'Unknown champ skin', isBase: false, skinLines: [{ id: 91 }] },
};
const keyToName = { 1: 'Annie', 2: 'Ahri', 3: 'Lux' };

test('buildSkinIndex drops base skins and unknown champions', () => {
  const idx = N.buildSkinIndex(skinsRaw, keyToName);
  assert.deepEqual(
    idx.map((s) => s.id),
    [1001, 2001, 2002, 3001, 3002],
  );
});

test('buildSkinGroups merges several lines into one criterion', () => {
  const idx = N.buildSkinIndex(skinsRaw, keyToName);
  const g = N.buildSkinGroups(idx, {
    'K/DA': { lines: [91] },
    'Star Guardian': { lines: [19, 161] },
    Empty: { lines: [] },
  });
  assert.deepEqual(g['K/DA'].champions, ['Ahri']);
  assert.deepEqual(g['K/DA'].skins.Ahri, ['K/DA Ahri', 'K/DA ALL OUT Ahri']);
  assert.deepEqual(g['Star Guardian'].champions, ['Lux']);
  assert.equal(g.Empty, undefined);
});

test('normalizeUniverse maps factions and year', () => {
  const u = N.normalizeUniverse({
    champions: [
      {
        name: 'Bel’Veth',
        slug: 'belveth',
        'associated-faction-slug': 'void',
        'release-date': '2022-06-09T00:00:00.000Z',
      },
      {
        name: 'Aatrox',
        slug: 'aatrox',
        'associated-faction-slug': 'unaffiliated',
        'release-date': '2013-06-13T19:43:26.000Z',
      },
      {
        name: 'Taliyah',
        slug: 'taliyah',
        'associated-faction-slug': 'mount-targon',
        'release-date': '2016-05-17T00:00:00.000Z',
      },
    ],
  });
  assert.equal(u.belveth.region, 'Void');
  assert.equal(u.belveth.year, 2022);
  assert.equal(u.aatrox.region, null);
  assert.equal(u.taliyah.region, 'Targon');
});

test('parseWikiChampionData reads flat fields only', () => {
  const lua = `return {
  ["Aatrox"] = {
    ["id"]         = 266,
    ["apiname"]    = "Aatrox",
    ["resource"]   = "Blood Well",
    ["stats"] = {
      ["range"]    = 175,
    },
    ["rangetype"]   = "Melee",
    ["date"]        = "2013-06-13",
    ["patch"]       = "V3.8",
  },
}`;
  const w = N.parseWikiChampionData(lua);
  assert.equal(w.Aatrox.id, 266);
  assert.equal(w.Aatrox.rangetype, 'Melee');
  assert.equal(w.Aatrox.date, '2013-06-13');
});

test('compareSkins reports missing and extra members', () => {
  const ourToDD = { Ahri: 'Ahri', Annie: 'Annie' };
  const r = C.compareSkins(
    { 'K/DA': ['Ahri', 'Annie'] },
    { 'K/DA': ['Ahri', 'Akali'] },
    { 'K/DA': { lines: [91], status: 'decided', skins: { Ahri: ['K/DA Ahri'], Akali: ['K/DA Akali'] } } },
    ourToDD,
  );
  const c = r.byCriterion['K/DA'];
  assert.deepEqual(c.missing, [{ champion: 'Akali', skins: ['K/DA Akali'] }]);
  assert.deepEqual(c.extra, ['Annie']);
});

test('compareRoles / compareRange handle sets and dual-form champions', () => {
  const dd = { Jayce: { key: 126, name: 'Jayce', tags: ['Fighter', 'Marksman'], attackrange: 125 } };
  const ourToDD = { Jayce: 'Jayce' };
  const roles = C.compareRoles({ Jayce: { roles: ['Marksman', 'Fighter'] } }, dd, ourToDD);
  assert.equal(roles.length, 0);
  const range = C.compareRange({ Jayce: { ranges: ['Melee', 'Ranged'] } }, dd, ourToDD, {}, 300);
  assert.equal(range.dual.length, 1);
  assert.equal(range.diffs.length, 0);
  const range2 = C.compareRange({ Jayce: { ranges: ['Ranged'] } }, dd, ourToDD, {}, 300);
  assert.equal(range2.diffs.length, 1);
});

test('buildSkinGroups honours a skin name prefix (Dragonslayer rule)', () => {
  const idx = [
    { id: 1, champion: 'Lulu', name: 'Dragon Trainer Lulu', lines: [13] },
    { id: 2, champion: 'Xin Zhao', name: 'Dragonslayer Xin Zhao', lines: [13] },
  ];
  const g = N.buildSkinGroups(idx, { Dragonslayer: { lines: [13] } }, { Dragonslayer: 'Dragonslayer ' });
  assert.deepEqual(g.Dragonslayer.champions, ['Xin Zhao']);
});

test('parseWikiChampionData accepts tab-indented entries', () => {
  const lua =
    'return {\n  ["Aurora"] = {\n  \t["id"]          = 893,\n  \t["date"]        = "2024-07-11",\n  \t["rangetype"]   = "Ranged",\n  },\n}';
  const w = N.parseWikiChampionData(lua);
  assert.equal(w.Aurora.id, 893);
  assert.equal(w.Aurora.date, '2024-07-11');
});

test('buildChampions applies sources, preserves species/gender/traits and order, applies overrides', () => {
  const ddragon = {
    champions: {
      Zed: { key: 238, name: 'Zed', tags: ['Assassin'], partype: 'Energy', attackrange: 125 },
      Ahri: { key: 103, name: 'Ahri', tags: ['Mage', 'Assassin'], partype: 'Mana', attackrange: 550 },
      Newbie: { key: 1, name: 'Newbie', tags: ['Tank'], partype: 'None', attackrange: 175 },
    },
  };
  const universe = {
    zed: { region: 'Ionia' },
    ahri: { region: null },
    newbie: { region: 'Noxus' },
  };
  const wikiById = {
    238: { date: '2012-11-13', rangetype: 'Melee' },
    103: { date: '2011-12-14', rangetype: 'Ranged' },
    1: { date: '2026-01-01', rangetype: 'Melee' },
  };
  const existing = {
    Zed: {
      regions: ['Ionia'],
      species: 'Human',
      gender: 'Male',
      roles: ['Assassin'],
      resource: 'Energy',
      ranges: ['Melee'],
      year: 2012,
      traits: ['Dash'],
    },
    Ahri: {
      regions: ['Ionia'],
      species: 'Vastaya',
      gender: 'Female',
      roles: ['Mage'],
      resource: 'Mana',
      ranges: ['Ranged'],
      year: 2011,
      traits: ['Charm'],
    },
  };
  const overrides = [
    {
      champion: 'Zed',
      field: 'ranges',
      value: ['Melee', 'Ranged'],
      source: 'https://example.com',
      reason: 'test reason text',
    },
  ];
  const r = B.buildChampions({ existing, ddragon, universe, wikiById, overrides });
  assert.deepEqual(Object.keys(r.champions), ['Zed', 'Ahri', 'Newbie']);
  assert.deepEqual(r.champions.Zed.ranges, ['Melee', 'Ranged']);
  assert.deepEqual(r.champions.Ahri.regions, ['Runeterra']);
  assert.deepEqual(r.champions.Ahri.roles, ['Mage', 'Assassin']);
  assert.equal(r.champions.Ahri.species, 'Vastaya');
  assert.equal(r.champions.Newbie.resource, 'Manaless');
  assert.equal(r.champions.Newbie.species, undefined);
  assert.equal(r.champions.Zed.year, 2012);
  assert.ok(r.warnings.some((w) => w.includes('Newbie')));
});

test('buildChampions takes species/gender/traits/extra regions from curation and keeps the Universe region first', () => {
  const ddragon = { champions: { Vex: { key: 711, name: 'Vex', tags: ['Mage'], partype: 'Mana', attackrange: 550 } } };
  const universe = { vex: { region: 'Shadow Isles' } };
  const wikiById = { 711: { date: '2021-09-23', rangetype: 'Ranged' } };
  const curated = {
    Vex: {
      species: ['Yordle'],
      gender: 'Female',
      traits: ['Shield', 'Fear'],
      extraRegions: ['Bandle City', 'Shadow Isles'],
    },
  };
  const r = B.buildChampions({ existing: {}, ddragon, universe, wikiById, overrides: [], curated });
  assert.deepEqual(r.champions.Vex.regions, ['Shadow Isles', 'Bandle City']);
  assert.deepEqual(r.champions.Vex.species, ['Yordle']);
  assert.deepEqual(r.champions.Vex.traits, ['Shield', 'Fear']);
  // an override applied after curation wins (unknown-in-lore species)
  const o = [
    { champion: 'Vex', field: 'species', value: [], source: 'https://example.com', reason: 'registered test case' },
  ];
  assert.deepEqual(
    B.buildChampions({ existing: {}, ddragon, universe, wikiById, overrides: o, curated }).champions.Vex.species,
    [],
  );
  // a champion without a curation record is reported
  const w = B.buildChampions({ existing: {}, ddragon, universe, wikiById, overrides: [], curated: {} }).warnings;
  assert.ok(w.some((x) => x.includes('no curation record')));
});

test('deriveMechanics reads the official spell text: knock back counts as Knockup, recoil/blink as Dash, target vision loss is Blind but own vision loss is not', () => {
  const champ = (name, id, spells, passive = 'Passive text') => ({
    id,
    name,
    passive: { name: 'P', description: passive },
    spells: spells.map((t) => ({ name: 'S', tooltip: t, description: t })),
  });
  const pad = ['x', 'x', 'x', 'x'];
  const dd = {
    A: champ('Jayce', 'A', ['Knocking Back his target and dealing damage.', ...pad.slice(1)]),
    B: champ('Katarina', 'B', ['x', 'x', 'Katarina blinks in the wink of an eye to the target.', 'x']),
    C: champ('Quinn', 'C', ['Reducing their vision radius for 2 seconds.', 'x', 'x', 'x']),
    E: champ("Rek'Sai", 'E', ['x', 'She gains 10% reduced vision range while burrowed.', 'x', 'x']),
    D: champ('Graves', 'D', ['x', 'x', 'x', 'x'], 'Non-champions struck by multiple bullets are knocked back.'),
  };
  const out = deriveMechanics(dd, {
    mechNames: ['Knockup', 'Dash', 'Blind'],
    championOrder: ['Jayce', 'Katarina', 'Quinn', 'Graves', "Rek'Sai"],
    version: '1.0.0',
  });
  assert.ok(out.Jayce.Knockup);
  assert.ok(out.Katarina.Dash);
  assert.ok(out.Quinn.Blind);
  assert.deepEqual(out["Rek'Sai"], {});
  assert.deepEqual(out.Graves, {}); // knock back of non-champions only (registered exclusion)
});
