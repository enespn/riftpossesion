'use strict';
// Per-socket token buckets. take(category) -> 'ok' | 'drop' | 'kick'.
// Dropped events accumulate strikes; too many strikes within the window cut the connection.

function createSocketLimiter(cfg, now = Date.now) {
  const buckets = new Map(); // category -> { tokens, last }
  let strikes = 0;
  let strikeWindowStart = now();

  function take(category) {
    const rule = cfg[category] || cfg.misc;
    const t = now();
    let b = buckets.get(category);
    if (!b) {
      b = { tokens: rule.capacity, last: t };
      buckets.set(category, b);
    }
    b.tokens = Math.min(rule.capacity, b.tokens + ((t - b.last) / 1000) * rule.refillPerSec);
    b.last = t;

    if (b.tokens >= 1) {
      b.tokens -= 1;
      return 'ok';
    }

    if (t - strikeWindowStart > cfg.strikeWindowMs) {
      strikeWindowStart = t;
      strikes = 0;
    }
    strikes++;
    return strikes >= cfg.maxStrikes ? 'kick' : 'drop';
  }

  return { take };
}

module.exports = { createSocketLimiter };
