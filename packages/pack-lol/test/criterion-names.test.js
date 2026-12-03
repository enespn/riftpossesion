import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import CN from '../../../scripts/data/lib/criterionNames.js';
import F from '../../../scripts/data/lib/freshness.js';
import A from '../../../scripts/data/lib/appTranslations.js';

const read = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const criteria = read('../criteria.json');
const generated = read('../generated/criterionNames.json');
const served = read('../../../public/data/criterionNames.json');
const overrides = read('../../../scripts/data/overrides.json').overrides;

test('every SKIN criterion has non-empty en/tr/ko names and nothing else is listed', () => {
  const skin = criteria.filter((c) => c.cat === 'SKIN').map((c) => c.name);
  assert.deepEqual(Object.keys(generated.SKIN).sort(), [...skin].sort());
  for (const name of skin) {
    const n = generated.SKIN[name];
    assert.equal(n.en, name);
    for (const loc of ['en', 'tr', 'ko']) {
      assert.equal(typeof n[loc], 'string', `${name} ${loc}`);
      assert.ok(n[loc].trim().length > 0, `${name} ${loc} is empty`);
    }
  }
});

test('the served copy is identical to the generated file', () => {
  assert.deepEqual(served, generated);
});

// Spot checks against the fetched CommunityDragon tr_tr / ko_kr skinlines.json (not from memory).
test('spot checks against the official skinline names', () => {
  const s = generated.SKIN;
  assert.deepEqual(s['K/DA'], { en: 'K/DA', tr: 'K/DA', ko: 'K/DA' });
  assert.equal(s['High Noon'].tr, 'Vahşi Batılı');
  assert.equal(s['High Noon'].ko, '하이 눈');
  assert.equal(s['Pool Party'].tr, 'Havuz Partisi');
  assert.equal(s['Pool Party'].ko, '수영장 파티');
  assert.equal(s.Porcelain.tr, 'Porselen');
  assert.equal(s.Porcelain.ko, '도자기');
  assert.equal(s['Star Guardian'].tr, 'Yıldız Muhafızları');
  assert.equal(s['Star Guardian'].ko, '별 수호자');
  assert.equal(s.Dragonslayer.tr, 'Ejderkatili');
  assert.equal(s.Dragonslayer.ko, '용 사냥꾼');
});

test('every localizedName override has a source and a reason', () => {
  const recs = overrides.filter((o) => /^localizedName\./.test(o.field));
  assert.ok(recs.length >= 3);
  for (const o of recs) {
    assert.match(o.source, /^https:\/\//);
    assert.ok(o.reason.length > 20);
  }
});

// Offline fixture for the mapping
const lineMap = {
  criteria: {
    'K/DA': { lines: [91] },
    'Star Guardian': { lines: [19, 20] },
    Arcade: { lines: [10, 11] },
    'Sentinel / Ruined': { lines: [147, 138] },
    Dragonslayer: { lines: [13] },
  },
};
const skinlines = {
  tr: [
    { id: 91, name: 'K/DA' },
    { id: 19, name: 'Yıldız Muhafızları 1. Sezon' },
    { id: 20, name: 'Yıldız Muhafızları 2. Sezon' },
    { id: 10, name: 'Arcade: Kahramanlar' },
    { id: 11, name: 'Arcade: Jeton Düşmanları' },
    { id: 147, name: 'Işık Muhafızları' },
    { id: 138, name: 'Mahvolmuş' },
    { id: 13, name: 'Ejderha Dünyası' },
  ],
  ko: [
    { id: 91, name: 'K/DA' },
    { id: 19, name: '별 수호자 시즌 1' },
    { id: 20, name: '별 수호자 시즌 2' },
    { id: 10, name: '아케이드: 영웅' },
    { id: 11, name: '아케이드: 중간보스' },
    { id: 147, name: '빛의 감시자' },
    { id: 138, name: '몰락한 자' },
    { id: 13, name: '용의 세계' },
  ],
};
const localSkins = {
  tr: { 2016: { id: 2016, name: 'Ejderkatili Olaf' }, 5013: { id: 5013, name: 'Ejderkatili Xin Zhao' } },
  ko: { 2016: { id: 2016, name: '용 사냥꾼 올라프' }, 5013: { id: 5013, name: '용 사냥꾼 신 짜오' } },
};
const skinIndex = [
  { id: 2016, name: 'Dragonslayer Olaf', lines: [13] },
  { id: 5013, name: 'Dragonslayer Xin Zhao', lines: [13] },
  { id: 3019, name: 'Dragon Guardian Galio', lines: [13] },
];
const ov = (loc, value, crit = 'Dragonslayer') => ({ criterion: crit, field: `localizedName.${loc}`, value });
const run = (extra = []) =>
  CN.buildCriterionNames({
    lineMap,
    skinlines,
    localSkins,
    skinIndex,
    overrides: [ov('tr', 'Ejderkatili'), ov('ko', '용 사냥꾼'), ov('ko', '별 수호자', 'Star Guardian'), ...extra],
    prefixes: { Dragonslayer: 'Dragonslayer ' },
  });

test('fixture: single line, common prefix, joined lines and overrides', () => {
  const r = run();
  assert.deepEqual(r.problems, []);
  const n = r.names.SKIN;
  assert.deepEqual(n['K/DA'], { en: 'K/DA', tr: 'K/DA', ko: 'K/DA' });
  assert.equal(n['Star Guardian'].tr, 'Yıldız Muhafızları'); // numbers/season words are not part of the name
  assert.equal(n['Star Guardian'].ko, '별 수호자'); // override (common prefix would include "시즌")
  assert.equal(n.Arcade.tr, 'Arcade'); // trailing colon dropped
  assert.equal(n.Arcade.ko, '아케이드');
  assert.equal(n['Sentinel / Ruined'].tr, 'Işık Muhafızları / Mahvolmuş');
  assert.equal(n.Dragonslayer.ko, '용 사냥꾼');
});

test('fixture: a stale or wrong override and a missing line name are reported, never invented', () => {
  const bad = CN.buildCriterionNames({
    lineMap,
    skinlines: { ...skinlines, tr: skinlines.tr.filter((l) => l.id !== 91) },
    localSkins,
    skinIndex,
    overrides: [ov('tr', 'Yanlis'), ov('ko', '용 사냥꾼'), ov('ko', '별 수호자', 'Star Guardian')],
    prefixes: { Dragonslayer: 'Dragonslayer ' },
  });
  assert.ok(bad.problems.some((p) => /K\/DA \[tr\]: no official skinline name/.test(p)));
  assert.ok(bad.problems.some((p) => /Dragonslayer \[tr\]: override "Yanlis"/.test(p)));
  assert.equal(bad.names.SKIN['K/DA'].tr, undefined);
});

test('commonWordPrefix works on words, not characters', () => {
  assert.equal(CN.commonWordPrefix(['Spirit Blossom', 'Spirit Blossom Springs']), 'Spirit Blossom');
  assert.equal(CN.commonWordPrefix(['Ab Cd', 'Abc Cd']), '');
});

test('freshness reports criterion name changes', () => {
  const a = { SKIN: { X: { en: 'X', tr: 'a', ko: 'b' } } };
  const b = { SKIN: { X: { en: 'X', tr: 'c', ko: 'b' } } };
  assert.deepEqual(F.diffCriterionNames(a, a), []);
  const d = F.compareData({
    committed: { champions: {}, skins: {}, sources: {}, criterionNames: a },
    fresh: { champions: {}, skins: {}, sources: {}, criterionNames: b },
  });
  assert.equal(d.changed, true);
  assert.match(F.summarize(d), /SKIN:X \[tr\]: a -> c/);
});

test('app.js crit tables are parsed (SKIN: prefix wins)', () => {
  const src = [
    '  tr: {',
    '    crit: {',
    '      "True Damage": "Gerçek Hasar",',
    '      "SKIN:True Damage": "True Damage",',
    '      "Arcade": "Jeton Düşmanı"',
    '    }',
    '  },',
  ].join('\n');
  const t = A.parseCritTables(src, ['tr']).tr;
  assert.equal(A.currentSkinName(t, 'True Damage'), 'True Damage');
  assert.equal(A.currentSkinName(t, 'Arcade'), 'Jeton Düşmanı');
});
