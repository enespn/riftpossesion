'use strict';
// Test-only preload (`node -r scripts/load/probe.js apps/server/src/index.js`).
// Samples the server process from the inside every few seconds and appends one JSON line per sample to
// LOAD_PROBE_FILE: CPU % of one core, memory, event-loop lag. No endpoint is exposed; without the env
// variable this file does nothing. When LOAD_PROBE_STOP_FILE appears the process exits cleanly
// (this is what flushes a --cpu-prof profile on Windows, where signals cannot be delivered).
const fs = require('node:fs');
const { monitorEventLoopDelay } = require('node:perf_hooks');

const file = process.env.LOAD_PROBE_FILE;
if (file) {
  const interval = Number(process.env.LOAD_PROBE_INTERVAL_MS) || 5000;
  const stopFile = process.env.LOAD_PROBE_STOP_FILE;
  const RES_MS = 10; // histogram timer resolution: every recorded delay includes this baseline
  const hist = monitorEventLoopDelay({ resolution: RES_MS });
  hist.enable();
  let lastCpu = process.cpuUsage();
  let lastT = process.hrtime.bigint();
  const mb = (n) => +(n / 1048576).toFixed(1);
  const lag = (ns) => Math.max(0, +(ns / 1e6 - RES_MS).toFixed(2));

  const sampler = setInterval(() => {
    const now = process.hrtime.bigint();
    const cpu = process.cpuUsage();
    const wallUs = Number(now - lastT) / 1000;
    const cpuUs = cpu.user - lastCpu.user + (cpu.system - lastCpu.system);
    lastCpu = cpu;
    lastT = now;
    const m = process.memoryUsage();
    const line = {
      t: Date.now(),
      cpuPct: +((100 * cpuUs) / wallUs).toFixed(2),
      cpuTotalMs: +((cpu.user + cpu.system) / 1000).toFixed(1),
      rssMB: mb(m.rss),
      heapUsedMB: mb(m.heapUsed),
      heapTotalMB: mb(m.heapTotal),
      externalMB: mb(m.external),
      lagMeanMs: lag(hist.mean),
      lagP50Ms: lag(hist.percentile(50)),
      lagP99Ms: lag(hist.percentile(99)),
      lagMaxMs: lag(hist.max),
    };
    hist.reset();
    fs.appendFileSync(file, JSON.stringify(line) + '\n');
  }, interval);
  sampler.unref();

  if (stopFile) {
    const watcher = setInterval(() => {
      if (fs.existsSync(stopFile)) process.exit(0);
    }, 500);
    watcher.unref();
  }
}
