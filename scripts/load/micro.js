'use strict';
// In-process micro benchmark of the hot game functions and payload sizes (dev only, no server, no sockets).
//   node scripts/load/micro.js
const fs = require('node:fs');
const path = require('node:path');
const engine = require('../../apps/server/src/engine');
const { createRoomState } = require('../../apps/server/src/rooms/RoomManager');
const { createPayloads } = require('../../apps/server/src/socket/payloads');
const { stats, scrubLocalPaths } = require('./lib');

const bench = (fn, n) => {
  for (let i = 0; i < Math.min(20, n); i++) fn(); // warm-up
  const t = [];
  for (let i = 0; i < n; i++) {
    const s = process.hrtime.bigint();
    fn();
    t.push(Number(process.hrtime.bigint() - s) / 1e6);
  }
  const st = stats(t);
  return { n, meanMs: +st.mean.toFixed(3), p95Ms: +st.p95.toFixed(3), maxMs: +st.max.toFixed(3) };
};
const kb = (o) => +(Buffer.byteLength(JSON.stringify(o)) / 1024).toFixed(2);

const out = {};
out.generateBoard = bench(() => engine.generateBoard(null), 300);
out.generateBoardSeeded = bench(() => engine.generateBoard('2026-01-01'), 100);

const room = createRoomState({
  code: 'ABC234',
  mode: 'friend',
  settings: { chainingEnabled: true },
  generateBoard: engine.generateBoard,
  getDailyDateKey: engine.getDailyDateKey,
});
out.calculateOptimalChampions_chainOn = bench(() => engine.calculateOptimalChampions(room.board, true), 100);
out.calculateOptimalChampions_chainOff = bench(() => engine.calculateOptimalChampions(room.board, false), 100);

// one full simulated move (validate + apply) on a fresh board
function moveCost() {
  const r = createRoomState({
    code: 'ABC234',
    mode: 'friend',
    settings: { chainingEnabled: true },
    generateBoard: engine.generateBoard,
    getDailyDateKey: engine.getDailyDateKey,
  });
  const hex = r.board[10];
  const champ = engine.championPool.find((n) => engine.matchesCriteria(n, hex.criteriaObj.name));
  const t = process.hrtime.bigint();
  const v = engine.game.validateMove(r, hex.id, champ);
  if (v.ok) engine.game.applyMove(r, v.hex, v.champName, r.stats);
  return Number(process.hrtime.bigint() - t) / 1e6;
}
const mv = [];
for (let i = 0; i < 300; i++) mv.push(moveCost());
const mst = stats(mv);
out.validatePlusApplyMove = { n: mv.length, meanMs: +mst.mean.toFixed(3), p95Ms: +mst.p95.toFixed(3), maxMs: +mst.max.toFixed(3) };

const payloads = createPayloads(engine);
room.gameStarted = true;
const optimal = engine.calculateOptimalChampions(room.board, true);
const gameOver = { winner: 1, p1Score: 20, p2Score: 17, mode: 'friend', stats: room.stats, optimalChampions: optimal };
out.payloadKB = {
  initSession_friend: kb(payloads.initFriend(room, 1, false)),
  initSession_solo: kb(payloads.initSolo(room)),
  championPoolOnly: kb(engine.championPool),
  boardOnly: kb(room.board),
  gameStart: kb(payloads.gameStart(room)),
  turnTimer: kb({ currentPlayer: 1, turnEndsAt: Date.now(), turnStartedAt: Date.now(), totalDuration: 30000, paused: false, remainingMs: null, serverNow: Date.now() }),
  moveSuccess_versus: kb({ primaryHexId: 'hex_0_0', stolenHexIds: ['hex_1_0'], playerNum: 1, champName: 'Ahri', p1Score: 3, p2Score: 2, unowned: 32, mode: 'friend', chained: true }),
  resumeSession: kb(payloads.resumeSession(room, { playerNum: 1 }, false)),
  gameOver_withOptimal: kb(gameOver),
};
out.optimalChampionsSample = { entries: Array.isArray(optimal) ? optimal.length : Object.keys(optimal).length };
out.jsonStringify_initSession_ms = bench(() => JSON.stringify(payloads.initFriend(room, 1, false)), 500).meanMs;
out.memoryAfterBenchMB = +(process.memoryUsage().rss / 1048576).toFixed(1);

fs.mkdirSync(path.join(__dirname, 'results'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'results', 'micro.json'), scrubLocalPaths(JSON.stringify(out, null, 2)));
console.log(JSON.stringify(out, null, 2));
