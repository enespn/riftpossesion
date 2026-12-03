// LoL data pack for @rift/game-core. All game data lives in the JSON files next to this module.
import champions from './champions.json' with { type: 'json' };
import skins from './skins.json' with { type: 'json' };
import criteria from './criteria.json' with { type: 'json' };
import quotas from './quotas.json' with { type: 'json' };
import aliases from './aliases.json' with { type: 'json' };
import matchRules from './matchRules.json' with { type: 'json' };

export default {
  id: 'lol',
  // name -> attributes of every answer the player can type
  champions,
  // criterion name -> list of champion names that belong to it (membership lists)
  groups: skins,
  // [{ name, cat, color, weight }] in the original order (order feeds the seeded RNG)
  criteria,
  // category -> number of hexes (sum is 39 today, board has 37 hexes)
  quotas,
  // lower-case typed input -> canonical champion name
  aliases,
  // champion attribute names compared against a criterion name (string equality / array membership)
  matchFields: ['regions', 'region', 'ranges', 'range', 'roles', 'role', 'species', 'gender', 'traits', 'resource'],
  // criterion name -> extra rules ({ field, op: 'includes' | 'between' | 'gt', ... }); any rule matching counts
  matchRules,
};
