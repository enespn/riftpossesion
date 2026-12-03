// Move rules: validation, hex claiming (chain / neighbours), scoring, end of game.
// No IO, no timers, no socket knowledge.
//
// `state` is any object with these fields (a server room satisfies it):
//   board            hex[]  { id, q, r, owner, criteriaObj, claimedBy?, claimedChampions? }
//   mode             string ('solo' | 'daily_solo' | 'same_screen' | 'friend' | 'online_summoners' ...)
//   currentPlayer    1 | 2
//   chainingEnabled  boolean
//   championLocking  boolean
//   usedChampions    string[]
//   soloStats        { totalPoints, uniqueClaimedCount, mistakeCount }
//
// validateMove is pure. registerMistake and applyMove MUTATE the given state (board hexes,
// usedChampions, soloStats) and the optional `stats` object, exactly like the old server did.
import { hexNeighbors } from './board.js';
import { matchesCriteria } from './criteria.js';
import { resolveChampionName } from './resolveName.js';

export const isSoloMode = (mode) => mode === 'solo' || mode === 'daily_solo';
// One client operates the whole session (no turn ownership checks).
export const isSingleClientMode = (mode) => isSoloMode(mode) || mode === 'same_screen';

// N hexes in one move -> N(N+1)/2 points.
export const triangular = (n) => (n * (n + 1)) / 2;
// k-th mistake in solo -> -k(k+1)/2 points (this returns the positive amount).
export const mistakePenalty = (k) => triangular(k);

export function determineWinner(p1Count, p2Count) {
  if (p1Count > p2Count) return 1;
  if (p2Count > p1Count) return 2;
  return 0;
}

// BFS from targetHex through hexes matching champName. Claims (mutates owner of) every reached hex that is
// not already owned by playerNum (solo modes re-claim always). Returns claimed hex ids in BFS order.
export function findConnectedChain(cp, state, targetHex, champName, playerNum) {
  const visited = new Set();
  const queue = [targetHex];
  visited.add(targetHex.id);
  const claimedHexIds = [];
  const solo = isSoloMode(state.mode);

  while (queue.length > 0) {
    const current = queue.shift();
    for (const neighbor of hexNeighbors(state.board, current)) {
      if (visited.has(neighbor.id)) continue;
      if (matchesCriteria(cp, champName, neighbor.criteriaObj.name)) {
        visited.add(neighbor.id);
        queue.push(neighbor);
        if (neighbor.owner !== playerNum || solo) {
          neighbor.owner = playerNum;
          claimedHexIds.push(neighbor.id);
        }
      }
    }
  }
  return claimedHexIds;
}

// Pure. Result codes:
//   ok:true  { hex, champName }
//   ok:false { code, mistake:false }                 HEX_NOT_FOUND | HEX_NOT_NEUTRAL (plain error, no penalty/turn loss)
//   ok:false { code, mistake:true, hex, champName? } INVALID_CHAMPION | ALREADY_PLAYED_ON_HEX | CHAMPION_LOCKED | CRITERIA_MISMATCH
export function validateMove(cp, state, hexId, champInput) {
  const hex = state.board.find((h) => h.id === hexId);
  if (!hex) return { ok: false, code: 'HEX_NOT_FOUND', mistake: false };

  const solo = isSoloMode(state.mode);
  // Two-player modes need a neutral target; solo allows re-claiming with a different champion.
  if (!solo && hex.owner !== 0) return { ok: false, code: 'HEX_NOT_NEUTRAL', mistake: false };

  const champName = resolveChampionName(cp, champInput, state);
  if (!champName) return { ok: false, code: 'INVALID_CHAMPION', mistake: true, hex };

  if (solo && hex.claimedChampions && hex.claimedChampions.includes(champName)) {
    return { ok: false, code: 'ALREADY_PLAYED_ON_HEX', mistake: true, hex, champName };
  }
  if (state.championLocking && state.usedChampions.includes(champName)) {
    return { ok: false, code: 'CHAMPION_LOCKED', mistake: true, hex, champName };
  }
  if (!matchesCriteria(cp, champName, hex.criteriaObj.name)) {
    return { ok: false, code: 'CRITERIA_MISMATCH', mistake: true, hex, champName };
  }
  return { ok: true, hex, champName };
}

// Solo only: counts the mistake and applies the penalty. Returns the penalty info, or null in other modes.
export function registerMistake(state) {
  if (!isSoloMode(state.mode)) return null;
  const solo = state.soloStats;
  solo.mistakeCount = (solo.mistakeCount || 0) + 1;
  const count = solo.mistakeCount;
  const penalty = mistakePenalty(count);
  solo.totalPoints = (solo.totalPoints || 0) - penalty;
  return { mistakeCount: count, penaltyPoints: penalty, totalPoints: solo.totalPoints };
}

function markClaimed(hex, champName) {
  hex.claimedBy = champName;
  if (!hex.claimedChampions) hex.claimedChampions = [];
  if (!hex.claimedChampions.includes(champName)) hex.claimedChampions.push(champName);
}

// Applies a validated move. `stats` (optional) is the room statistics object to update.
// Returns:
//   { champName, primaryHexId, stolenHexIds, moveHexCount,
//     solo:   null | { pointsEarned, totalPoints, uniqueClaimed, totalHexes, hexClaimCounts, isOver },
//     versus: null | { p1Count, p2Count, unowned, isOver, winner } }
export function applyMove(cp, state, hex, champName, stats = null) {
  const solo = isSoloMode(state.mode);
  const player = state.currentPlayer;

  if (state.championLocking) state.usedChampions.push(champName);
  hex.owner = player;
  markClaimed(hex, champName);

  let stolenHexIds = [];
  if (state.chainingEnabled) {
    stolenHexIds = findConnectedChain(cp, state, hex, champName, player);
    stolenHexIds.forEach((id) => {
      const claimed = state.board.find((h) => h.id === id);
      if (claimed) markClaimed(claimed, champName);
    });
  } else {
    hexNeighbors(state.board, hex).forEach((n) => {
      if (matchesCriteria(cp, champName, n.criteriaObj.name) && (n.owner !== player || solo)) {
        n.owner = player;
        markClaimed(n, champName);
        stolenHexIds.push(n.id);
      }
    });
  }

  const moveHexCount = 1 + stolenHexIds.length;
  const result = { champName, primaryHexId: hex.id, stolenHexIds, moveHexCount, solo: null, versus: null };

  if (solo) {
    const pointsEarned = triangular(moveHexCount);
    state.soloStats.totalPoints += pointsEarned;
    const uniqueClaimed = state.board.filter((h) => h.owner !== 0).length;
    state.soloStats.uniqueClaimedCount = uniqueClaimed;

    if (stats && stats.playerStats[1]) {
      const p1 = stats.playerStats[1];
      if (!p1.championsPlayed.includes(champName)) p1.championsPlayed.push(champName);
      if (moveHexCount > p1.largestChain) p1.largestChain = moveHexCount;
      if (stolenHexIds.length > 0) p1.hexesRetaken += stolenHexIds.length;
      stats.moves.push({
        playerNum: 1,
        champName,
        primaryHexId: hex.id,
        stolenHexIds: [...stolenHexIds],
        totalClaimed: moveHexCount,
        pointsEarned,
      });
    }

    // hexId -> number of distinct champions that claimed it (solo visual progression)
    const hexClaimCounts = {};
    state.board.forEach((h) => {
      if (h.claimedChampions && h.claimedChampions.length > 0) hexClaimCounts[h.id] = h.claimedChampions.length;
    });

    result.solo = {
      pointsEarned,
      totalPoints: state.soloStats.totalPoints,
      uniqueClaimed,
      totalHexes: state.board.length,
      hexClaimCounts,
      // Solo ends when every hex has been captured at least once
      isOver: uniqueClaimed >= state.board.length,
    };
    return result;
  }

  const unowned = state.board.filter((h) => h.owner === 0).length;
  const p1Count = state.board.filter((h) => h.owner === 1).length;
  const p2Count = state.board.filter((h) => h.owner === 2).length;

  if (stats && stats.playerStats[player]) {
    const ps = stats.playerStats[player];
    ps.championsPlayed.push(champName);
    if (moveHexCount > ps.largestChain) ps.largestChain = moveHexCount;
    if (stolenHexIds.length > 0) ps.hexesRetaken += stolenHexIds.length;
    stats.moves.push({
      playerNum: player,
      champName,
      primaryHexId: hex.id,
      stolenHexIds: [...stolenHexIds],
      totalClaimed: moveHexCount,
    });
  }

  // 2-player games end when no neutral hex is left; majority wins
  result.versus = { p1Count, p2Count, unowned, isOver: unowned === 0, winner: determineWinner(p1Count, p2Count) };
  return result;
}
