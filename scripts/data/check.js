'use strict';
// npm run data:check
// Fetches the current upstream data (always fresh, temp cache), regenerates the pack in memory and compares it with
// the committed packages/pack-lol/{champions,skins}.json and generated/sources.json. Writes nothing to the repo.
// Exit 0 = up to date, 1 = differences (summary on stdout), 2 = the check itself failed.
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { buildAll, readJson, PACK, ROOT } = require('./lib/pipeline');
const { compareData, summarize } = require('./lib/freshness');

async function main() {
  const cacheRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'rift-data-check-'));
  try {
    const fresh = await buildAll({ refresh: true, cacheRoot });
    const committed = {
      champions: await readJson(path.join(PACK, 'champions.json')),
      skins: await readJson(path.join(PACK, 'skins.json')),
      sources: await readJson(path.join(PACK, 'generated', 'sources.json')),
      criterionNames: await readJson(path.join(PACK, 'generated', 'criterionNames.json')),
    };
    const diff = compareData({
      committed,
      fresh: {
        champions: fresh.built.champions,
        skins: fresh.builtSkins.skins,
        sources: fresh.sources,
        criterionNames: fresh.criterionNames,
      },
    });
    // the served copy must equal the generated file
    const served = await readJson(path.join(ROOT, 'public', 'data', 'criterionNames.json')).catch(() => null);
    if (JSON.stringify(served) !== JSON.stringify(committed.criterionNames)) {
      console.log(
        'public/data/criterionNames.json differs from generated/criterionNames.json. Run `npm run data:sync`.',
      );
      diff.changed = true;
    }
    if (!diff.changed) {
      console.log(`data:check OK. Up to date (DDragon ${fresh.ddVersion}, CDragon ${fresh.cdVersion}).`);
      return 0;
    }
    console.log(summarize(diff, { warnings: fresh.warnings }));
    return 1;
  } finally {
    await fs.rm(cacheRoot, { recursive: true, force: true });
  }
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (err) => {
    console.error('data:check failed:', err.message);
    process.exitCode = 2;
  },
);
