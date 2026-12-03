import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createGame } from '../../game-core/src/index.js';
import pack from '../index.js';
import B from '../../../scripts/data/lib/build.js';

const readJson = (rel) => JSON.parse(readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8'));
const generated = readJson('../generated/champions.json'); // raw source view (DDragon/Universe/Wiki)
const overridesFile = readJson('../../../scripts/data/overrides.json');
const factionMap = readJson('../../../scripts/data/factionMap.json').map;
const regionsCuration = readJson('../curation/regions.json');
const speciesGender = readJson('../curation/species-gender.json');
const mechanicsCuration = readJson('../curation/mechanics.json');

const game = createGame(pack);
const names = Object.keys(pack.champions);
const members = (crit) => names.filter((n) => game.matchesCriteria(n, crit));
const arr = (v) => (Array.isArray(v) ? v : [v]);

const REGIONS = pack.criteria.filter((c) => c.cat === 'REGION').map((c) => c.name);
const ROLES = pack.criteria.filter((c) => c.cat === 'ROLE').map((c) => c.name);

test('champion list equals Data Dragon (same names, same order as before)', () => {
  assert.deepEqual([...names].sort(), Object.keys(generated).sort());
  const baseline = readJson('../../../scripts/data/baseline/champions.json');
  assert.deepEqual(names.slice(0, Object.keys(baseline).length), Object.keys(baseline), 'pool order must not change');
});

test('every champion has valid roles/resource/ranges/year/regions', () => {
  for (const [name, c] of Object.entries(pack.champions)) {
    assert.ok(Array.isArray(c.roles) && c.roles.length > 0 && c.roles.every((r) => ROLES.includes(r)), `${name} roles`);
    assert.ok(['Mana', 'Energy', 'Manaless'].includes(c.resource), `${name} resource ${c.resource}`);
    assert.ok(
      Array.isArray(c.ranges) && c.ranges.length > 0 && c.ranges.every((r) => r === 'Melee' || r === 'Ranged'),
      `${name} ranges`,
    );
    assert.ok(Number.isInteger(c.year) && c.year >= 2009 && c.year <= 2030, `${name} year`);
    assert.ok(Array.isArray(c.regions) && c.regions.length > 0, `${name} regions`);
    const real = c.regions.filter((r) => r !== 'Runeterra');
    assert.ok(
      real.every((r) => REGIONS.includes(r)),
      `${name} regions ${c.regions}`,
    );
    assert.ok(c.regions.includes('Runeterra') || real.length > 0, `${name} regions`);
  }
});

test('roles equal Data Dragon tags exactly', () => {
  for (const [name, c] of Object.entries(pack.champions)) assert.deepEqual(c.roles, generated[name].tags, name);
});

test('resource follows partype: Mana, Energy, everything else Manaless', () => {
  for (const [name, c] of Object.entries(pack.champions)) assert.equal(c.resource, generated[name].resourceClass, name);
});

test('year equals the Wiki release year', () => {
  for (const [name, c] of Object.entries(pack.champions))
    assert.equal(c.year, Number(generated[name].wikiDate.slice(0, 4)), name);
});

test('ranges follow Wiki rangetype except registered two-form champions', () => {
  const dual = new Set(overridesFile.overrides.filter((o) => o.field === 'ranges').map((o) => o.champion));
  assert.deepEqual([...dual].sort(), ['Elise', 'Gnar', 'Jayce', 'Kayle', 'Nidalee']);
  for (const [name, c] of Object.entries(pack.champions)) {
    if (dual.has(name)) assert.deepEqual(c.ranges, ['Melee', 'Ranged'], name);
    else assert.deepEqual(c.ranges, [generated[name].wikiRangeType], name);
  }
});

test('regions = Universe faction (mapped) + sourced extra regions; others have no region', () => {
  const extras = Object.entries(regionsCuration).filter(([k]) => !k.startsWith('_'));
  for (const [name, c] of Object.entries(pack.champions)) {
    const region = factionMap[generated[name].regionSlug];
    const extra = regionsCuration[name] ? regionsCuration[name].extra : [];
    const expected = [...new Set([region, ...extra].filter(Boolean))];
    assert.deepEqual(c.regions, expected.length ? expected : ['Runeterra'], name);
  }
  for (const [name, r] of extras) {
    assert.match(r.source, /^https:\/\//, `${name} extra region needs a source`);
    assert.ok(r.evidence && r.evidence.length > 5, `${name} extra region needs an evidence quote`);
  }
  assert.ok(!members('Ionia').includes('Aatrox'));
});

test('species, gender and traits are filled and valid; only the 4 registered champions have no species', () => {
  const SPECIES = pack.criteria.filter((c) => c.cat === 'SPECIES').map((c) => c.name);
  const GENDER = pack.criteria.filter((c) => c.cat === 'GENDER').map((c) => c.name);
  const MECH = pack.criteria.filter((c) => c.cat === 'MECH').map((c) => c.name);
  const noSpecies = overridesFile.overrides.filter((o) => o.field === 'species' && o.champion);
  for (const o of noSpecies) assert.deepEqual(o.value, [], `${o.champion}: only an empty species is registered`);
  assert.deepEqual(noSpecies.map((o) => o.champion).sort(), ['Jax', 'Rammus', 'Shaco', 'Zyra']);
  const exceptions = new Set(noSpecies.map((o) => o.champion));
  for (const [name, c] of Object.entries(pack.champions)) {
    assert.ok(Array.isArray(c.species) && c.species.every((s) => SPECIES.includes(s)), `${name} species`);
    if (exceptions.has(name)) assert.equal(c.species.length, 0, `${name} matches no species`);
    else assert.ok(c.species.length > 0, `${name} species must be filled`);
    assert.ok(GENDER.includes(c.gender), `${name} gender ${c.gender}`);
    assert.ok(Array.isArray(c.traits) && c.traits.every((t) => MECH.includes(t)), `${name} traits ${c.traits}`);
    assert.deepEqual(
      c.traits,
      MECH.filter((m) => mechanicsCuration[name][m]),
      `${name} traits equal curation/mechanics.json`,
    );
    assert.deepEqual(c.species, speciesGender[name].species, `${name} species equals curation`);
    assert.equal(c.gender, speciesGender[name].gender, `${name} gender equals curation`);
  }
});

test('every curated mechanic carries Data Dragon evidence (ability, source URL, quote, confidence)', () => {
  for (const [name, rec] of Object.entries(mechanicsCuration)) {
    for (const [m, e] of Object.entries(rec)) {
      assert.match(e.source, /^https:\/\/ddragon\.leagueoflegends\.com\//, `${name}/${m} source`);
      assert.ok(e.ability && e.evidence, `${name}/${m} ability+evidence`);
      assert.ok(['high', 'low'].includes(e.confidence), `${name}/${m} confidence`);
    }
  }
});

test('curated data regressions (user definitions 2026-12-02)', () => {
  const is = (n, crit) => game.matchesCriteria(n, crit);
  // Knockup = any forced displacement (knock up, knock back, pull, throw); Gragas E is a knock up, not a stun
  assert.ok(is('Gragas', 'Knockup'));
  assert.ok(!is('Gragas', 'Stun'));
  for (const n of ['Jayce', 'Vayne', 'Thresh', 'Draven', 'Azir', 'Singed']) assert.ok(is(n, 'Knockup'), `${n} knockup`);
  // Dash includes blink/teleport and recoil, not map-wide teleports
  for (const n of ['Katarina', 'Ezreal', 'Kassadin', 'Master Yi', 'Shaco', 'Caitlyn', 'Ziggs'])
    assert.ok(is(n, 'Dash'), `${n} dash`);
  for (const n of ['Twisted Fate', 'Ryze', 'Tahm Kench'])
    assert.ok(!is(n, 'Dash'), `${n} map-wide teleport is not a dash`);
  // Blind needs the Blind status; Revive means returning from death; Global Ult needs map-wide wording
  for (const n of ['Quinn', 'Graves', 'Nocturne', 'Teemo']) assert.ok(is(n, 'Blind'), `${n} blind`);
  assert.ok(!is("Rek'Sai", 'Blind'));
  assert.ok(is('Teemo', 'Blind'));
  assert.ok(!is('Renata Glasc', 'Revive'));
  assert.ok(is('Sion', 'Revive'));
  assert.ok(is('Mel', 'Global Ult'));
  assert.ok(!is('Pantheon', 'Global Ult'));
  // Species: ex-human undead are Undead/Spirit only; unknown-in-lore champions match no species
  assert.ok(is('Hecarim', 'Undead/Spirit'));
  assert.ok(!is('Hecarim', 'Human'));
  for (const n of ['Jax', 'Rammus', 'Shaco', 'Zyra']) {
    for (const s of pack.criteria.filter((c) => c.cat === 'SPECIES'))
      assert.ok(!is(n, s.name), `${n} must not match ${s.name}`);
  }
  // Regions with a sourced second region, gender by wiki pronoun
  assert.ok(is('Vex', 'Bandle City') && is('Vex', 'Shadow Isles'));
  assert.ok(is("Kha'Zix", 'Male'));
});

test('every criterion has at least 3 champions', () => {
  const low = pack.criteria.map((c) => [c.name, members(c.name).length]).filter(([, n]) => n < 3);
  assert.deepEqual(low, [], `criteria with fewer than 3 champions: ${JSON.stringify(low)}`);
});

test('manaless criterion matches by resource value only (no legacy /Other rule)', () => {
  assert.equal(pack.matchRules.Manaless, undefined);
  const manaless = members('Manaless');
  assert.equal(manaless.length, names.filter((n) => pack.champions[n].resource === 'Manaless').length);
});

test('overrides carry a source URL and a reason, and target existing champions/criteria', () => {
  const problems = B.validateOverrides(overridesFile.overrides, {
    championNames: names,
    criterionNames: pack.criteria.map((c) => c.name),
  });
  assert.deepEqual(problems, []);
});

test('validateOverrides rejects records without source or reason', () => {
  const bad = [
    { champion: 'Jayce', field: 'ranges', value: ['Melee'], reason: 'form-changing champion' },
    { champion: 'Jayce', field: 'ranges', value: ['Melee'], source: 'https://example.com/x' },
    { champion: 'Jayce', field: 'ranges', value: ['Melee'], source: 'not a url', reason: 'form-changing champion' },
    { field: 'ranges', value: [], source: 'https://example.com/x', reason: 'neither champion nor criterion' },
  ];
  for (const o of bad) assert.ok(B.validateOverrides([o]).length > 0, JSON.stringify(o));
});

test('skin regressions from the data report', () => {
  const has = (crit, name) => pack.groups[crit].includes(name);
  assert.ok(!has('Winterblessed', 'Zeri'), 'Zeri has Winter Wonder, not Winterblessed');
  assert.deepEqual(
    Object.entries(pack.groups)
      .filter(([, v]) => v.includes('Zeri'))
      .map(([k]) => k),
    ['Fright Night'],
  );
  for (const n of ['Sona', 'Volibear', 'Yunara']) assert.ok(has('Spirit Blossom', n), `${n} in Spirit Blossom`);
  assert.ok(has('Battle Academia', 'Kayn'));
  assert.ok(has('Arcade', 'Caitlyn') && has('Arcade', "Bel'Veth"));
  assert.ok(has('Star Guardian', 'Morgana'));
  assert.ok(has('Inkshadow', 'Pyke'));
  assert.ok(!has('Dark Star', 'Anivia'));
});

test('Dragonslayer only holds champions with a "Dragonslayer <name>" skin in the Dragon World line', () => {
  const details = readJson('../generated/skinDetails.json').Dragonslayer;
  assert.deepEqual(details.lines, [13]);
  for (const n of pack.groups.Dragonslayer) {
    assert.ok(
      details.skins[n].every((s) => s.startsWith('Dragonslayer ')),
      `${n}: ${details.skins[n]}`,
    );
  }
  const rule = overridesFile.overrides.find((o) => o.criterion === 'Dragonslayer');
  assert.ok(rule && rule.value === 'Dragonslayer ' && rule.source && rule.reason);
});

test('skin group members are real champions and the criteria list is untouched', () => {
  for (const [crit, list] of Object.entries(pack.groups)) {
    assert.ok(
      list.every((n) => names.includes(n)),
      crit,
    );
    assert.equal(new Set(list).size, list.length, `${crit} has duplicates`);
  }
  assert.ok(arr(pack.champions.Kayn.roles).includes('Fighter'));
});
