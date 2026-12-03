'use strict';
// Load test orchestrator (dev only). Starts the real server (STORAGE=memory, NODE_ENV=production, own port)
// in a separate process with the probe preloaded, forks generator workers and ramps through the steps.
//
//   node scripts/load/run.js --steps=50,100,200,400 --hold=60 --workers=4 --port=3100 --name=main
//   extra: --server-args="--max-old-space-size=400"  --cpu-prof  --afk=0.1  --out=<dir>
//
// Mix: 50 % of players in 2-player friend rooms, 30 % solo, 20 % idle sockets.
const { fork } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { parseArgs, stats, sleep, startServer, readProbe, killTree, machineInfo, scrubLocalPaths } = require('./lib');

const args = parseArgs();
const steps = String(args.steps || '50,100,200,400').split(',').map(Number);
const holdSec = Number(args.hold || 60);
const nWorkers = Number(args.workers || 4);
const port = Number(args.port || 3100);
const name = String(args.name || 'run');
const afkPairRatio = Number(args.afk || 0.1);
const arrivalRate = Number(args.rate || 20); // new players per second while ramping
const outDir = path.resolve(String(args.out || path.join(os.tmpdir(), 'rift-load', name)));
const summaryDir = path.join(__dirname, 'results');
const serverArgs = args['server-args'] ? String(args['server-args']).split(/\s+/).filter(Boolean) : [];
if (args['cpu-prof']) serverArgs.push('--cpu-prof', `--cpu-prof-dir=${path.join(outDir, 'prof')}`);

// --mix=50,30 means 50 % of players in friend pairs, 30 % solo, the rest idle (default 50,30,20)
const [mixPairs, mixSolo] = String(args.mix || '50,30').split(',').map((x) => Number(x) / 100);
const MIX = { pairPlayers: mixPairs, solo: mixSolo };

function targetsFor(total) {
  const pairs = Math.floor((total * MIX.pairPlayers) / 2);
  const solo = Math.round(total * MIX.solo);
  return { pairs, solo, idle: Math.max(0, total - pairs * 2 - solo) };
}

const sum = (a) => a.reduce((x, y) => x + y, 0);
const avg = (a) => (a.length ? sum(a) / a.length : null);
const r1 = (n) => (n === null || n === undefined ? null : Math.round(n * 10) / 10);

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(summaryDir, { recursive: true });
  const server = await startServer({ port, nodeArgs: serverArgs, dir: outDir });
  console.log(`server up on :${port} (pid ${server.child.pid}), out=${outDir}`);

  const workers = [];
  const state = [];
  let cur = null; // current step collector
  for (let i = 0; i < nWorkers; i++) {
    const w = fork(path.join(__dirname, 'worker.js'), [], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    const ws = { w, connected: 0, bots: 0, cpuMs: 0, lastCpuMs: 0, rssMB: 0 };
    w.send({
      cmd: 'init',
      cfg: { url: `http://127.0.0.1:${port}`, thinkMinMs: 3000, thinkMaxMs: 8000, correctRate: 0.7, afkPairRatio },
    });
    w.on('message', (msg) => {
      if (msg.type !== 'metrics') return;
      ws.connected = msg.connected;
      ws.bots = msg.bots;
      ws.cpuMs = msg.cpuMs;
      ws.rssMB = msg.rssMB;
      if (!cur) return;
      const inWin = Date.now() >= cur.winStart;
      for (const [k, v] of Object.entries(msg.c)) {
        cur.c[k] = (cur.c[k] || 0) + v;
        if (inWin) cur.w[k] = (cur.w[k] || 0) + v;
      }
      for (const [k, v] of Object.entries(msg.err)) cur.err[k] = (cur.err[k] || 0) + v;
      for (const [k, v] of Object.entries(msg.discReasons)) cur.disc[k] = (cur.disc[k] || 0) + v;
      if (inWin) {
        for (const x of msg.lat) cur.lat.push(x);
        for (const x of msg.lateness) cur.lateness.push(x);
        cur.wlag.push(msg.lagP99);
        cur.wlagMax = Math.max(cur.wlagMax, msg.lagMax);
      }
    });
    workers.push(ws);
    state.push(ws);
  }

  let cleaned = false;
  async function cleanup() {
    if (cleaned) return;
    cleaned = true;
    for (const ws of workers) {
      try {
        ws.w.send({ cmd: 'stop' });
      } catch {
        /* gone */
      }
    }
    await sleep(800);
    for (const ws of workers) killTree(ws.w.pid);
    await server.stop();
  }
  process.on('SIGINT', () => cleanup().then(() => process.exit(1)));

  const results = [];
  let prev = { pairs: 0, solo: 0, idle: 0 };
  let broke = null;
  try {
    for (const total of steps) {
      const t = targetsFor(total);
      const add = { pairs: t.pairs - prev.pairs, solo: t.solo - prev.solo, idle: t.idle - prev.idle };
      prev = t;
      const delta = add.pairs * 2 + add.solo + add.idle;
      const rampMs = Math.min(150000, Math.max(5000, (delta / arrivalRate) * 1000));
      const t0 = Date.now();
      cur = {
        winStart: t0 + rampMs + 10000,
        c: {},
        w: {},
        err: {},
        disc: {},
        lat: [],
        lateness: [],
        wlag: [],
        wlagMax: 0,
      };
      const cpu0 = sum(workers.map((x) => x.cpuMs));
      let cpuAtWin = null;
      workers.forEach((ws, i) => {
        const share = (n) => Math.floor(n / nWorkers) + (i < n % nWorkers ? 1 : 0);
        ws.w.send({ cmd: 'add', pairs: share(add.pairs), solo: share(add.solo), idle: share(add.idle), rampMs });
      });
      console.log(`step ${total}: +${delta} players (pairs ${add.pairs}, solo ${add.solo}, idle ${add.idle}), ramp ${Math.round(rampMs / 1000)}s`);
      await sleep(rampMs + 10000);
      cpuAtWin = sum(workers.map((x) => x.cpuMs));
      await sleep(holdSec * 1000 - 10000);
      const t1 = Date.now();
      const connectedEnd = sum(workers.map((x) => x.connected));
      const genCpuPct = ((sum(workers.map((x) => x.cpuMs)) - cpuAtWin) / (t1 - cur.winStart)) * 100;
      void cpu0;

      const probe = readProbe(server.probeFile).filter((p) => p.t >= cur.winStart && p.t <= t1);
      const winSec = (t1 - cur.winStart) / 1000;
      const rampProbe = readProbe(server.probeFile).filter((p) => p.t >= t0 && p.t < t0 + rampMs);
      const lat = stats(cur.lat);
      const late = stats(cur.lateness);
      const cpuVals = probe.map((p) => p.cpuPct);
      const row = {
        players: total,
        mix: t,
        connectedEnd,
        windowSec: Math.round(winSec),
        server: {
          cpuAvgPct: r1(avg(cpuVals)),
          cpuMaxPct: r1(Math.max(...cpuVals)),
          rssAvgMB: r1(avg(probe.map((p) => p.rssMB))),
          rssMaxMB: r1(Math.max(...probe.map((p) => p.rssMB))),
          heapUsedMaxMB: r1(Math.max(...probe.map((p) => p.heapUsedMB))),
          heapTotalMaxMB: r1(Math.max(...probe.map((p) => p.heapTotalMB))),
          lagP99AvgMs: r1(avg(probe.map((p) => p.lagP99Ms))),
          lagMeanAvgMs: r1(avg(probe.map((p) => p.lagMeanMs))),
          lagMaxMs: r1(Math.max(...probe.map((p) => p.lagMaxMs))),
          samples: probe.length,
          rampCpuAvgPct: r1(avg(rampProbe.map((p) => p.cpuPct))), // while new players arrive (room creation burst)
          rampCpuMaxPct: r1(Math.max(0, ...rampProbe.map((p) => p.cpuPct))),
          rampLagMaxMs: r1(Math.max(0, ...rampProbe.map((p) => p.lagMaxMs))),
        },
        rampSec: Math.round(rampMs / 1000),
        moveLatencyMs: { n: lat.n, p50: r1(lat.p50), p95: r1(lat.p95), p99: r1(lat.p99), max: r1(lat.max) },
        movesPerSec: r1((cur.w.movesSent || 0) / winSec),
        movesSent: cur.c.movesSent || 0,
        movesOk: cur.c.movesOk || 0,
        movesWrong: cur.c.movesWrong || 0,
        gamesStarted: cur.c.gamesStarted || 0,
        gamesOver: cur.c.gamesOver || 0,
        connectErrors: cur.c.connectErr || 0,
        unexpectedDisconnects: cur.c.disconnects || 0,
        disconnectReasons: cur.disc,
        serverErrors: cur.err,
        turnTimerLatenessMs: { n: late.n, p50: r1(late.p50), p95: r1(late.p95), max: r1(late.max) },
        generator: { cpuPctOfOneCore: r1(genCpuPct), workerLagP99AvgMs: r1(avg(cur.wlag)), workerLagMaxMs: r1(cur.wlagMax) },
      };
      results.push(row);
      console.log(JSON.stringify(row));

      if (connectedEnd < total * 0.9) broke = `only ${connectedEnd}/${total} sockets connected`;
      else if (row.server.cpuAvgPct > 90) broke = `server CPU ${row.server.cpuAvgPct}% of a core`;
      else if (row.moveLatencyMs.p95 > 1500) broke = `move latency p95 ${row.moveLatencyMs.p95} ms`;
      else if (row.generator.workerLagP99AvgMs > 150) broke = `generator saturated (lag ${row.generator.workerLagP99AvgMs} ms)`;
      if (broke) {
        console.log('stopping ramp: ' + broke);
        break;
      }
    }
  } finally {
    const out = {
      name,
      when: new Date().toISOString(),
      machine: machineInfo(),
      serverArgs,
      holdSec,
      workers: nWorkers,
      stoppedBecause: broke,
      steps: results,
    };
    fs.writeFileSync(path.join(summaryDir, `${name}.json`), scrubLocalPaths(JSON.stringify(out, null, 2)));
    await cleanup();
    console.log('done, summary: scripts/load/results/' + name + '.json');
  }
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
