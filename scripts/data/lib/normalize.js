'use strict';
// Pure normalization helpers for the data sync tool. No network, no file I/O.

const RANGED_THRESHOLD = 300;

// Universe faction slug -> our region criterion name (table lives in scripts/data/factionMap.json).
// 'unaffiliated' (null) deliberately has no region.
const FACTION_TO_REGION = require('../factionMap.json').map;

/** Lower-case, strip diacritics/punctuation so "Bel’Veth" === "Bel'Veth" === "belveth". */
function normName(s) {
  return String(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/** championFull.json -> { version, champions: { [displayName]: {...} } } */
function normalizeDDragon(full) {
  const champions = {};
  for (const c of Object.values(full.data)) {
    champions[c.name] = {
      key: Number(c.key),
      id: c.id,
      name: c.name,
      tags: [...c.tags],
      partype: c.partype,
      attackrange: c.stats.attackrange,
    };
  }
  return { version: full.version, champions };
}

/** Resource class used by the game: Mana / Energy / Manaless (everything else). */
function classifyResource(partype) {
  if (partype === 'Mana') return 'Mana';
  if (partype === 'Energy') return 'Energy';
  return 'Manaless';
}

/** Same classification for OUR stored resource string ("Mana", "Energy", "Manaless", "Fury/Other"...). */
function classifyOurResource(resource) {
  if (resource === 'Mana') return 'Mana';
  if (resource === 'Energy') return 'Energy';
  return 'Manaless';
}

function deriveRange(attackrange, threshold = RANGED_THRESHOLD) {
  return attackrange >= threshold ? 'Ranged' : 'Melee';
}

/**
 * CDragon skins.json (object keyed by id) -> flat list of non-base skins with a known champion.
 * Chromas are not separate entries in this file, so they are never counted.
 * keyToName: { [championKey]: displayName }
 */
function buildSkinIndex(skinsRaw, keyToName) {
  const list = Array.isArray(skinsRaw) ? skinsRaw : Object.values(skinsRaw);
  const out = [];
  for (const s of list) {
    if (s.isBase) continue;
    const champion = keyToName[Math.floor(s.id / 1000)];
    if (!champion) continue;
    out.push({
      id: s.id,
      champion,
      name: s.name,
      lines: (s.skinLines || []).map((l) => l.id),
      isLegacy: !!s.isLegacy,
    });
  }
  return out;
}

/**
 * Build per-criterion groups. map: { [criterion]: { lines: [ids], status } } (skinlineMap.json "criteria").
 * Returns { [criterion]: { champions: [sorted names], skins: { [champion]: [skin names] } } }
 */
function buildSkinGroups(skinIndex, map, namePrefixes = {}) {
  const groups = {};
  for (const [criterion, def] of Object.entries(map)) {
    if (!def.lines || def.lines.length === 0) continue;
    const lineSet = new Set(def.lines);
    const prefix = namePrefixes[criterion];
    const skins = {};
    for (const s of skinIndex) {
      if (!s.lines.some((l) => lineSet.has(l))) continue;
      if (prefix && !s.name.startsWith(prefix)) continue;
      (skins[s.champion] = skins[s.champion] || []).push(s.name);
    }
    groups[criterion] = { champions: Object.keys(skins).sort(), skins };
  }
  return groups;
}

/** Universe champion-browse -> { [normName]: { slug, name, regionSlug, region, releaseDate, year } } */
function normalizeUniverse(browse) {
  const out = {};
  for (const c of browse.champions) {
    const regionSlug = c['associated-faction-slug'] || 'unaffiliated';
    const releaseDate = c['release-date'] || null;
    out[normName(c.name)] = {
      slug: c.slug,
      name: c.name,
      regionSlug,
      region: FACTION_TO_REGION[regionSlug] || null,
      releaseDate,
      year: releaseDate ? new Date(releaseDate).getUTCFullYear() : null,
    };
  }
  return out;
}

/**
 * Minimal reader for the wiki's Module:ChampionData/data Lua table. Extracts only flat string/number fields.
 * Returns { [championKey]: { apiname, date, rangetype, resource, herotype, alttype, patch } }
 */
function parseWikiChampionData(lua) {
  const out = {};
  const parts = lua.split(/^ {2}\["([^"]+)"\]\s*=\s*\{/m);
  // parts: [prefix, name1, body1, name2, body2, ...]
  for (let i = 1; i < parts.length; i += 2) {
    const body = parts[i + 1];
    const str = (k) => {
      // Some wiki entries are indented with a tab, so accept any leading whitespace.
      const m = body.match(new RegExp(`^[ \\t]*\\["${k}"\\]\\s*=\\s*"([^"]*)"`, 'm'));
      return m ? m[1] : null;
    };
    const idm = body.match(/^[ \t]*\["id"\]\s*=\s*(\d+)/m);
    out[parts[i]] = {
      name: parts[i],
      id: idm ? Number(idm[1]) : null,
      apiname: str('apiname'),
      date: str('date'),
      patch: str('patch'),
      rangetype: str('rangetype'),
      resource: str('resource'),
      herotype: str('herotype'),
      alttype: str('alttype'),
    };
  }
  return out;
}

module.exports = {
  RANGED_THRESHOLD,
  FACTION_TO_REGION,
  normName,
  normalizeDDragon,
  classifyResource,
  classifyOurResource,
  deriveRange,
  buildSkinIndex,
  buildSkinGroups,
  normalizeUniverse,
  parseWikiChampionData,
};
