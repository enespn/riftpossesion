'use strict';
// Binds the pure @rift/game-core engine to the LoL data pack (ESM packages loaded via require()).
const gameCore = require('@rift/game-core');
const packLol = require('@rift/pack-lol').default;

const game = gameCore.createGame(packLol);

const CHAMPIONS = packLol.champions;
const championPool = Object.keys(CHAMPIONS);

// UTC "YYYY-MM-DD". Called per use so a pinned/fake Date (golden recorder) is honoured.
function getDailyDateKey() {
  return new Date().toISOString().slice(0, 10);
}

module.exports = {
  gameCore,
  game,
  packLol,
  CHAMPIONS,
  SKIN_LINES: packLol.groups,
  CRITERIA_METADATA: packLol.criteria,
  CATEGORY_QUOTAS: packLol.quotas,
  AXIAL_DIRECTIONS: gameCore.AXIAL_DIRECTIONS,
  createSeededRng: gameCore.createSeededRng,
  pickWeightedUnique: gameCore.pickWeightedUnique,
  selectBalancedCriteria: game.selectBalancedCriteria,
  matchesCriteria: game.matchesCriteria,
  generateBoard: game.generateBoard,
  calculateOptimalChampions: game.calculateOptimalChampions,
  findConnectedChain: (room, targetHex, champName, playerNum) =>
    game.findConnectedChain(room, targetHex, champName, playerNum),
  championPool,
  getDailyDateKey,
};
