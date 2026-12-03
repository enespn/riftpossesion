'use strict';
// Pure builders: turn normalized source data + registered overrides + preserved fields into the game data files.
const { normName } = require('./normalize');

const CHAMPION_FIELDS = ['regions', 'species', 'gender', 'roles', 'resource', 'ranges', 'year', 'traits'];
// Fields that are NOT derived from a source yet: kept from the current champions.json (or overrides).
const PRESERVED_FIELDS = ['species', 'gender', 'traits'];
const OVERRIDE_CHAMPION_FIELDS = new Set(CHAMPION_FIELDS);
const OVERRIDE_CRITERION_FIELDS = new Set(['skinNamePrefix', 'localizedName.tr', 'localizedName.ko']);
const NO_REGION = ['Runeterra'];

/** Returns a list of problems (strings); empty = valid. */
function validateOverrides(list, { championNames = null, criterionNames = null } = {}) {
  const problems = [];
  if (!Array.isArray(list)) return ['overrides must be an array'];
  list.forEach((o, i) => {
    const id = `overrides[${i}]`;
    const hasChamp = typeof o.champion === 'string' && o.champion;
    const hasCrit = typeof o.criterion === 'string' && o.criterion;
    if (hasChamp === hasCrit) problems.push(`${id}: exactly one of champion/criterion is required`);
    if (typeof o.field !== 'string' || !o.field) problems.push(`${id}: field is required`);
    if (!('value' in o)) problems.push(`${id}: value is required`);
    if (typeof o.source !== 'string' || !/^https:\/\/\S+$/.test(o.source))
      problems.push(`${id}: source must be an https URL`);
    if (typeof o.reason !== 'string' || o.reason.trim().length < 10) problems.push(`${id}: reason is required`);
    if (hasChamp && !OVERRIDE_CHAMPION_FIELDS.has(o.field)) problems.push(`${id}: unknown champion field "${o.field}"`);
    if (hasCrit && !OVERRIDE_CRITERION_FIELDS.has(o.field))
      problems.push(`${id}: unknown criterion field "${o.field}"`);
    if (hasChamp && championNames && !championNames.includes(o.champion))
      problems.push(`${id}: unknown champion "${o.champion}"`);
    if (hasCrit && criterionNames && !criterionNames.includes(o.criterion))
      problems.push(`${id}: unknown criterion "${o.criterion}"`);
  });
  return problems;
}

function criterionNamePrefixes(overrides) {
  const out = {};
  for (const o of overrides) if (o.criterion && o.field === 'skinNamePrefix') out[o.criterion] = o.value;
  return out;
}

/**
 * Build the final champions object.
 * ctx: { existing, ddragon: {champions}, universe, wikiById, overrides, curated? }
 * curated (optional): champion -> { species, gender, traits, extraRegions } from lib/curation.js curatedFields.
 * Without it, species/gender/traits are kept from `existing`.
 * Order: existing order first (pool order matters), then new DDragon champions alphabetically.
 * Returns { champions, warnings, conflicts }
 */
function buildChampions({ existing, ddragon, universe, wikiById, overrides, curated = null }) {
  const warnings = [];
  const ddByNorm = {};
  for (const n of Object.keys(ddragon.champions)) ddByNorm[normName(n)] = n;

  const order = [];
  for (const n of Object.keys(existing)) {
    if (ddByNorm[normName(n)]) order.push(ddByNorm[normName(n)]);
    else warnings.push(`"${n}" is not in Data Dragon and was dropped`);
  }
  const have = new Set(order);
  for (const n of Object.keys(ddragon.champions).sort((a, b) => a.localeCompare(b))) {
    if (!have.has(n)) {
      order.push(n);
      warnings.push(`new champion "${n}": needs curation records (species-gender.json, mechanics) or overrides.json`);
    }
  }

  const existingByNorm = {};
  for (const [n, v] of Object.entries(existing)) existingByNorm[normName(n)] = v;

  const champions = {};
  const conflicts = []; // wiki rangetype vs attackrange threshold
  for (const name of order) {
    const dd = ddragon.champions[name];
    const old = existingByNorm[normName(name)] || {};
    const u = universe[normName(name)];
    const w = wikiById[dd.key];
    if (!u) throw new Error(`Universe has no entry for "${name}" (cannot determine region)`);
    if (!w || !w.date) throw new Error(`Wiki has no release date for "${name}" (key ${dd.key})`);
    const derived = dd.attackrange >= 300 ? 'Ranged' : 'Melee';
    if (!w.rangetype) throw new Error(`Wiki has no rangetype for "${name}"`);
    if (w.rangetype !== derived) conflicts.push({ name, attackrange: dd.attackrange, derived, wiki: w.rangetype });

    const cur = curated ? curated[name] : null;
    if (curated && !cur) warnings.push(`no curation record for "${name}"`);
    const regions = [];
    for (const r of [u.region, ...(cur ? cur.extraRegions : [])]) if (r && !regions.includes(r)) regions.push(r);

    const rec = {
      regions: regions.length ? regions : [...NO_REGION],
      species: cur ? cur.species : old.species,
      gender: cur ? cur.gender : old.gender,
      roles: [...dd.tags],
      resource: dd.partype === 'Mana' ? 'Mana' : dd.partype === 'Energy' ? 'Energy' : 'Manaless',
      ranges: [w.rangetype],
      year: Number(w.date.slice(0, 4)),
      traits: cur ? cur.traits : old.traits,
    };
    champions[name] = rec;
  }

  for (const o of overrides) {
    if (!o.champion) continue;
    const rec = champions[o.champion];
    if (!rec) throw new Error(`override targets unknown champion "${o.champion}"`);
    rec[o.field] = o.value;
  }

  // Emit in canonical key order, dropping fields that are still undefined.
  const out = {};
  for (const [name, rec] of Object.entries(champions)) {
    out[name] = {};
    for (const f of CHAMPION_FIELDS) if (rec[f] !== undefined) out[name][f] = rec[f];
  }
  return { champions: out, warnings, conflicts };
}

/**
 * Build final skins.json: criterion order = existing order; member order = existing members first
 * (stable), then new members in champions.json order.
 */
function buildSkinLists(existingSkins, generatedSkins, championOrder) {
  const rank = new Map(championOrder.map((n, i) => [n, i]));
  const out = {};
  const warnings = [];
  const keys = [...Object.keys(existingSkins), ...Object.keys(generatedSkins).filter((k) => !(k in existingSkins))];
  for (const crit of keys) {
    if (!(crit in generatedSkins)) {
      warnings.push(`criterion "${crit}" has no generated source list; kept as is`);
      out[crit] = existingSkins[crit];
      continue;
    }
    const gen = new Set(generatedSkins[crit]);
    const kept = (existingSkins[crit] || []).filter((n) => gen.has(n));
    const keptSet = new Set(kept);
    const added = generatedSkins[crit]
      .filter((n) => !keptSet.has(n))
      .sort((a, b) => (rank.get(a) ?? 1e9) - (rank.get(b) ?? 1e9));
    out[crit] = [...kept, ...added];
  }
  return { skins: out, warnings };
}

module.exports = {
  CHAMPION_FIELDS,
  PRESERVED_FIELDS,
  NO_REGION,
  validateOverrides,
  criterionNamePrefixes,
  buildChampions,
  buildSkinLists,
};
