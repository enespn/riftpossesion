// Criterion matching: does an answer (champion) satisfy a criterion (hex label)? Driven entirely by pack data.

function ruleMatches(attrs, rule) {
  const value = attrs[rule.field];
  switch (rule.op) {
    case 'includes':
      return Boolean(value) && typeof value.includes === 'function' && value.includes(rule.value);
    case 'between':
      return value >= rule.min && value <= rule.max;
    case 'gt':
      return value > rule.value;
    default:
      return false;
  }
}

export function matchesCriteria(cp, champName, crit) {
  const attrs = Object.hasOwn(cp.champions, champName) ? cp.champions[champName] : undefined;
  if (!attrs) return false;

  const group = cp.groupSets.get(crit);
  if (group && group.has(champName)) return true;

  for (const field of cp.matchFields) {
    const value = attrs[field];
    if (value === undefined || value === null) continue;
    if (Array.isArray(value) ? value.includes(crit) : value === crit) return true;
  }

  const rules = Object.hasOwn(cp.matchRules, crit) ? cp.matchRules[crit] : null;
  if (rules) {
    for (const rule of rules) {
      if (ruleMatches(attrs, rule)) return true;
    }
  }
  return false;
}
