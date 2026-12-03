// Seeded RNG (FNV-1a hash -> mulberry32) and weighted sampling. Pure functions.

export function createSeededRng(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 16777619);
  }
  let a = h >>> 0;
  return function mulberry32() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Picks `count` unique items from pool, weighted by item.weight. Consumes exactly one rng() call per pick.
export function pickWeightedUnique(pool, count, customRng = Math.random) {
  const selected = [];
  const available = [...pool];

  for (let k = 0; k < count && available.length > 0; k++) {
    const totalWeight = available.reduce((sum, item) => sum + item.weight, 0);
    let rand = customRng() * totalWeight;

    for (let i = 0; i < available.length; i++) {
      rand -= available[i].weight;
      if (rand <= 0) {
        selected.push(available[i]);
        available.splice(i, 1);
        break;
      }
    }
  }

  return selected;
}
