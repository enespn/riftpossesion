// Typed name -> canonical champion name. Single source of truth for server (and later client).
// Order: alias -> exact (case-insensitive) -> prefix (>= 3 chars) -> substring (>= 3 chars).
// With championLocking on, a not-yet-used candidate is preferred over a used one.
// Returns the canonical name or null.

export function resolveChampionName(cp, input, { usedChampions = [], championLocking = false } = {}) {
  let raw = (typeof input === 'string' ? input : '').trim();
  const lowerRaw = raw.toLowerCase();
  if (Object.hasOwn(cp.aliases, lowerRaw)) raw = cp.aliases[lowerRaw];

  const lower = raw.toLowerCase();
  const names = cp.championNames;
  let valid = names.find((_, i) => cp.lowerNames[i] === lower);

  if (!valid && raw.length >= 3) {
    const pick = (candidates) => {
      if (championLocking) {
        const unlocked = candidates.find((k) => !usedChampions.includes(k));
        return unlocked || candidates[0];
      }
      return candidates[0];
    };
    const starts = names.filter((_, i) => cp.lowerNames[i].startsWith(lower));
    if (starts.length > 0) {
      valid = pick(starts);
    } else {
      const contains = names.filter((_, i) => cp.lowerNames[i].includes(lower));
      if (contains.length > 0) valid = pick(contains);
    }
  }
  return valid || null;
}
