'use strict';
// Summarises a V8 .cpuprofile (from `node --cpu-prof`): self time per function and per source group.
//   node scripts/load/profile-top.js <file.cpuprofile> [topN]
const fs = require('node:fs');

const file = process.argv[2];
const topN = Number(process.argv[3] || 25);
const prof = JSON.parse(fs.readFileSync(file, 'utf8'));
const byId = new Map(prof.nodes.map((n) => [n.id, n]));
const self = new Map();
const dt = prof.timeDeltas;
for (let i = 0; i < prof.samples.length; i++) self.set(prof.samples[i], (self.get(prof.samples[i]) || 0) + (dt[i] || 0));
const total = [...self.values()].reduce((a, b) => a + b, 0);

function group(url) {
  if (!url) return '(native/idle)';
  const m = /node_modules[\\/](?:\.pnpm[\\/])?(@?[^\\/]+(?:[\\/][^\\/]+)?)/.exec(url);
  if (m) return 'node_modules/' + (m[1].startsWith('@') ? m[1] : m[1].split(/[\\/]/)[0]);
  if (url.startsWith('node:')) return url;
  const r = /(apps|packages)[\\/]([^\\/]+)[\\/]/.exec(url);
  return r ? `${r[1]}/${r[2]}` : url.split(/[\\/]/).slice(-2).join('/');
}

const fn = new Map();
const grp = new Map();
for (const [id, us] of self) {
  const cf = byId.get(id).callFrame;
  const key = `${cf.functionName || '(anonymous)'} ${group(cf.url)}:${cf.lineNumber + 1}`;
  fn.set(key, (fn.get(key) || 0) + us);
  const g = cf.functionName === '(idle)' ? '(idle)' : cf.functionName === '(program)' ? '(program: native)' : cf.functionName === '(garbage collector)' ? '(garbage collector)' : group(cf.url);
  grp.set(g, (grp.get(g) || 0) + us);
}
const pct = (us) => ((100 * us) / total).toFixed(1).padStart(5) + '%';
const idle = grp.get('(idle)') || 0;
console.log(`total sampled ${(total / 1e6).toFixed(1)} s, idle ${(idle / 1e6).toFixed(1)} s, busy ${((total - idle) / 1e6).toFixed(1)} s`);
console.log('\nBy source group (share of BUSY time):');
for (const [g, us] of [...grp].filter(([g]) => g !== '(idle)').sort((a, b) => b[1] - a[1]).slice(0, 15)) {
  console.log(((100 * us) / (total - idle)).toFixed(1).padStart(5) + '%  ' + g);
}
console.log(`\nTop ${topN} functions by self time (share of BUSY time):`);
for (const [k, us] of [...fn].filter(([k]) => !k.startsWith('(idle)')).sort((a, b) => b[1] - a[1]).slice(0, topN)) {
  console.log(((100 * us) / (total - idle)).toFixed(1).padStart(5) + '%  ' + k);
}
void pct;
