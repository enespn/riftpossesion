'use strict';
// Golden snapshot tool: records current game-engine behaviour and detects regressions.
//   node scripts/golden.js --write   regenerate test/golden/*.json
//   node scripts/golden.js --check   regenerate in memory and compare with files on disk
const fs = require('fs');
const path = require('path');
const game = require('../apps/server/src/engine');

const GOLDEN_DIR = path.join(__dirname, '..', 'test', 'golden');
const BOARD_DATES = ['2026-01-01', '2026-10-29', '2026-12-02', '2027-02-28', '2027-06-15', '2028-02-29'];
const OPTIMAL_DATE = '2026-12-02';

function buildSnapshots() {
  const boards = {};
  for (const date of BOARD_DATES) boards[date] = game.generateBoard(date);

  const criteriaNames = game.CRITERIA_METADATA.map((c) => c.name);
  const matches = {};
  for (const champ of Object.keys(game.CHAMPIONS)) {
    const hits = criteriaNames.filter((crit) => game.matchesCriteria(champ, crit));
    if (hits.length) matches[champ] = hits;
  }

  const optimalBoard = game.generateBoard(OPTIMAL_DATE);
  const optimal = {
    chainingOn: game.calculateOptimalChampions(optimalBoard, true),
    chainingOff: game.calculateOptimalChampions(optimalBoard, false)
  };

  return { 'boards.json': boards, 'matches.json': matches, 'optimal.json': optimal };
}

function serialize(obj) {
  return JSON.stringify(obj, null, 2) + '\n';
}

function diffKeys(expected, actual) {
  const keys = new Set([...Object.keys(expected), ...Object.keys(actual)]);
  return [...keys].filter((k) => JSON.stringify(expected[k]) !== JSON.stringify(actual[k]));
}

function run() {
  const mode = process.argv[2];
  const snapshots = buildSnapshots();

  if (mode === '--write') {
    fs.mkdirSync(GOLDEN_DIR, { recursive: true });
    for (const [file, data] of Object.entries(snapshots)) {
      fs.writeFileSync(path.join(GOLDEN_DIR, file), serialize(data), 'utf8');
      console.log(`wrote test/golden/${file}`);
    }
    return 0;
  }

  if (mode === '--check') {
    let failed = false;
    for (const [file, data] of Object.entries(snapshots)) {
      const full = path.join(GOLDEN_DIR, file);
      if (!fs.existsSync(full)) {
        console.error(`MISSING test/golden/${file} (run --write)`);
        failed = true;
        continue;
      }
      const expected = JSON.parse(fs.readFileSync(full, 'utf8'));
      const actual = JSON.parse(JSON.stringify(data));
      const diff = diffKeys(expected, actual);
      if (diff.length) {
        failed = true;
        console.error(`DIFF test/golden/${file}: ${diff.length} differing key(s): ${diff.slice(0, 20).join(', ')}`);
      } else {
        console.log(`ok   test/golden/${file}`);
      }
    }
    return failed ? 1 : 0;
  }

  console.error('Usage: node scripts/golden.js --write | --check');
  return 2;
}

process.exit(run());
