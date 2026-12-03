// "Best champions" list for a finished board: per champion, the largest single-move claim.
import { hexNeighbors } from './board.js';
import { matchesCriteria } from './criteria.js';

export function calculateOptimalChampions(cp, board, chainingEnabled) {
  const results = [];

  const neighborMap = new Map();
  board.forEach((h) => neighborMap.set(h.id, hexNeighbors(board, h)));

  for (const champName of cp.championNames) {
    const matchingHexes = board.filter((h) => matchesCriteria(cp, champName, h.criteriaObj.name));
    const matchingSet = new Set(matchingHexes.map((h) => h.id));
    const matchCount = matchingHexes.length;

    if (matchCount === 0) continue;

    let maxSingleMoveClaim = 0;
    let bestHexForMove = null;

    if (chainingEnabled) {
      // Connected components among matching hexes
      const visited = new Set();
      for (const h of matchingHexes) {
        if (visited.has(h.id)) continue;
        let componentSize = 0;
        const q = [h];
        visited.add(h.id);
        while (q.length > 0) {
          const curr = q.shift();
          componentSize++;
          const nbrs = neighborMap.get(curr.id) || [];
          for (const n of nbrs) {
            if (matchingSet.has(n.id) && !visited.has(n.id)) {
              visited.add(n.id);
              q.push(n);
            }
          }
        }
        if (componentSize > maxSingleMoveClaim) {
          maxSingleMoveClaim = componentSize;
          bestHexForMove = h.criteriaObj.name;
        }
      }
    } else {
      // Chaining off: 1 target hex + its immediate adjacent matching neighbors
      for (const h of matchingHexes) {
        const nbrs = neighborMap.get(h.id) || [];
        const adjMatches = nbrs.filter((n) => matchingSet.has(n.id)).length;
        const moveClaim = 1 + adjMatches;
        if (moveClaim > maxSingleMoveClaim) {
          maxSingleMoveClaim = moveClaim;
          bestHexForMove = h.criteriaObj.name;
        }
      }
    }

    results.push({
      name: champName,
      maxSingleMoveClaim,
      totalBoardMatches: matchCount,
      bestHexCriteria: bestHexForMove,
      matchingHexCriteria: matchingHexes.map((h) => h.criteriaObj.name),
    });
  }

  // Highest single-move claim first, tiebreak by total matches on board, then alphabetically
  results.sort((a, b) => {
    if (b.maxSingleMoveClaim !== a.maxSingleMoveClaim) {
      return b.maxSingleMoveClaim - a.maxSingleMoveClaim;
    }
    if (b.totalBoardMatches !== a.totalBoardMatches) {
      return b.totalBoardMatches - a.totalBoardMatches;
    }
    return a.name.localeCompare(b.name);
  });

  return results;
}
