'use strict';
// Room-cap measurement (dev only). Starts the real server (STORAGE=memory, NODE_ENV=production, own port),
// fills it to MAX_ROOMS with one solo room per socket, then records RSS / heap / event-loop lag, tries room
// cap+1 (expects errorMsg SERVER_BUSY), frees some rooms and checks that capacity comes back.
//
//   node scripts/load/fill-rooms.js --cap=2500 --port=3103 --name=rooms2500 --rate=15 --hold=30
//   extra: --server-args="--max-old-space-size=400"
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { io } = require('socket.io-client');
const { parseArgs, sleep, startServer, readProbe, machineInfo, scrubLocalPaths } = require('./lib');

const args = parseArgs();
const cap = Number(args.cap || 2500);
const port = Number(args.port || 3103);
const name = String(args.name || `rooms${cap}`);
const rate = Number(args.rate || 15); // new rooms per second (each one costs a ~40 ms board)
const holdSec = Number(args.hold || 30);
const serverArgs = args['server-args'] ? String(args['server-args']).split(/\s+/).filter(Boolean) : [];
const outDir = path.join(os.tmpdir(), 'rift-load', name);
const summaryDir = path.join(__dirname, 'results');
const settings = { chainingEnabled: true, championLocking: true, roundDuration: 30 };
const r1 = (n) => Math.round(n * 10) / 10;

function open(url, event, payload) {
  return new Promise((resolve) => {
    const s = io(url, { transports: ['websocket'], forceNew: true, reconnection: false });
    const fail = (why) => resolve({ s, result: why });
    s.on('connect_error', (e) => fail('connect_error:' + e.message));
    s.on('errorMsg', (_m, code) => resolve({ s, result: code || 'ERROR' }));
    s.on('initSession', () => resolve({ s, result: 'OK' }));
    s.on('connect', () => s.emit(event, payload));
    setTimeout(() => fail('timeout'), 20000);
  });
}

async function main() {
  if (!Number.isInteger(cap) || cap < 1) throw new Error('--cap must be a positive integer');
  fs.mkdirSync(summaryDir, { recursive: true });
  const server = await startServer({
    port,
    nodeArgs: serverArgs,
    dir: outDir,
    probeIntervalMs: 2000,
    extraEnv: { MAX_ROOMS: String(cap) },
  });
  const url = `http://127.0.0.1:${port}`;
  const socks = [];
  const out = { name, when: new Date().toISOString(), machine: machineInfo(), serverArgs, cap, rate, holdSec };
  try {
    const base = readProbe(server.probeFile);
    const baseline = base.length ? base[base.length - 1] : null;
    const t0 = Date.now();
    const outcomes = {};
    const gap = 1000 / rate;
    const pending = [];
    for (let i = 0; i < cap; i++) {
      pending.push(
        open(url, 'joinRoom', { mode: 'solo', settings }).then((r) => {
          outcomes[r.result] = (outcomes[r.result] || 0) + 1;
          socks.push(r.s);
        }),
      );
      await sleep(gap);
    }
    await Promise.all(pending);
    const t1 = Date.now();
    out.fill = { sec: Math.round((t1 - t0) / 1000), outcomes };

    const hold0 = Date.now();
    await sleep(holdSec * 1000);
    const hold1 = Date.now();
    const probe = readProbe(server.probeFile);
    const during = probe.filter((p) => p.t >= t0 && p.t <= t1);
    const held = probe.filter((p) => p.t >= hold0 && p.t <= hold1);
    const max = (a, k) => r1(Math.max(...a.map((p) => p[k])));
    const avg = (a, k) => r1(a.reduce((x, p) => x + p[k], 0) / Math.max(1, a.length));
    out.baseline = baseline && { rssMB: baseline.rssMB, heapUsedMB: baseline.heapUsedMB };
    out.duringFill = { samples: during.length, rssMaxMB: max(during, 'rssMB'), heapUsedMaxMB: max(during, 'heapUsedMB'), lagP99MaxMs: max(during, 'lagP99Ms') };
    out.atCap = {
      samples: held.length,
      rssAvgMB: avg(held, 'rssMB'),
      rssMaxMB: max(held, 'rssMB'),
      heapUsedMaxMB: max(held, 'heapUsedMB'),
      heapTotalMaxMB: max(held, 'heapTotalMB'),
      lagP99AvgMs: avg(held, 'lagP99Ms'),
      lagP99MaxMs: max(held, 'lagP99Ms'),
      lagMaxMs: max(held, 'lagMaxMs'),
      cpuAvgPct: avg(held, 'cpuPct'),
    };
    out.droppedSockets = socks.filter((s) => !s.connected).length;

    // Room cap+1: solo and friend must both answer SERVER_BUSY, and the server must stay healthy.
    const over1 = await open(url, 'joinRoom', { mode: 'solo', settings });
    const over2 = await open(url, 'createRoom', { settings });
    over1.s.close();
    over2.s.close();
    const health = await fetch(`${url}/healthz`).then((r) => r.status);
    out.overCap = { solo: over1.result, friend: over2.result, healthzStatus: health };

    // Free 100 rooms (client disconnect), then 100 new rooms must fit again and the 101st must not.
    const freed = socks.splice(0, 100);
    freed.forEach((s) => s.close());
    await sleep(1500);
    const again = [];
    for (let i = 0; i < 100; i++) again.push(await open(url, 'joinRoom', { mode: 'solo', settings }));
    const ok = again.filter((r) => r.result === 'OK').length;
    const extra = await open(url, 'joinRoom', { mode: 'solo', settings });
    again.forEach((r) => socks.push(r.s));
    extra.s.close();
    out.afterFree = { freed: 100, newRoomsAccepted: ok, nextRoom: extra.result };
    out.verdict = {
      reachedCap: outcomes.OK === cap,
      busyAtCapPlus1: over1.result === 'SERVER_BUSY' && over2.result === 'SERVER_BUSY',
      capacityFreed: ok === 100 && extra.result === 'SERVER_BUSY',
      rssUnder450: out.atCap.rssMaxMB < 450,
    };
  } finally {
    socks.forEach((s) => s.close());
    await server.stop();
    fs.writeFileSync(path.join(summaryDir, `${name}.json`), scrubLocalPaths(JSON.stringify(out, null, 2)));
  }
  console.log(scrubLocalPaths(JSON.stringify(out, null, 2)));
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
