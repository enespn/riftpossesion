'use strict';
// Static-file load test (dev only): bytes a first visit downloads and server CPU per 100 page loads.
// Starts its own server (STORAGE=memory, NODE_ENV=production) with a 1 s probe.
//   node scripts/load/static.js --port=3102 --loads=300
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { io } = require('socket.io-client');
const { ROOT, parseArgs, sleep, startServer, readProbe, machineInfo, scrubLocalPaths } = require('./lib');

const args = parseArgs();
const port = Number(args.port || 3102);
const loads = Number(args.loads || 300);
const PUB = path.join(ROOT, 'public');
const dir = path.join(os.tmpdir(), 'rift-load', 'static');

const list = (sub, ext) => fs.readdirSync(path.join(PUB, sub)).filter((f) => f.endsWith(ext)).map((f) => `/${sub}/${f}`);
const rnd = (arr, n) => [...arr].sort(() => Math.random() - 0.5).slice(0, n);

// What the browser fetches on the first visit (index.html references): no game yet.
const LOBBY = [
  '/',
  '/style.css',
  '/app.js',
  '/socket.io/socket.io.js',
  '/manifest.json',
  '/assets/icons/icon-rp.png',
  '/assets/icons/icon-192.png',
  '/assets/icons/apple-touch-icon.png',
];
const champs = list('assets/champions', '.png');
const boardAssets = [
  ...list('assets/icons', '.png'),
  ...list('assets/icons', '.svg'),
  ...list('assets/regions', '.png'),
  ...list('assets/skins', '.svg'),
];
const scenarios = {
  'lobby (html+css+js+socket.io+3 icons)': () => LOBBY,
  'lobby + 1 game (37 board icons + 25 champion portraits)': () => [...LOBBY, ...rnd(boardAssets, 37), ...rnd(champs, 25)],
};

const agent = new http.Agent({ keepAlive: true, maxSockets: 6 });
function get(p) {
  return new Promise((resolve, reject) => {
    const req = http.get(
      { host: '127.0.0.1', port, path: p, agent, headers: { 'Accept-Encoding': 'gzip, br' } },
      (res) => {
        let bytes = 0;
        res.on('data', (c) => (bytes += c.length));
        res.on('end', () => resolve({ bytes, status: res.statusCode, enc: res.headers['content-encoding'] || 'none', cache: res.headers['cache-control'] || null }));
      },
    );
    req.on('error', reject);
  });
}

async function pageLoad(files) {
  // browser: html first, then the rest with 6 parallel connections
  const first = await get(files[0]);
  const rest = files.slice(1);
  let bytes = first.bytes;
  let i = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (i < rest.length) {
        const r = await get(rest[i++]);
        bytes += r.bytes;
      }
    }),
  );
  return bytes;
}

function cpuBetween(file, tStart, tEnd) {
  const s = readProbe(file);
  const a = s.find((x) => x.t >= tStart);
  const b = s.find((x) => x.t >= tEnd);
  return a && b && b.t > a.t ? { cpuMs: b.cpuTotalMs - a.cpuTotalMs, wallMs: b.t - a.t } : null;
}

async function main() {
  const server = await startServer({ port, dir, probeIntervalMs: 1000 });
  const out = { machine: machineInfo(), loads, scenarios: {}, compression: {}, headers: {} };
  try {
    await sleep(3000);
    // idle baseline
    const i0 = Date.now();
    await sleep(10000);
    const idle = cpuBetween(server.probeFile, i0, Date.now() - 1000);
    const idleRate = idle ? idle.cpuMs / idle.wallMs : 0;

    for (const [label, build] of Object.entries(scenarios)) {
      const files = build();
      const bytes = [];
      const t0 = Date.now();
      await sleep(1200);
      const start = Date.now();
      for (let n = 0; n < loads; n += 4) {
        const batch = await Promise.all(Array.from({ length: Math.min(4, loads - n) }, () => pageLoad(build())));
        bytes.push(...batch);
      }
      const end = Date.now();
      await sleep(1500);
      const c = cpuBetween(server.probeFile, start, end);
      const cpuMs = c ? c.cpuMs - idleRate * c.wallMs : null;
      out.scenarios[label] = {
        filesPerLoad: files.length,
        bytesPerLoad: Math.round(bytes.reduce((a, b) => a + b, 0) / bytes.length),
        loads,
        wallSec: +((end - start) / 1000).toFixed(1),
        serverCpuMsPer100Loads: cpuMs === null ? null : +((cpuMs / loads) * 100).toFixed(1),
      };
      void t0;
      console.log(label, JSON.stringify(out.scenarios[label]));
    }

    // response headers + what compression would save on the text assets
    for (const p of ['/', '/app.js', '/style.css', '/socket.io/socket.io.js', '/assets/champions/' + path.basename(champs[0])]) {
      const r = await get(p);
      out.headers[p] = { encoding: r.enc, cacheControl: r.cache, bytes: r.bytes };
    }
    for (const p of ['index.html', 'app.js', 'style.css']) {
      const buf = fs.readFileSync(path.join(PUB, p));
      out.compression[p] = {
        raw: buf.length,
        gzip: zlib.gzipSync(buf, { level: 6 }).length,
        brotli: zlib.brotliCompressSync(buf).length,
      };
    }
    const sio = fs.readFileSync(path.join(ROOT, 'node_modules', 'socket.io', 'client-dist', 'socket.io.js'));
    out.compression['socket.io.js'] = { raw: sio.length, gzip: zlib.gzipSync(sio).length, brotli: zlib.brotliCompressSync(sio).length };
    const sum = (arr) => arr.reduce((a, f) => a + fs.statSync(path.join(PUB, f)).size, 0);
    out.assetTotals = {
      championPngCount: champs.length,
      championPngBytes: sum(champs),
      boardAssetCount: boardAssets.length,
      boardAssetBytes: sum(boardAssets),
    };

    // CPU cost of the socket.io handshake itself (anonymous, connect + disconnect), 100 sockets
    const s0 = Date.now();
    await sleep(1200);
    const hs0 = Date.now();
    const socks = [];
    for (let i = 0; i < 100; i++) {
      socks.push(new Promise((res) => {
        const s = io(`http://127.0.0.1:${port}`, { reconnection: false, forceNew: true });
        s.on('connect', () => setTimeout(() => { s.disconnect(); res(); }, 500));
        s.on('connect_error', res);
      }));
      await sleep(20);
    }
    await Promise.all(socks);
    const hs1 = Date.now();
    await sleep(1500);
    const hc = cpuBetween(server.probeFile, hs0, hs1);
    out.socketHandshake = { sockets: 100, serverCpuMsPer100: hc ? +(hc.cpuMs - idleRate * hc.wallMs).toFixed(1) : null };
    void s0;
    out.idleCpuMsPerSec = +(idleRate * 1000).toFixed(2);
  } finally {
    agent.destroy();
    await server.stop();
  }
  fs.mkdirSync(path.join(__dirname, 'results'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, 'results', 'static.json'), scrubLocalPaths(JSON.stringify(out, null, 2)));
  console.log(JSON.stringify(out, null, 2));
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
