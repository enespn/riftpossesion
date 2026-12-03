import { test } from 'node:test';
import assert from 'node:assert/strict';
import F from '../../../scripts/data/lib/freshness.js';

const src = (dd, cd) => ({
  ddragon: { version: dd },
  communitydragon: { version: cd },
  universe: { version: 'snapshot 2026-12-02' },
  wiki: { version: 'snapshot 2026-12-02' },
});
const champ = (over = {}) => ({ regions: ['Demacia'], roles: ['Mage'], year: 2010, traits: ['Stun'], ...over });
const base = () => ({
  champions: { Annie: champ(), Garen: champ({ roles: ['Fighter', 'Tank'] }) },
  skins: { 'K/DA': ['Ahri', 'Akali'], Arcade: ['Garen'] },
  sources: src('16.23.1', 'cd-1'),
});

test('identical data (and snapshot-date-only source changes) report no change', () => {
  const fresh = base();
  fresh.sources.universe.version = 'snapshot 2026-12-03';
  fresh.champions.Garen.roles = ['Tank', 'Fighter']; // order-insensitive
  const d = F.compareData({ committed: base(), fresh });
  assert.equal(d.changed, false);
  assert.equal(F.summarize(d), '');
});

test('a new champion is reported prominently and asks for curation', () => {
  const fresh = base();
  fresh.champions.Newbie = champ();
  const d = F.compareData({ committed: base(), fresh });
  assert.equal(d.changed, true);
  assert.deepEqual(d.champions.added, ['Newbie']);
  const text = F.summarize(d);
  assert.match(text, /NEW CHAMPIONS/);
  assert.match(text, /- Newbie/);
  assert.match(text, /curation/);
});

test('source version moves and field changes are listed', () => {
  const fresh = base();
  fresh.sources = src('16.24.1', 'cd-1');
  fresh.champions.Annie.traits = ['Stun', 'Dash'];
  fresh.champions.Garen.year = 2011;
  const d = F.compareData({ committed: base(), fresh });
  assert.deepEqual(d.sources, [{ source: 'ddragon', from: '16.23.1', to: '16.24.1' }]);
  const text = F.summarize(d);
  assert.match(text, /ddragon: 16\.23\.1 -> 16\.24\.1/);
  assert.match(text, /Annie: traits \[Stun\] -> \[Stun, Dash\]/);
  assert.match(text, /Garen: year 2010 -> 2011/);
});

test('removed champions and skin group membership changes are listed', () => {
  const fresh = base();
  delete fresh.champions.Garen;
  fresh.skins['K/DA'] = ['Ahri', 'Seraphine'];
  fresh.skins.Brand = ['Annie'];
  delete fresh.skins.Arcade;
  const d = F.compareData({ committed: base(), fresh });
  assert.deepEqual(d.champions.removed, ['Garen']);
  const byCrit = Object.fromEntries(d.skins.map((s) => [s.criterion, s]));
  assert.deepEqual(byCrit['K/DA'].gained, ['Seraphine']);
  assert.deepEqual(byCrit['K/DA'].lost, ['Akali']);
  assert.equal(byCrit.Brand.newGroup, true);
  assert.equal(byCrit.Arcade.droppedGroup, true);
  const text = F.summarize(d, { warnings: ['something odd'] });
  assert.match(text, /Champions no longer in the source/);
  assert.match(text, /K\/DA: \+Seraphine \| -Akali/);
  assert.match(text, /something odd/);
});

test('long lists are capped', () => {
  const committed = base();
  const fresh = base();
  for (let i = 0; i < 100; i++) {
    committed.champions[`C${i}`] = champ({ year: 1999 });
    fresh.champions[`C${i}`] = champ({ year: 2000 });
  }
  const text = F.summarize(F.compareData({ committed, fresh }));
  assert.match(text, /\.\.\. and 60 more champions/);
});
