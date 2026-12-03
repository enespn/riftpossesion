'use strict';
// npm run data:sync [-- --refresh]
// Downloads raw data (cached under .cache/data/<source>/<version>/), normalizes it into
// packages/pack-lol/generated/ (review output), writes the game data files packages/pack-lol/champions.json and
// skins.json (auto fields from sources; mechanics derived from DDragon spell text; species/gender/extra regions from
// packages/pack-lol/curation/*.json; scripts/data/overrides.json applied), regenerates the curation diff reports
// and docs/data-report.md. The pipeline itself lives in lib/pipeline.js (shared with data:check).
const fs = require('node:fs/promises');
const path = require('node:path');
const Cu = require('./lib/curation');
const { buildReport } = require('./lib/report');
const { parseCritTables } = require('./lib/appTranslations');
const { buildAll, readJson, ROOT, PACK, CURATION } = require('./lib/pipeline');

const CACHE = path.join(ROOT, '.cache', 'data');
const OUT = path.join(PACK, 'generated');
const REPORT = path.join(ROOT, 'docs', 'data-report.md');

const PUBLIC_DATA = path.join(ROOT, 'public', 'data');

// Current in-game names (read-only view of public/app.js) so the report can show what changes.
async function readCurrentCrit() {
  try {
    return parseCritTables(await fs.readFile(path.join(ROOT, 'public', 'app.js'), 'utf8'));
  } catch {
    return {};
  }
}

const refresh = process.argv.includes('--refresh');
const writeJson = async (f, v) => fs.writeFile(f, await formatJson(f, JSON.stringify(v, null, 2) + '\n'));

// Format with the repo's Prettier config so the output matches `npm run format:check`.
async function formatJson(file, text) {
  try {
    const prettier = await import('prettier');
    const cfg = (await prettier.resolveConfig(file)) || {};
    return await prettier.format(text, { ...cfg, filepath: file });
  } catch {
    return text;
  }
}

async function main() {
  const r = await buildAll({ refresh, cacheRoot: CACHE });
  const { sources, ddVersion, cdVersion, built, builtSkins, warnings, baseline, mechanics, mechNames, championOrder } =
    r;

  await fs.mkdir(CURATION, { recursive: true });
  await writeJson(path.join(CURATION, Cu.FILES.mechanics), mechanics);
  await fs.writeFile(
    path.join(CURATION, 'mechanics-diff.md'),
    Cu.mechanicsDiffMd({
      mechanics,
      baseline: baseline.champions,
      order: championOrder,
      mechNames,
      version: ddVersion,
    }),
  );
  await fs.writeFile(
    path.join(CURATION, 'species-gender-diff.md'),
    Cu.speciesGenderDiffMd({
      speciesGender: r.curation.speciesGender,
      baseline: baseline.champions,
      order: championOrder,
    }),
  );
  await fs.writeFile(
    path.join(CURATION, 'regions-diff.md'),
    Cu.regionsDiffMd({ regions: r.curation.regions, baseRegions: r.baseRegions }),
  );

  await fs.mkdir(OUT, { recursive: true });
  await writeJson(path.join(OUT, 'champions.json'), r.reviewChampions);
  await writeJson(path.join(OUT, 'skins.json'), r.skinsOut);
  await writeJson(path.join(OUT, 'skinDetails.json'), r.details);
  await writeJson(path.join(OUT, 'sources.json'), sources);
  await writeJson(path.join(OUT, 'criterionNames.json'), r.criterionNames);
  // Same content, served statically (same-origin) so the client needs no extra API.
  await fs.mkdir(PUBLIC_DATA, { recursive: true });
  await writeJson(path.join(PUBLIC_DATA, 'criterionNames.json'), r.criterionNames);
  await writeJson(path.join(PACK, 'champions.json'), built.champions);
  await writeJson(path.join(PACK, 'skins.json'), builtSkins.skins);

  const current = {
    champions: built.champions,
    skins: builtSkins.skins,
    matchRules: await readJson(path.join(PACK, 'matchRules.json')),
  };
  const md = buildReport({
    sources,
    skinIndex: r.skinIndex,
    skinlines: r.skinlines,
    lineMap: r.lineMap,
    generated: { champions: r.reviewChampions, skins: r.skinsOut, details: r.details },
    baseline,
    current,
    criteria: r.existing.criteria,
    overrides: r.overrides,
    universe: r.universe,
    conflicts: built.conflicts,
    warnings,
    criterionNames: r.criterionNames,
    criterionNameOrigin: r.criterionNameOrigin,
    currentCrit: await readCurrentCrit(),
  });
  await fs.mkdir(path.dirname(REPORT), { recursive: true });
  await fs.writeFile(REPORT, md);
  console.log(
    `data:sync done. DDragon ${ddVersion}, CDragon ${cdVersion}. ${Object.keys(built.champions).length} champions, ${Object.keys(builtSkins.skins).length} skin groups.`,
  );
  console.log(
    `Wrote packages/pack-lol/champions.json, skins.json, ${path.relative(ROOT, OUT)}/ and ${path.relative(ROOT, REPORT)}`,
  );
  for (const w of warnings) console.warn(`WARNING: ${w}`);
}
main().catch((err) => {
  console.error('data:sync failed:', err.message);
  process.exitCode = 1;
});
