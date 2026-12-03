'use strict';
// The data pipeline without any output: fetch sources, normalize, derive, build. Returns everything in memory.
// Used by sync.js (writes the results) and check.js (compares them with the committed files).
const fs = require('node:fs/promises');
const path = require('node:path');
const { cachedText } = require('./http');
const N = require('./normalize');
const B = require('./build');
const M = require('./mechanics');
const Cu = require('./curation');
const CN = require('./criterionNames');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const PACK = path.join(ROOT, 'packages', 'pack-lol');
const CURATION = path.join(PACK, 'curation');
const DATA_DIR = path.join(ROOT, 'scripts', 'data');

const DDRAGON = 'https://ddragon.leagueoflegends.com';
const CDRAGON = 'https://raw.communitydragon.org/latest';
const CD_V1 = `${CDRAGON}/plugins/rcp-be-lol-game-data/global/default/v1`;
const CD_LOCALES = { tr: 'tr_tr', ko: 'ko_kr' };
const UNIVERSE = 'https://universe-meeps.leagueoflegends.com/v1/en_us/champion-browse/index.json';
const WIKI = 'https://wiki.leagueoflegends.com/en-us/Module:ChampionData/data?action=raw';

const readJson = async (f) => JSON.parse(await fs.readFile(f, 'utf8'));

/**
 * @param {{ refresh?: boolean, cacheRoot: string, now?: Date }} opts cacheRoot = directory for the raw downloads
 */
async function buildAll({ refresh = false, cacheRoot, now = new Date() }) {
  const day = now.toISOString().slice(0, 10);
  const sources = {};

  // Riot Data Dragon (official)
  const versions = JSON.parse(
    (
      await cachedText(`${DDRAGON}/api/versions.json`, path.join(cacheRoot, 'ddragon'), 'versions.json', {
        refresh: true,
      })
    ).text,
  );
  const ddVersion = versions[0];
  const ddUrl = `${DDRAGON}/cdn/${ddVersion}/data/en_US/championFull.json`;
  const dd = await cachedText(ddUrl, path.join(cacheRoot, 'ddragon', ddVersion), 'championFull.json', { refresh });
  const ddragonRaw = JSON.parse(dd.text);
  const ddragon = N.normalizeDDragon(ddragonRaw);
  sources.ddragon = {
    url: ddUrl,
    version: ddVersion,
    fetchedAt: now.toISOString(),
    fromCache: dd.fromCache,
    license: 'Riot Games API / Data Dragon (official, free)',
  };

  // CommunityDragon
  const meta = JSON.parse(
    (
      await cachedText(`${CDRAGON}/content-metadata.json`, path.join(cacheRoot, 'cdragon'), 'content-metadata.json', {
        refresh: true,
      })
    ).text,
  );
  const cdVersion = meta.version;
  const cdDir = path.join(cacheRoot, 'cdragon', cdVersion.replace(/[^\w.+-]/g, '_'));
  const sl = await cachedText(`${CD_V1}/skinlines.json`, cdDir, 'skinlines.json', { refresh });
  const sk = await cachedText(`${CD_V1}/skins.json`, cdDir, 'skins.json', { refresh });
  const skinlines = JSON.parse(sl.text);
  const skinsRaw = JSON.parse(sk.text);
  sources.communitydragon = {
    url: [`${CD_V1}/skinlines.json`, `${CD_V1}/skins.json`],
    version: cdVersion,
    fetchedAt: now.toISOString(),
    fromCache: sl.fromCache && sk.fromCache,
    license: 'CommunityDragon (data extracted from the game client; Riot IP)',
  };

  // Localized CommunityDragon data (same snapshot as en): official skinline names on the TR / KR servers
  const localeSkinlines = {};
  const localeSkins = {};
  for (const [loc, dir] of Object.entries(CD_LOCALES)) {
    const base = `${CDRAGON}/plugins/rcp-be-lol-game-data/global/${dir}/v1`;
    const lsl = await cachedText(`${base}/skinlines.json`, cdDir, `skinlines.${dir}.json`, { refresh });
    const lsk = await cachedText(`${base}/skins.json`, cdDir, `skins.${dir}.json`, { refresh });
    localeSkinlines[loc] = JSON.parse(lsl.text);
    localeSkins[loc] = JSON.parse(lsk.text);
    sources[`communitydragon_${dir}`] = {
      url: [`${base}/skinlines.json`, `${base}/skins.json`],
      version: cdVersion,
      fetchedAt: now.toISOString(),
      fromCache: lsl.fromCache && lsk.fromCache,
      license: 'CommunityDragon (data extracted from the game client; Riot IP)',
    };
  }

  // Riot Universe (official lore site)
  const uni = await cachedText(UNIVERSE, path.join(cacheRoot, 'universe', day), 'champion-browse.json', { refresh });
  const universe = N.normalizeUniverse(JSON.parse(uni.text));
  sources.universe = {
    url: UNIVERSE,
    version: `snapshot ${day}`,
    fetchedAt: now.toISOString(),
    fromCache: uni.fromCache,
    license: 'Riot Universe public JSON (official, undocumented)',
  };

  // LoL Wiki (cross-check only: release date + range type)
  const wk = await cachedText(WIKI, path.join(cacheRoot, 'wiki', day), 'ChampionData.lua', { refresh });
  const wiki = N.parseWikiChampionData(wk.text);
  sources.wiki = {
    url: WIKI,
    version: `snapshot ${day}`,
    fetchedAt: now.toISOString(),
    fromCache: wk.fromCache,
    license: 'CC BY-SA 3.0 (attribution required if used in the game)',
  };

  // Normalize
  const keyToName = {};
  for (const c of Object.values(ddragon.champions)) keyToName[c.key] = c.name;
  const skinIndex = N.buildSkinIndex(skinsRaw, keyToName);
  const lineMap = await readJson(path.join(DATA_DIR, 'skinlineMap.json'));
  const overridesFile = await readJson(path.join(DATA_DIR, 'overrides.json'));
  const overrides = overridesFile.overrides;
  const existing = {
    champions: await readJson(path.join(PACK, 'champions.json')),
    skins: await readJson(path.join(PACK, 'skins.json')),
    criteria: await readJson(path.join(PACK, 'criteria.json')),
  };
  const problems = B.validateOverrides(overrides, {
    championNames: Object.keys(ddragon.champions),
    criterionNames: Object.keys(lineMap.criteria),
  });
  if (problems.length) throw new Error(`overrides.json is invalid:\n  ${problems.join('\n  ')}`);

  const prefixes = B.criterionNamePrefixes(overrides);
  const groups = N.buildSkinGroups(skinIndex, lineMap.criteria, prefixes);

  const localized = CN.buildCriterionNames({
    lineMap,
    skinlines: localeSkinlines,
    localSkins: localeSkins,
    skinIndex,
    overrides,
    prefixes,
  });
  if (localized.problems.length) throw new Error(`criterion names are invalid:\n  ${localized.problems.join('\n  ')}`);
  const wikiById = {};
  for (const w of Object.values(wiki)) if (w.id) wikiById[w.id] = w;

  // Review output (raw source view)
  const reviewChampions = {};
  for (const c of Object.values(ddragon.champions).sort((a, b) => a.name.localeCompare(b.name))) {
    const u = universe[N.normName(c.name)] || null;
    const w = wikiById[c.key] || null;
    reviewChampions[c.name] = {
      key: c.key,
      id: c.id,
      tags: c.tags,
      partype: c.partype,
      resourceClass: N.classifyResource(c.partype),
      attackrange: c.attackrange,
      rangeDerived: N.deriveRange(c.attackrange),
      region: u ? u.region : null,
      regionSlug: u ? u.regionSlug : null,
      releaseDate: u ? u.releaseDate : null,
      year: u ? u.year : null,
      wikiDate: w ? w.date : null,
      wikiRangeType: w ? w.rangetype : null,
    };
  }
  const skinsOut = {};
  const details = {};
  for (const [crit, g] of Object.entries(groups)) {
    skinsOut[crit] = g.champions;
    details[crit] = { lines: lineMap.criteria[crit].lines, status: lineMap.criteria[crit].status, skins: g.skins };
  }

  // Curation: mechanics are derived from the Data Dragon spell text (definitions: packages/pack-lol/MECHANICS.md);
  // species/gender and extra regions are the committed, sourced hand lists in packages/pack-lol/curation/.
  const baseline = {
    champions: await readJson(path.join(DATA_DIR, 'baseline', 'champions.json')),
    skins: await readJson(path.join(DATA_DIR, 'baseline', 'skins.json')),
    matchRules: await readJson(path.join(DATA_DIR, 'baseline', 'matchRules.json')),
  };
  const mechNames = existing.criteria.filter((c) => c.cat === 'MECH').map((c) => c.name);
  const championOrder = [
    ...Object.keys(existing.champions).filter((n) => ddragon.champions[n]),
    ...Object.keys(ddragon.champions)
      .filter((n) => !(n in existing.champions))
      .sort((a, b) => a.localeCompare(b)),
  ];
  const mechanics = M.deriveMechanics(ddragonRaw.data, { mechNames, championOrder, version: ddVersion });
  const curation = { ...(await Cu.loadCuration(CURATION)), mechanics };
  const curationProblems = Cu.validateCuration(curation, {
    championNames: championOrder,
    regionNames: existing.criteria.filter((c) => c.cat === 'REGION').map((c) => c.name),
    speciesNames: existing.criteria.filter((c) => c.cat === 'SPECIES').map((c) => c.name),
    genderNames: existing.criteria.filter((c) => c.cat === 'GENDER').map((c) => c.name),
    mechNames,
  });
  if (curationProblems.length) throw new Error(`curation is invalid:\n  ${curationProblems.join('\n  ')}`);
  const curated = Cu.curatedFields(curation, mechNames);
  const baseRegions = {};
  for (const n of championOrder) {
    const u = universe[N.normName(n)];
    baseRegions[n] = u && u.region ? [u.region] : ['Runeterra'];
  }

  const built = B.buildChampions({ existing: existing.champions, ddragon, universe, wikiById, overrides, curated });
  const builtSkins = B.buildSkinLists(existing.skins, skinsOut, Object.keys(built.champions));
  const warnings = [...built.warnings, ...builtSkins.warnings];

  return {
    sources,
    ddVersion,
    cdVersion,
    ddragon,
    universe,
    skinIndex,
    skinlines,
    lineMap,
    criterionNames: localized.names,
    criterionNameOrigin: localized.origin,
    localeSkinlines,
    overrides,
    existing,
    baseline,
    reviewChampions,
    skinsOut,
    details,
    mechanics,
    mechNames,
    championOrder,
    curation,
    baseRegions,
    built,
    builtSkins,
    warnings,
  };
}

module.exports = { buildAll, readJson, ROOT, PACK, CURATION };
