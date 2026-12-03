'use strict';
// Official localized names of the SKIN criteria (pure, no I/O).
// Source: CommunityDragon skinlines.json per locale (the names the League client shows on Riot's TR and KR servers).
// A criterion is mapped through scripts/data/skinlineMap.json (CDragon skinline ids):
//   - one line                    -> that line's official name
//   - several lines of one series -> the longest common leading word sequence of the line names
//                                    (Star Guardian Season 1..4 -> Star Guardian; Arcade: Heroes + Battle Bosses -> Arcade)
//   - several unrelated lines     -> the distinct line names joined with " / " (Sentinel / Ruined)
//   - criterion with a registered override { field: 'localizedName.<locale>' } (Dragonslayer: no CDragon line has that
//     name) -> the override value, which is VERIFIED against the localized skin names (common leading words of the
//     skins that make up the criterion). A stale override fails the sync.
// Nothing is ever invented: a missing localized line name is a problem and stops the sync.

const LOCALES = ['tr', 'ko'];
const LOCALE_FIELD = (loc) => `localizedName.${loc}`;

const WORD_SPLIT = /\s+/;
const TRAILING_PUNCT = /[\s:：,;/·-]+$/;

/** Longest common leading word sequence of the names ('' if none). Trailing ':' etc. is dropped. */
function commonWordPrefix(names) {
  if (!names.length) return '';
  const split = names.map((n) => String(n).trim().split(WORD_SPLIT));
  const first = split[0];
  let len = 0;
  while (len < first.length && split.every((w) => w[len] === first[len])) len++;
  return first.slice(0, len).join(' ').replace(TRAILING_PUNCT, '');
}

/** [{id,name}] or { id: {name} } -> { [id]: name } */
function nameById(list) {
  const out = {};
  const items = Array.isArray(list) ? list : Object.values(list);
  for (const it of items) out[it.id] = it.name;
  return out;
}

/**
 * @param {object} p
 * @param {object} p.lineMap       skinlineMap.json content ({criteria:{<crit>:{lines:[ids]}}})
 * @param {object} p.skinlines     { tr: [{id,name}], ko: [{id,name}] } localized skinlines.json
 * @param {object} p.localSkins    { tr: skins.json, ko: skins.json } localized skins (only used to verify overrides)
 * @param {Array}  p.skinIndex     normalized English skins ({id,name,lines})
 * @param {Array}  p.overrides     overrides.json records
 * @param {object} p.prefixes      { [crit]: skinNamePrefix } (English skin-name filter of a criterion)
 * @returns {{ names: {SKIN: object}, origin: object, problems: string[] }}
 */
function buildCriterionNames({ lineMap, skinlines, localSkins, skinIndex, overrides, prefixes = {} }) {
  const problems = [];
  const lineNames = {};
  const localSkinNames = {};
  for (const loc of LOCALES) {
    lineNames[loc] = nameById(skinlines[loc] || []);
    localSkinNames[loc] = nameById(localSkins[loc] || []);
  }
  const names = {};
  const origin = {};
  for (const [crit, def] of Object.entries(lineMap.criteria)) {
    names[crit] = { en: crit };
    origin[crit] = {};
    for (const loc of LOCALES) {
      const override = overrides.find((o) => o.criterion === crit && o.field === LOCALE_FIELD(loc));
      if (override && prefixes[crit] === undefined) {
        // series-name override: must be a leading-word prefix of every official line name of the criterion
        const found = def.lines.map((id) => lineNames[loc][id]);
        const ok = found.every((n) => n && (n === override.value || n.startsWith(`${override.value} `)));
        if (!ok) problems.push(`${crit} [${loc}]: override "${override.value}" is not a prefix of the line names`);
        names[crit][loc] = override.value;
        origin[crit][loc] = 'override';
        continue;
      }
      if (override) {
        // verify against the localized names of the skins that define the criterion
        const lineSet = new Set(def.lines);
        const prefix = prefixes[crit];
        const skinNames = skinIndex
          .filter((s) => s.lines.some((l) => lineSet.has(l)) && (!prefix || s.name.startsWith(prefix)))
          .map((s) => localSkinNames[loc][s.id])
          .filter(Boolean);
        const derived = commonWordPrefix(skinNames);
        if (!skinNames.length || derived !== override.value) {
          problems.push(
            `${crit} [${loc}]: override "${override.value}" does not match the localized skin names (common prefix "${derived}" from ${skinNames.length} skins)`,
          );
        }
        names[crit][loc] = override.value;
        origin[crit][loc] = 'override';
        continue;
      }
      const found = def.lines.map((id) => lineNames[loc][id]);
      if (found.some((n) => !n)) {
        problems.push(`${crit} [${loc}]: no official skinline name for line id(s) ${def.lines.join(', ')}`);
        continue;
      }
      let value;
      if (found.length === 1) {
        value = found[0].trim();
        origin[crit][loc] = 'line';
      } else {
        const common = commonWordPrefix(found);
        if (common) {
          value = common;
          origin[crit][loc] = 'lines-common-prefix';
        } else {
          value = [...new Set(found.map((n) => n.trim()))].join(' / ');
          origin[crit][loc] = 'lines-joined';
        }
      }
      names[crit][loc] = value;
    }
    for (const loc of LOCALES) if (!names[crit][loc]) problems.push(`${crit} [${loc}]: empty`);
  }
  return { names: { SKIN: names }, origin, problems };
}

module.exports = { buildCriterionNames, commonWordPrefix, nameById, LOCALES, LOCALE_FIELD };
