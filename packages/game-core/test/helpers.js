import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { createGame } from '../src/index.js';
import pack from '../../pack-lol/index.js';

export { pack };
export const game = createGame(pack);

export function readGolden(name) {
  return JSON.parse(readFileSync(fileURLToPath(new URL(`../../../test/golden/${name}`, import.meta.url)), 'utf8'));
}

// Minimal hand-made board hex
export const hex = (q, r, name, owner = 0) => ({
  id: `hex_${q}_${r}`,
  q,
  r,
  owner,
  criteriaObj: { name, cat: 'TEST', color: '#000', weight: 1 },
});

export function makeState(board, overrides = {}) {
  return {
    board,
    mode: 'same_screen',
    currentPlayer: 1,
    chainingEnabled: false,
    championLocking: false,
    usedChampions: [],
    soloStats: { totalPoints: 0, uniqueClaimedCount: 0, mistakeCount: 0 },
    ...overrides,
  };
}

export const newStats = () => ({
  moves: [],
  playerStats: {
    1: { hexesOccupied: 0, championsPlayed: [], hexesRetaken: 0, largestChain: 0, timeouts: 0, totalTimeSpent: 0 },
    2: { hexesOccupied: 0, championsPlayed: [], hexesRetaken: 0, largestChain: 0, timeouts: 0, totalTimeSpent: 0 },
  },
});
