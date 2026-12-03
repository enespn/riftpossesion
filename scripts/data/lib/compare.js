'use strict';
// Pure comparison of our game data against the freshly generated data.
const { normName, classifyOurResource, classifyResource, deriveRange } = require('./normalize');

const arr = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

/** { [ourName]: ddragonName | null } */
function mapOurNames(ourNames, ddragonChampions) {
  const byNorm = {};
  for (const n of Object.keys(ddragonChampions)) byNorm[normName(n)] = n;
  const out = {};
  for (const n of ourNames) out[n] = byNorm[normName(n)] || null;
  return out;
}

function compareSkins(oursSkins, generatedSkins, details, ourToDD) {
  const result = {};
  const unknownNames = [];
  for (const [crit, srcList] of Object.entries(generatedSkins)) {
    const ourList = (oursSkins[crit] || []).map((n) => {
      const dd = ourToDD[n] === undefined ? n : ourToDD[n];
      if (!dd) unknownNames.push({ criterion: crit, name: n });
      return dd || n;
    });
    const missing = srcList
      .filter((n) => !ourList.includes(n))
      .map((n) => ({ champion: n, skins: details[crit].skins[n] }));
    const extra = ourList.filter((n) => !srcList.includes(n));
    result[crit] = {
      status: details[crit].status,
      lines: details[crit].lines,
      oursCount: ourList.length,
      sourceCount: srcList.length,
      missing,
      extra,
    };
  }
  const notGenerated = Object.keys(oursSkins).filter((c) => !(c in generatedSkins));
  return { byCriterion: result, notGenerated, unknownNames };
}

function compareRoles(ourChamps, ddragonChampions, ourToDD) {
  const diffs = [];
  for (const [name, ours] of Object.entries(ourChamps)) {
    const dd = ddragonChampions[ourToDD[name]];
    if (!dd) continue;
    const o = arr(ours.roles);
    if (!sameSet(o, dd.tags)) diffs.push({ name, ours: o, source: dd.tags });
  }
  return diffs;
}

function compareResource(ourChamps, ddragonChampions, ourToDD) {
  const diffs = [];
  const crosstab = {}; // partype -> { ourClass: count }
  for (const [name, ours] of Object.entries(ourChamps)) {
    const dd = ddragonChampions[ourToDD[name]];
    if (!dd) continue;
    const oc = classifyOurResource(ours.resource);
    const sc = classifyResource(dd.partype);
    const row = (crosstab[dd.partype] = crosstab[dd.partype] || {});
    row[oc] = (row[oc] || 0) + 1;
    if (oc !== sc) diffs.push({ name, oursRaw: ours.resource, oursClass: oc, partype: dd.partype, sourceClass: sc });
  }
  return { diffs, crosstab };
}

function compareRange(ourChamps, ddragonChampions, ourToDD, wikiById, threshold) {
  const diffs = [];
  const dual = [];
  const thresholdVsWiki = [];
  for (const [name, ours] of Object.entries(ourChamps)) {
    const dd = ddragonChampions[ourToDD[name]];
    if (!dd) continue;
    const derived = deriveRange(dd.attackrange, threshold);
    const o = arr(ours.ranges);
    const w = wikiById[dd.key];
    if (w && w.rangetype && w.rangetype !== derived) {
      thresholdVsWiki.push({ name, attackrange: dd.attackrange, derived, wiki: w.rangetype });
    }
    if (o.length > 1) {
      dual.push({ name, ours: o, attackrange: dd.attackrange, derived, wiki: w ? w.rangetype : null });
    } else if (!sameSet(o, [derived])) {
      diffs.push({ name, ours: o, attackrange: dd.attackrange, derived, wiki: w ? w.rangetype : null });
    }
  }
  return { diffs, dual, thresholdVsWiki };
}

function compareRegion(ourChamps, ddragonChampions, ourToDD, universe) {
  const conflicts = []; // source region not among ours
  const oursExtra = []; // ours is a superset (multi-region, not verifiable from single faction)
  const noSource = [];
  let exact = 0;
  for (const [name, ours] of Object.entries(ourChamps)) {
    const dd = ddragonChampions[ourToDD[name]];
    const u = dd ? universe[normName(dd.name)] : null;
    if (!u) {
      noSource.push(name);
      continue;
    }
    const o = arr(ours.regions).filter((r) => r !== 'Runeterra');
    const s = u.region ? [u.region] : [];
    if (sameSet(o, s)) exact++;
    else if (s.length === 0) oursExtra.push({ name, ours: o, source: 'unaffiliated' });
    else if (o.includes(s[0])) oursExtra.push({ name, ours: o, source: s[0] });
    else conflicts.push({ name, ours: o, source: u.region || 'unaffiliated' });
  }
  return { exact, conflicts, oursExtra, noSource };
}

function compareYear(ourChamps, ddragonChampions, ourToDD, universe, wikiById) {
  const diffs = [];
  for (const [name, ours] of Object.entries(ourChamps)) {
    const dd = ddragonChampions[ourToDD[name]];
    const u = dd ? universe[normName(dd.name)] : null;
    const w = dd ? wikiById[dd.key] : null;
    const wy = w && w.date ? Number(w.date.slice(0, 4)) : null;
    const uy = u ? u.year : null;
    if ((uy !== null && uy !== ours.year) || (wy !== null && wy !== ours.year)) {
      diffs.push({
        name,
        ours: ours.year,
        universe: uy,
        universeDate: u && u.releaseDate,
        wiki: wy,
        wikiDate: w && w.date,
      });
    }
  }
  return diffs;
}

function missingFromSource(ourToDD) {
  return Object.entries(ourToDD)
    .filter(([, dd]) => !dd)
    .map(([n]) => n);
}

module.exports = {
  arr,
  sameSet,
  mapOurNames,
  compareSkins,
  compareRoles,
  compareResource,
  compareRange,
  compareRegion,
  compareYear,
  missingFromSource,
};
