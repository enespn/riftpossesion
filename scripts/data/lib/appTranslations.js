'use strict';
// Read-only extraction of the current `crit` translation tables from public/app.js (for the data report).
// Reads lines of the form  "Key": "Value"  inside  <locale>: { ... crit: { ... } }.

const ENTRY = /^\s*("(?:[^"\\]|\\.)*")\s*:\s*("(?:[^"\\]|\\.)*")\s*,?\s*(?:\/\/.*)?$/;

/** @returns {{ [locale]: { [key]: string } }} */
function parseCritTables(source, locales = ['en', 'tr', 'ko']) {
  const lines = source.split(/\r?\n/);
  const out = {};
  for (const loc of locales) {
    out[loc] = {};
    const start = lines.findIndex((l) => l === `  ${loc}: {`);
    if (start < 0) continue;
    const crit = lines.findIndex((l, i) => i > start && /^ {4}crit: \{\s*$/.test(l));
    if (crit < 0) continue;
    for (let i = crit + 1; i < lines.length && !/^ {4}\},?\s*$/.test(lines[i]); i++) {
      const m = ENTRY.exec(lines[i]);
      if (m) out[loc][JSON.parse(m[1])] = JSON.parse(m[2]);
    }
  }
  return out;
}

/** Current display name of a SKIN criterion: the SKIN:-prefixed key wins (True Damage exists as MECH and SKIN). */
function currentSkinName(table, crit) {
  return table[`SKIN:${crit}`] ?? table[crit] ?? '';
}

module.exports = { parseCritTables, currentSkinName };
