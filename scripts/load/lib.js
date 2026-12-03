'use strict';
// Shared helpers for the load-test scripts (dev only, never loaded by the game server).
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const PROBE = path.join(__dirname, 'probe.js');

function parseArgs(argv = process.argv.slice(2)) {
  const out = {};
  for (const a of argv) {
    const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
    if (m) out[m[1]] = m[2] === undefined ? true : m[2];
  }
  return out;
}

function percentile(sorted, p) {
  if (!sorted.length) return null;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[i];
}

function stats(values) {
  const s = [...values].sort((a, b) => a - b);
  if (!s.length) return { n: 0 };
  const sum = s.reduce((a, b) => a + b, 0);
  return {
    n: s.length,
    mean: sum / s.length,
    p50: percentile(s, 50),
    p95: percentile(s, 95),
    p99: percentile(s, 99),
    max: s[s.length - 1],
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function httpGet(port, p) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port, path: p }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode));
    });
    req.on('error', reject);
    req.setTimeout(3000, () => req.destroy(new Error('timeout')));
  });
}

function killTree(pid) {
  try {
    if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
    else process.kill(pid, 'SIGKILL');
  } catch {
    /* already gone */
  }
}

// Starts the real server (apps/server/src/index.js) with the probe preloaded.
// Always STORAGE=memory, NODE_ENV=production, no DATABASE_URL. Never port 3000.
async function startServer({ port, nodeArgs = [], dir, probeIntervalMs = 5000, extraEnv = {} }) {
  if (Number(port) === 3000) throw new Error('refusing to use port 3000 (reserved for the developer test server)');
  fs.mkdirSync(dir, { recursive: true });
  const probeFile = path.join(dir, 'probe.jsonl');
  const stopFile = path.join(dir, 'stop.flag');
  const logFile = path.join(dir, 'server.log');
  for (const f of [probeFile, stopFile]) fs.rmSync(f, { force: true });
  const logFd = fs.openSync(logFile, 'w');
  const env = {
    ...process.env,
    NODE_ENV: 'production',
    STORAGE: 'memory',
    DATABASE_URL: '',
    PORT: String(port),
    SESSION_SECRET: 'load-test-throwaway-secret-not-real',
    MAX_SOCKETS_PER_IP: '1000000', // every simulated player comes from 127.0.0.1
    LOAD_PROBE_FILE: probeFile,
    LOAD_PROBE_STOP_FILE: stopFile,
    LOAD_PROBE_INTERVAL_MS: String(probeIntervalMs),
    ...extraEnv,
  };
  const args = [...nodeArgs, '-r', PROBE, path.join(ROOT, 'apps', 'server', 'src', 'index.js')];
  const child = spawn(process.execPath, args, { cwd: ROOT, env, stdio: ['ignore', logFd, logFd], windowsHide: true });
  let exited = false;
  child.on('exit', () => {
    exited = true;
  });
  for (let i = 0; i < 100; i++) {
    if (exited) throw new Error('server exited during startup, see ' + logFile);
    try {
      if ((await httpGet(port, '/healthz')) === 200) break;
    } catch {
      /* not up yet */
    }
    await sleep(200);
  }
  return {
    child,
    probeFile,
    logFile,
    async stop() {
      if (exited) return;
      fs.writeFileSync(stopFile, 'stop'); // probe calls process.exit(0): flushes --cpu-prof output
      for (let i = 0; i < 100 && !exited; i++) await sleep(100);
      if (!exited) killTree(child.pid);
    },
  };
}

function readProbe(file) {
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l));
}

function machineInfo() {
  const cpus = os.cpus();
  return {
    cpuModel: cpus[0] && cpus[0].model.trim(),
    logicalCpus: cpus.length,
    totalMemGB: +(os.totalmem() / 1024 ** 3).toFixed(1),
    node: process.version,
    platform: `${os.platform()} ${os.release()}`,
  };
}

// Result files are committed: never let local absolute paths, the home directory or the OS user name leak into them.
function scrubLocalPaths(json) {
  let out = json;
  const tmp = os.tmpdir();
  const user = (() => {
    try {
      return os.userInfo().username;
    } catch {
      return '';
    }
  })();
  const variants = (p) => (p ? [p, p.replace(/\\/g, '\\\\'), p.replace(/\\/g, '/')] : []);
  for (const p of [...variants(tmp), ...variants(os.homedir()), ...variants(ROOT)]) {
    if (p.length > 3) out = out.split(p).join('<local>');
  }
  if (user.length >= 3) out = out.split(user).join('<user>');
  return out.replace(/<local>[\\/]+rift-load/g, '<tmp>/rift-load').replace(/[A-Za-z]:\\\\Users\\\\[^\\"]+/g, '<home>');
}

module.exports = { scrubLocalPaths, ROOT, parseArgs, percentile, stats, sleep, startServer, readProbe, killTree, machineInfo, httpGet };
