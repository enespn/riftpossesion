'use strict';
// Load generator worker (forked by run.js). Simulates players over socket.io-client:
//   friend pair  two sockets, createRoom/joinRoom, real alternating turns, rematch after game over
//   solo         one socket, joinRoom mode "solo", moves until all 37 hexes are taken, then rematch
//   idle         connected socket that does nothing (lobby/menu)
// Players pick a hex and a champion with the real game rules (correct ~70 %, wrong ~30 %), thinking 3-8 s.
// All sockets are anonymous (no guest token): socket rate limits are per socket, so no limit needs relaxing.
const { performance, monitorEventLoopDelay } = require('node:perf_hooks');
const { io } = require('socket.io-client');
const engine = require('../../apps/server/src/engine');

let cfg = null;
const bots = new Set();
let connected = 0;
let m = freshMetrics();
const lagHist = monitorEventLoopDelay({ resolution: 10 });
lagHist.enable();

function freshMetrics() {
  return {
    lat: [],
    lateness: [],
    c: {
      connectOk: 0,
      connectErr: 0,
      disconnects: 0,
      movesSent: 0,
      movesOk: 0,
      movesWrong: 0,
      gamesStarted: 0,
      gamesOver: 0,
      moveTimeouts: 0,
    },
    err: {},
    discReasons: {},
  };
}

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const think = () => rand(cfg.thinkMinMs, cfg.thinkMaxMs);

const poolCache = new Map();
function poolsFor(crit) {
  let p = poolCache.get(crit);
  if (!p) {
    const match = [];
    const miss = [];
    for (const n of engine.championPool) (engine.matchesCriteria(n, crit) ? match : miss).push(n);
    p = { match, miss };
    poolCache.set(crit, p);
  }
  return p;
}

function randomSettings(extra = {}) {
  return { chainingEnabled: Math.random() < 0.5, championLocking: true, roundDuration: 30, ...extra };
}

class Bot {
  constructor(kind) {
    this.kind = kind; // 'friend' | 'solo' | 'idle'
    this.sock = null;
    this.hexes = new Map();
    this.used = [];
    this.num = 0;
    this.locking = true;
    this.started = false;
    this.ended = false;
    this.pending = null;
    this.moveTimer = null;
    this.closing = false;
    this.lastTurnKey = null;
    this.lastEndsAt = null;
    this.afk = false;
    this.onFirstInit = null;
    this.seenInit = false;
    bots.add(this);
  }

  connect(onConnect) {
    const s = io(cfg.url, { reconnection: false, forceNew: true });
    this.sock = s;
    s.on('connect', () => {
      m.c.connectOk++;
      connected++;
      if (onConnect) onConnect();
    });
    s.on('connect_error', (err) => {
      m.c.connectErr++;
      const why = `connect_error: ${String(err && err.message).slice(0, 60)} ${String((err && err.description && (err.description.code || err.description.message)) || '')}`;
      m.err[why] = (m.err[why] || 0) + 1;
    });
    s.on('disconnect', (reason, details) => {
      connected--;
      if (!this.closing) {
        m.c.disconnects++;
        const why = `${reason} ${String((details && details.description && (details.description.code || details.description.message)) || (details && details.message) || '')}`.trim();
        m.discReasons[why] = (m.discReasons[why] || 0) + 1;
      }
    });
    if (this.kind !== 'idle') this.wire(s);
  }

  wire(s) {
    s.on('initSession', (d) => {
      this.hexes = new Map(d.board.map((h) => [h.id, h]));
      this.used = (d.usedChampions || []).slice();
      this.num = d.playerNum;
      this.locking = d.championLocking !== false;
      this.ended = false;
      this.started = false;
      this.lastTurnKey = null;
      if (!this.seenInit) {
        this.seenInit = true;
        if (this.onFirstInit) this.onFirstInit(d);
      }
    });
    s.on('gameStart', () => {
      this.started = true;
      m.c.gamesStarted++;
      if (this.kind === 'solo') this.schedule();
    });
    s.on('turnTimer', (d) => {
      if (this.kind !== 'friend' || d.currentPlayer !== this.num || this.ended) return;
      this.lastEndsAt = d.turnEndsAt;
      const key = d.turnStartedAt;
      if (key === this.lastTurnKey) return;
      this.lastTurnKey = key;
      if (!this.afk) this.schedule();
    });
    s.on('turnPass', (d) => {
      if (this.afk && /ran out of time/.test(d.reason || '') && this.lastEndsAt) {
        m.lateness.push(Date.now() - this.lastEndsAt);
        m.c.moveTimeouts++;
      }
    });
    s.on('moveSuccess', (d) => {
      const owner = d.playerNum;
      const ids = [d.primaryHexId, ...(d.stolenHexIds || [])];
      for (const id of ids) {
        const h = this.hexes.get(id);
        if (h) h.owner = owner;
      }
      if (this.locking && d.champName) this.used.push(d.champName);
      if (this.resolvePending()) m.c.movesOk++;
      if (this.kind === 'solo') this.schedule();
    });
    s.on('hexVibrate', () => {
      if (this.resolvePending()) m.c.movesWrong++;
      if (this.kind === 'solo') this.schedule();
    });
    s.on('errorMsg', (msg, code) => {
      const k = code || String(msg).slice(0, 40);
      m.err[k] = (m.err[k] || 0) + 1;
      if (this.pending) {
        this.pending = null;
        if (!this.ended && this.started) this.schedule();
      }
    });
    s.on('gameOver', () => {
      this.ended = true;
      this.started = false;
      this.pending = null;
      m.c.gamesOver++;
      if (this.moveTimer) clearTimeout(this.moveTimer);
      this.moveTimer = null;
      const delay = this.kind === 'solo' ? rand(2000, 4000) : rand(2000, 4000) + (this.num === 2 ? 1000 : 0);
      setTimeout(() => {
        if (!this.closing && this.sock.connected) this.sock.emit('requestRematch');
      }, delay);
    });
  }

  resolvePending() {
    if (!this.pending) return false;
    m.lat.push(performance.now() - this.pending);
    this.pending = null;
    return true;
  }

  schedule() {
    if (this.moveTimer || this.closing) return;
    this.moveTimer = setTimeout(() => {
      this.moveTimer = null;
      this.move();
    }, think());
  }

  move() {
    if (this.closing || this.ended || !this.started || !this.sock.connected) return;
    let candidates = [...this.hexes.values()].filter((h) => h.owner === 0);
    if (!candidates.length) {
      if (this.kind !== 'solo') return;
      candidates = [...this.hexes.values()];
    }
    const hex = pick(candidates);
    const { match, miss } = poolsFor(hex.criteriaObj.name);
    const free = this.locking ? match.filter((n) => !this.used.includes(n)) : match;
    const champName = Math.random() < cfg.correctRate && free.length ? pick(free) : pick(miss);
    this.pending = performance.now();
    m.c.movesSent++;
    this.sock.emit('submitMove', { hexId: hex.id, champName });
  }

  close() {
    this.closing = true;
    if (this.moveTimer) clearTimeout(this.moveTimer);
    if (this.sock) this.sock.disconnect();
  }
}

function spawnSolo() {
  const b = new Bot('solo');
  b.connect(() => b.sock.emit('joinRoom', { mode: 'solo', settings: randomSettings() }));
}

function spawnIdle() {
  new Bot('idle').connect(null);
}

function spawnPair() {
  const afkPair = Math.random() < cfg.afkPairRatio;
  const a = new Bot('friend');
  const b = new Bot('friend');
  a.afk = afkPair; // P1 never moves: its turns expire, which measures turn-timer accuracy
  a.onFirstInit = (d) => b.connect(() => b.sock.emit('joinRoom', { mode: 'friend', roomCode: d.roomCode }));
  a.connect(() => a.sock.emit('createRoom', { settings: randomSettings() }));
}

function spreadSpawn(count, rampMs, fn) {
  for (let i = 0; i < count; i++) setTimeout(fn, (i / Math.max(1, count)) * rampMs);
}

process.on('message', (msg) => {
  if (msg.cmd === 'init') cfg = msg.cfg;
  else if (msg.cmd === 'add') {
    spreadSpawn(msg.pairs, msg.rampMs, spawnPair);
    spreadSpawn(msg.solo, msg.rampMs, spawnSolo);
    spreadSpawn(msg.idle, msg.rampMs, spawnIdle);
  } else if (msg.cmd === 'stop') {
    for (const b of bots) b.close();
    setTimeout(() => process.exit(0), 300);
  }
});

setInterval(() => {
  const cpu = process.cpuUsage();
  process.send({
    type: 'metrics',
    connected,
    bots: bots.size,
    lat: m.lat,
    lateness: m.lateness,
    c: m.c,
    err: m.err,
    discReasons: m.discReasons,
    lagP99: Math.max(0, lagHist.percentile(99) / 1e6 - 10),
    lagMax: Math.max(0, lagHist.max / 1e6 - 10),
    cpuMs: (cpu.user + cpu.system) / 1000,
    rssMB: process.memoryUsage().rss / 1048576,
  });
  lagHist.reset();
  m = freshMetrics();
}, 2000);
