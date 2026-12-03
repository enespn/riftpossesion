// Compiles a raw data pack into the lookup structures the engine uses.
// Pack format (all fields plain JSON-compatible data):
//   champions   { [name]: { ...attributes } }
//   groups      { [criterionName]: string[] }       membership lists (optional)
//   criteria    [{ name, cat, color, weight }]       order is significant (feeds the seeded RNG)
//   quotas      { [cat]: number }                    must sum to >= BOARD_SIZE, order is significant
//                                                    (KNOWN: LoL pack sums to 39; the last 2 picks never reach the board)
//   aliases     { [lowercase input]: championName }  (optional)
//   matchFields string[]                             attribute names compared to the criterion name
//   matchRules  { [criterionName]: [{ field, op, ... }] }  extra rules, op: includes | between | gt (optional)
import { BOARD_SIZE } from './board.js';

export function compilePack(pack) {
  if (!pack || typeof pack !== 'object') throw new TypeError('pack must be an object');
  for (const key of ['champions', 'criteria', 'quotas', 'matchFields']) {
    if (!pack[key]) throw new TypeError(`pack.${key} is required`);
  }
  const quotaTotal = Object.values(pack.quotas).reduce((sum, n) => sum + n, 0);
  if (quotaTotal < BOARD_SIZE) {
    throw new RangeError(`pack.quotas must sum to at least ${BOARD_SIZE}, got ${quotaTotal}`);
  }

  for (const [cat, quota] of Object.entries(pack.quotas)) {
    const available = pack.criteria.filter((c) => c.cat === cat).length;
    if (available < quota) throw new RangeError(`pack.quotas.${cat} is ${quota} but only ${available} criteria exist`);
  }

  const championNames = Object.keys(pack.champions);
  return {
    champions: pack.champions,
    championNames,
    lowerNames: championNames.map((n) => n.toLowerCase()),
    groupSets: new Map(Object.entries(pack.groups || {}).map(([name, members]) => [name, new Set(members)])),
    criteria: pack.criteria,
    quotas: pack.quotas,
    categories: Object.keys(pack.quotas),
    aliases: pack.aliases || {},
    matchFields: pack.matchFields,
    matchRules: pack.matchRules || {},
  };
}
