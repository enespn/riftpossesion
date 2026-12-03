// Board geometry and generation. Axial hex coordinates, 37 hexes in rows of 4-5-6-7-6-5-4.
// NOTE: RNG call order/count and the `.sort(() => 0.5 - rng())` shuffle are part of the daily-board
// contract. Changing them changes every seeded board (see test/golden/boards.json).
import { createSeededRng, pickWeightedUnique } from './rng.js';

export const BOARD_SIZE = 37;

export const AXIAL_DIRECTIONS = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
];

const ROW_SPECS = [
  { r: -3, count: 4, qMin: 0 },
  { r: -2, count: 5, qMin: -1 },
  { r: -1, count: 6, qMin: -2 },
  { r: 0, count: 7, qMin: -3 },
  { r: 1, count: 6, qMin: -3 },
  { r: 2, count: 5, qMin: -3 },
  { r: 3, count: 4, qMin: -3 },
];

// Board hexes adjacent to `hex`, in board order.
export function hexNeighbors(board, hex) {
  return board.filter((b) => AXIAL_DIRECTIONS.some((d) => hex.q + d.q === b.q && hex.r + d.r === b.r));
}

export function selectBalancedCriteria(cp, customRng = Math.random) {
  const chosenCriteria = [];
  for (const [category, quota] of Object.entries(cp.quotas)) {
    const categoryPool = cp.criteria.filter((c) => c.cat === category);
    chosenCriteria.push(...pickWeightedUnique(categoryPool, quota, customRng));
  }
  return chosenCriteria.sort(() => 0.5 - customRng());
}

// seed (string) -> deterministic board; otherwise uses `rng` (default Math.random, read at call time).
export function generateBoard(cp, seed = null, rng = null) {
  const customRng = seed ? createSeededRng(seed) : rng || Math.random;

  const coords = [];
  ROW_SPECS.forEach((row) => {
    for (let i = 0; i < row.count; i++) {
      coords.push({ q: row.qMin + i, r: row.r });
    }
  });

  // Precompute neighbor indices for each coordinate to evaluate physical topology
  coords.forEach((c) => {
    c.neighborIndices = [];
    AXIAL_DIRECTIONS.forEach((d) => {
      const nIdx = coords.findIndex((o) => o.q === c.q + d.q && o.r === c.r + d.r);
      if (nIdx !== -1) c.neighborIndices.push(nIdx);
    });
  });

  const selectedCriteria = selectBalancedCriteria(cp, customRng);

  // Multi-objective strategic cost evaluator:
  // 1. Clashes: no adjacent tiles share the same category
  // 2. Degree balance across interior and perimeter tiles
  // 3. Row diversity across all 7 rows
  // 4. Blue/Red (left/right) and North/South parity
  function evalStrategicLayout(assignment) {
    let penalty = 0;

    for (let i = 0; i < coords.length; i++) {
      const cat = assignment[i].cat;
      for (const nIdx of coords[i].neighborIndices) {
        if (nIdx > i && assignment[nIdx].cat === cat) {
          penalty += 800;
        }
      }
    }

    const degByCat = {};
    for (let i = 0; i < coords.length; i++) {
      const cat = assignment[i].cat;
      if (!degByCat[cat]) degByCat[cat] = [];
      degByCat[cat].push(coords[i].neighborIndices.length);
    }
    const targetAvgDegree = 4.97; // 37 tiles average connectivity
    Object.values(degByCat).forEach((degs) => {
      const avg = degs.reduce((a, b) => a + b, 0) / degs.length;
      penalty += Math.abs(avg - targetAvgDegree) * 30;
    });

    ROW_SPECS.forEach((row) => {
      const rowCats = {};
      for (let i = 0; i < coords.length; i++) {
        if (coords[i].r === row.r) {
          const cat = assignment[i].cat;
          rowCats[cat] = (rowCats[cat] || 0) + 1;
        }
      }
      Object.values(rowCats).forEach((cnt) => {
        if (cnt > 1) penalty += (cnt - 1) * 50;
      });
    });

    const blueSideCats = {};
    const redSideCats = {};
    for (let i = 0; i < coords.length; i++) {
      const x = coords[i].q + coords[i].r / 2;
      if (x < -0.1) blueSideCats[assignment[i].cat] = (blueSideCats[assignment[i].cat] || 0) + 1;
      else if (x > 0.1) redSideCats[assignment[i].cat] = (redSideCats[assignment[i].cat] || 0) + 1;
    }

    const northSideCats = {};
    const southSideCats = {};
    for (let i = 0; i < coords.length; i++) {
      if (coords[i].r < 0) northSideCats[assignment[i].cat] = (northSideCats[assignment[i].cat] || 0) + 1;
      else if (coords[i].r > 0) southSideCats[assignment[i].cat] = (southSideCats[assignment[i].cat] || 0) + 1;
    }

    for (const cat of cp.categories) {
      const bCount = blueSideCats[cat] || 0;
      const rCount = redSideCats[cat] || 0;
      penalty += Math.abs(bCount - rCount) * 20;

      const nCount = northSideCats[cat] || 0;
      const sCount = southSideCats[cat] || 0;
      penalty += Math.abs(nCount - sCount) * 15;
    }

    return penalty;
  }

  // Simulated annealing optimization to find an optimal strategic layout
  const bestAssignment = [...selectedCriteria];
  let bestScore = evalStrategicLayout(bestAssignment);

  for (let step = 0; step < 2500 && bestScore > 10; step++) {
    const i = Math.floor(customRng() * bestAssignment.length);
    const j = Math.floor(customRng() * bestAssignment.length);
    if (bestAssignment[i].cat === bestAssignment[j].cat) continue;

    const tmp = bestAssignment[i];
    bestAssignment[i] = bestAssignment[j];
    bestAssignment[j] = tmp;

    const newScore = evalStrategicLayout(bestAssignment);
    if (newScore <= bestScore) {
      bestScore = newScore;
    } else {
      bestAssignment[j] = bestAssignment[i];
      bestAssignment[i] = tmp;
    }
  }

  return coords.map((c, i) => ({
    id: `hex_${c.q}_${c.r}`,
    q: c.q,
    r: c.r,
    owner: 0,
    criteriaObj: bestAssignment[i],
  }));
}
