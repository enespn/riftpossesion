'use strict';
// Pure comparison of the committed pack data with freshly generated data (no I/O, no network).

const MAX_LISTED = 40;

const arr = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);
const sameValue = (a, b) =>
  JSON.stringify(Array.isArray(a) ? [...a].sort() : a) === JSON.stringify(Array.isArray(b) ? [...b].sort() : b);

/** Version moves of the sources that carry a real version (Universe/Wiki are dated snapshots and are ignored). */
function diffSources(committed, fresh) {
  const moved = [];
  for (const key of ['ddragon', 'communitydragon']) {
    const from = committed && committed[key] ? committed[key].version : null;
    const to = fresh && fresh[key] ? fresh[key].version : null;
    if (from !== to) moved.push({ source: key, from, to });
  }
  return moved;
}

/** champions: { name: { field: value } } */
function diffChampions(committed, fresh) {
  const added = Object.keys(fresh).filter((n) => !(n in committed));
  const removed = Object.keys(committed).filter((n) => !(n in fresh));
  const changed = [];
  for (const name of Object.keys(fresh)) {
    if (!(name in committed)) continue;
    const fields = {};
    for (const f of new Set([...Object.keys(committed[name]), ...Object.keys(fresh[name])])) {
      if (!sameValue(committed[name][f], fresh[name][f])) fields[f] = { from: committed[name][f], to: fresh[name][f] };
    }
    if (Object.keys(fields).length) changed.push({ name, fields });
  }
  return { added, removed, changed };
}

/** skins: { criterion: [champion] } -> per-criterion membership changes */
function diffSkins(committed, fresh) {
  const out = [];
  for (const crit of new Set([...Object.keys(committed), ...Object.keys(fresh)])) {
    const before = arr(committed[crit]);
    const after = arr(fresh[crit]);
    const gained = after.filter((n) => !before.includes(n));
    const lost = before.filter((n) => !after.includes(n));
    if (gained.length || lost.length || !(crit in committed) || !(crit in fresh)) {
      out.push({ criterion: crit, gained, lost, newGroup: !(crit in committed), droppedGroup: !(crit in fresh) });
    }
  }
  return out;
}

/** criterionNames: { SKIN: { crit: { en, tr, ko } } } -> list of { category, criterion, locale, from, to } */
function diffCriterionNames(committed, fresh) {
  const out = [];
  for (const cat of new Set([...Object.keys(committed || {}), ...Object.keys(fresh || {})])) {
    const a = (committed && committed[cat]) || {};
    const b = (fresh && fresh[cat]) || {};
    for (const crit of new Set([...Object.keys(a), ...Object.keys(b)])) {
      for (const locale of new Set([...Object.keys(a[crit] || {}), ...Object.keys(b[crit] || {})])) {
        const from = a[crit] ? a[crit][locale] : undefined;
        const to = b[crit] ? b[crit][locale] : undefined;
        if (from !== to) out.push({ category: cat, criterion: crit, locale, from, to });
      }
    }
  }
  return out;
}

function compareData({ committed, fresh }) {
  const sources = diffSources(committed.sources, fresh.sources);
  const champions = diffChampions(committed.champions, fresh.champions);
  const skins = diffSkins(committed.skins, fresh.skins);
  // optional: only compared when the caller provides both sides
  const criterionNames =
    committed.criterionNames && fresh.criterionNames
      ? diffCriterionNames(committed.criterionNames, fresh.criterionNames)
      : [];
  const changed =
    criterionNames.length > 0 ||
    sources.length > 0 ||
    champions.added.length > 0 ||
    champions.removed.length > 0 ||
    champions.changed.length > 0 ||
    skins.length > 0;
  return { changed, sources, champions, skins, criterionNames };
}

const show = (v) => (Array.isArray(v) ? `[${v.join(', ')}]` : v === undefined ? '(none)' : String(v));
const cap = (lines, label) =>
  lines.length > MAX_LISTED
    ? [...lines.slice(0, MAX_LISTED), `  ... and ${lines.length - MAX_LISTED} more ${label}`]
    : lines;

/** Short, human-readable summary (Markdown-safe plain text). Empty string when nothing changed. */
function summarize(diff, { warnings = [] } = {}) {
  if (!diff.changed) return '';
  const lines = [];
  if (diff.champions.added.length) {
    lines.push('NEW CHAMPIONS (need curation: species, gender, region entries in packages/pack-lol/curation/):');
    for (const n of diff.champions.added) lines.push(`  - ${n}`);
  }
  if (diff.champions.removed.length) {
    lines.push('Champions no longer in the source:');
    for (const n of diff.champions.removed) lines.push(`  - ${n}`);
  }
  if (diff.sources.length) {
    lines.push('Source versions moved:');
    for (const s of diff.sources) lines.push(`  - ${s.source}: ${s.from || '(none)'} -> ${s.to || '(none)'}`);
  }
  if (diff.champions.changed.length) {
    lines.push(`Champion field changes (${diff.champions.changed.length} champions):`);
    const rows = diff.champions.changed.map(
      (c) =>
        `  - ${c.name}: ` +
        Object.entries(c.fields)
          .map(([f, v]) => `${f} ${show(v.from)} -> ${show(v.to)}`)
          .join('; '),
    );
    lines.push(...cap(rows, 'champions'));
  }
  if (diff.skins.length) {
    lines.push(`Skin group membership changes (${diff.skins.length} groups):`);
    const rows = diff.skins.map((s) => {
      const parts = [];
      if (s.newGroup) parts.push('new group');
      if (s.droppedGroup) parts.push('group gone');
      if (s.gained.length) parts.push(`+${s.gained.join(', ')}`);
      if (s.lost.length) parts.push(`-${s.lost.join(', ')}`);
      return `  - ${s.criterion}: ${parts.join(' | ')}`;
    });
    lines.push(...cap(rows, 'groups'));
  }
  if (diff.criterionNames && diff.criterionNames.length) {
    lines.push(`Criterion display name changes (${diff.criterionNames.length}):`);
    const rows = diff.criterionNames.map(
      (c) => `  - ${c.category}:${c.criterion} [${c.locale}]: ${show(c.from)} -> ${show(c.to)}`,
    );
    lines.push(...cap(rows, 'names'));
  }
  if (warnings.length) {
    lines.push('Pipeline warnings:');
    lines.push(
      ...cap(
        warnings.map((w) => `  - ${w}`),
        'warnings',
      ),
    );
  }
  lines.push(
    '',
    'Next: run `npm run data:sync`, review docs/data-report.md and the diff, curate new champions, then commit.',
  );
  return lines.join('\n');
}

module.exports = { diffSources, diffChampions, diffSkins, diffCriterionNames, compareData, summarize };
