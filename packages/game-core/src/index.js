// @rift/game-core public API. Everything is pure; the data set comes from a pack (see pack.js).
import { compilePack } from './pack.js';
import { createSeededRng, pickWeightedUnique } from './rng.js';
import { BOARD_SIZE, AXIAL_DIRECTIONS, hexNeighbors, generateBoard, selectBalancedCriteria } from './board.js';
import { matchesCriteria } from './criteria.js';
import { resolveChampionName } from './resolveName.js';
import {
  isSoloMode,
  isSingleClientMode,
  triangular,
  mistakePenalty,
  determineWinner,
  findConnectedChain,
  validateMove,
  registerMistake,
  applyMove,
} from './rules.js';
import { calculateOptimalChampions } from './optimal.js';

export {
  compilePack,
  createSeededRng,
  pickWeightedUnique,
  BOARD_SIZE,
  AXIAL_DIRECTIONS,
  hexNeighbors,
  isSoloMode,
  isSingleClientMode,
  triangular,
  mistakePenalty,
  determineWinner,
};

// Binds the engine to a data pack.
export function createGame(pack) {
  const cp = compilePack(pack);
  return {
    pack,
    championNames: cp.championNames,
    generateBoard: (seed = null, rng = null) => generateBoard(cp, seed, rng),
    selectBalancedCriteria: (rng) => selectBalancedCriteria(cp, rng),
    matchesCriteria: (champName, crit) => matchesCriteria(cp, champName, crit),
    resolveChampionName: (input, opts) => resolveChampionName(cp, input, opts),
    findConnectedChain: (state, targetHex, champName, playerNum) =>
      findConnectedChain(cp, state, targetHex, champName, playerNum),
    validateMove: (state, hexId, champInput) => validateMove(cp, state, hexId, champInput),
    registerMistake,
    applyMove: (state, hex, champName, stats) => applyMove(cp, state, hex, champName, stats),
    calculateOptimalChampions: (board, chainingEnabled) => calculateOptimalChampions(cp, board, chainingEnabled),
  };
}
