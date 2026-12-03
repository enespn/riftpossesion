'use strict';
// Golden session recorder: drives the real server over real socket.io connections and records
// the events the server sends, per client and per step. Epoch times (turnEndsAt, serverNow, ...) are masked:
// only their presence, the paused flag and the other fields are recorded.
//   node scripts/golden-sessions.js --write   regenerate test/golden/sessions.json
//   node scripts/golden-sessions.js --check   replay scenarios and compare with the file on disk
// Determinism: Math.random is replaced by a seeded RNG and "new Date()" is pinned to FIXED_DATE.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { io: connectClient } = require('socket.io-client');

const RealDate = Date;
const FIXED_DATE = '2026-12-02';
class FakeDate extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(`${FIXED_DATE}T12:00:00.000Z`);
    else super(...args);
  }
}
global.Date = FakeDate;

const game = require('../apps/server/src/engine');
const { createApp } = require('../apps/server/src/app');
const { buildConfig } = require('../apps/server/src/config');

// Relaxed socket rate limits: scenarios drive the server far faster than a human would.
const RELAXED = { capacity: 1e9, refillPerSec: 1e9 };
const RELAXED_LIMITS = {
  rateLimits: { socket: { submitMove: RELAXED, lobby: RELAXED, misc: RELAXED, maxStrikes: 1e9 } },
};
const quietLogger = { log() {}, warn() {}, error() {} };
// Fixed secret + in-memory repositories: guest tokens are created through the app's own player service.
const SESSION = { sessionSecret: 'golden-session-secret-0123456789' };
const instance = createApp(buildConfig({}, { ...RELAXED_LIMITS, ...SESSION }), { logger: quietLogger });
const guestToken = async (nickname) => (await instance.players.create(nickname)).token;

const GOLDEN_FILE = path.join(__dirname, '..', 'test', 'golden', 'sessions.json');
const CHAMP_NAMES = Object.keys(game.CHAMPIONS);

function seedRandom(seed) {
  let a = seed >>> 0;
  Math.random = function seeded() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastActivity = RealDate.now();
async function settle() {
  await sleep(15);
  while (RealDate.now() - lastActivity < 15) await sleep(5);
}

const sha = (v) => crypto.createHash('sha1').update(JSON.stringify(v)).digest('hex').slice(0, 12);

// Room codes are random: record only their shape (prefix + length, alphabet checked).
const CODE_ALPHABET_RE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]+$/;
function maskRoomCode(code) {
  if (typeof code !== 'string') return 'INVALID';
  const cut = code.lastIndexOf('-') + 1;
  const rest = code.slice(cut);
  if (!CODE_ALPHABET_RE.test(rest)) return 'INVALID';
  return code.slice(0, cut) + '*'.repeat(rest.length);
}

const EPOCH_KEYS = ['turnEndsAt', 'turnStartedAt', 'serverNow', 'reconnectDeadline'];

function summarizeOptimal(o) {
  if (!o || !o.optimalChampions) return;
  o.optimalChampions = {
    n: o.optimalChampions.length,
    sha: sha(o.optimalChampions),
    top: o.optimalChampions.slice(0, 3).map((x) => `${x.name}:${x.maxSingleMoveClaim}:${x.totalBoardMatches}`),
  };
}

function normalize(event, data) {
  const d = data === undefined ? undefined : JSON.parse(JSON.stringify(data));
  const walk = (o) => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === 'object') {
      for (const k of Object.keys(o)) {
        if (k === 'totalTimeSpent') o[k] = 0;
        else if (EPOCH_KEYS.includes(k) && typeof o[k] === 'number') o[k] = '<epoch>';
        else if (k === 'remainingMs' && typeof o[k] === 'number') o[k] = '<ms>';
        else if (k === 'roomCode') o[k] = maskRoomCode(o[k]);
        else walk(o[k]);
      }
    }
  };
  walk(d);
  if ((event === 'initSession' || event === 'resumeSession') && d) {
    d.board = {
      n: d.board.length,
      sha: sha(d.board),
      names: d.board.map((h) => `${h.id}:${h.criteriaObj.name}:${h.owner}`),
    };
    d.championPool = { n: d.championPool.length, sha: sha(d.championPool) };
  }
  if (event === 'gameOver' && d) summarizeOptimal(d);
  if (event === 'resumeSession' && d && d.gameOver) summarizeOptimal(d.gameOver);
  return d;
}

// ---- client state tracking (what a real client would know) ----
function applyEvent(c, e, d) {
  const st = c.st;
  if (e === 'initSession') {
    st.roomCode = d.roomCode;
    st.board = JSON.parse(JSON.stringify(d.board));
    st.claimed = {};
    st.used = new Set(d.usedChampions);
    st.chaining = d.chainingEnabled;
    st.locking = d.championLocking;
    st.current = d.currentPlayer;
    st.mode = d.mode;
    st.over = false;
  } else if (e === 'resumeSession') {
    st.roomCode = d.roomCode;
    st.board = JSON.parse(JSON.stringify(d.board));
    st.claimed = JSON.parse(JSON.stringify(d.claimedChampions));
    st.used = new Set(d.usedChampions);
    st.chaining = d.chainingEnabled;
    st.locking = d.championLocking;
    st.current = d.currentPlayer;
    st.mode = d.mode;
    st.over = d.ended;
  } else if (e === 'gameStart') {
    st.current = d.currentPlayer;
    st.chaining = d.chainingEnabled;
    st.locking = d.championLocking;
  } else if (e === 'settingsUpdated') {
    st.chaining = d.chainingEnabled;
    st.locking = d.championLocking;
  } else if (e === 'moveSuccess') {
    for (const id of [d.primaryHexId, ...d.stolenHexIds]) {
      const hex = st.board.find((h) => h.id === id);
      hex.owner = d.playerNum;
      (st.claimed[id] = st.claimed[id] || []).push(d.champName);
    }
    st.used.add(d.champName);
  } else if (e === 'turnPass') {
    st.current = d.currentPlayer;
  } else if (e === 'gameOver') {
    st.over = true;
  }
}

function connect(port, label, token) {
  return new Promise((resolve) => {
    const s = connectClient(`http://localhost:${port}`, {
      transports: ['websocket'],
      forceNew: true,
      auth: token === undefined ? undefined : { token },
    });
    const c = {
      label,
      s,
      events: [],
      raw: [],
      cursor: 0,
      st: { board: [], claimed: {}, used: new Set(), over: false },
    };
    s.onAny((e, d) => {
      lastActivity = RealDate.now();
      c.raw.push({ e, d });
      c.events.push(`${e} ${JSON.stringify(normalize(e, d))}`);
    });
    // Only server-initiated disconnects (e.g. rate-limit kick) are part of the recording.
    s.on('disconnect', (reason) => {
      if (reason === 'io server disconnect') {
        lastActivity = RealDate.now();
        c.raw.push({ e: 'disconnect', d: reason });
        c.events.push(`disconnect ${JSON.stringify(reason)}`);
      }
    });
    s.on('connect', () => resolve(c));
  });
}

async function step(sc, label, fn) {
  // Clients that connect during the step (a returning player) are recorded from their first event.
  const marks = new Map(sc.clients.map((c) => [c, c.events.length]));
  const markOf = (c) => marks.get(c) ?? 0;
  await fn();
  // Wait for the first response (up to 250 ms for silent no-ops), then for traffic to go quiet.
  const startedAt = RealDate.now();
  while (sc.clients.every((c) => c.events.length === markOf(c)) && RealDate.now() - startedAt < 250) {
    await sleep(5);
  }
  await settle();
  const events = {};
  sc.clients.forEach((c) => {
    const slice = c.events.slice(markOf(c));
    if (slice.length) events[c.label] = slice;
    while (c.cursor < c.raw.length) {
      const { e, d } = c.raw[c.cursor++];
      applyEvent(c, e, d);
    }
  });
  sc.steps.push({ step: label, events });
}

const matches = (champ, hex) => game.matchesCriteria(champ, hex.criteriaObj.name);

function pickMove(st, { solo }) {
  for (const hex of st.board.filter((h) => h.owner === 0)) {
    let best = null;
    let bestScore = -1;
    for (const champ of CHAMP_NAMES) {
      if (!matches(champ, hex)) continue;
      if (st.locking && st.used.has(champ)) continue;
      if (solo && (st.claimed[hex.id] || []).includes(champ)) continue;
      const score = st.board.filter((h) => matches(champ, h)).length;
      if (score > bestScore) {
        best = champ;
        bestScore = score;
      }
    }
    if (best) return { hexId: hex.id, champ: best };
  }
  return null;
}

async function playOut(sc, pickActor, { solo }) {
  for (let i = 0; i < 300; i++) {
    const actor = pickActor();
    if (actor.st.over) return;
    const mv = pickMove(actor.st, { solo });
    if (!mv) throw new Error(`no playable move in scenario ${sc.name}`);
    await step(sc, `play ${i} ${actor.label} ${mv.hexId} ${mv.champ}`, () =>
      actor.s.emit('submitMove', { hexId: mv.hexId, champName: mv.champ }),
    );
  }
  throw new Error(`scenario ${sc.name} did not finish`);
}

const submit = (sc, c, label, hexId, champName) => step(sc, label, () => c.s.emit('submitMove', { hexId, champName }));

// Error / edge-case probes for solo modes
async function soloEdgeCases(sc, c) {
  const st = () => c.st;
  const firstHex = () => st().board[0];
  await submit(sc, c, 'wrong name', firstHex().id, 'zzzzzz');
  await submit(sc, c, 'too short name', firstHex().id, 'ab');
  const voliHex = st().board.find((h) => matches('Volibear', h)) || firstHex();
  await submit(sc, c, 'partial name voli', voliHex.id, 'voli');
  await submit(sc, c, 'same champion same hex again', voliHex.id, 'Volibear');
  const other = st().board.find((h) => h.id !== voliHex.id && matches('Volibear', h));
  if (other) await submit(sc, c, 'locked-or-reuse on other hex', other.id, 'Volibear');
  const kaynHex = st().board.find((h) => matches('Kayn', h)) || firstHex();
  await submit(sc, c, 'alias rhaast', kaynHex.id, 'rhaast');
  const target = st().board[st().board.length - 1];
  const mismatch = CHAMP_NAMES.find((n) => !matches(n, target) && !st().used.has(n));
  await submit(sc, c, 'criteria mismatch', target.id, mismatch);
  await submit(sc, c, 'missing hex', 'hex_9_9', 'Ahri');
}

// Probes for 2-player modes; actor is whoever may move now
async function twoPlayerEdgeCases(sc, actorOf, locking) {
  let a = actorOf();
  await submit(sc, a, 'wrong name (turn passes)', a.st.board[0].id, 'zzzzzz');
  a = actorOf();
  const mv = pickMove(a.st, { solo: false });
  await submit(sc, a, `valid move ${mv.hexId} ${mv.champ}`, mv.hexId, mv.champ);
  a = actorOf();
  await submit(sc, a, 'move on owned hex', mv.hexId, 'Ahri');
  if (locking) {
    const hex = a.st.board.find((h) => h.owner === 0 && matches(mv.champ, h)) || a.st.board.find((h) => h.owner === 0);
    await submit(sc, a, 'locked champion reuse', hex.id, mv.champ);
    a = actorOf();
  }
  const mismatchHex = a.st.board.find((h) => h.owner === 0);
  const bad = CHAMP_NAMES.find((n) => !matches(n, mismatchHex) && !a.st.used.has(n));
  await submit(sc, a, 'criteria mismatch (turn passes)', mismatchHex.id, bad);
}

const settings = (chainingEnabled, championLocking) => ({ chainingEnabled, championLocking, roundDuration: 0 });

const scenarios = [];
function scenario(name, fn, opts = {}) {
  scenarios.push({ name, fn, config: opts.config });
}

scenario('daily_solo', async (sc, port) => {
  const A = await connect(port, 'A', await guestToken('DailyA'));
  sc.clients.push(A);
  await step(sc, 'join daily', () => {
    seedRandom(1);
    A.s.emit('joinRoom', { roomCode: 'daily-t', settings: {}, mode: 'daily_solo' });
  });
  await soloEdgeCases(sc, A);
  await playOut(sc, () => A, { solo: true });
  await step(sc, 'rematch', () => A.s.emit('requestRematch'));
  await step(sc, 'leave', () => A.s.emit('leaveGame'));
});

// Daily Solo identity rules: no profile, one attempt per UTC day, abandoning closes the attempt.
scenario('daily_auth', async (sc, port) => {
  const token = await guestToken('DailyAuth');
  const anon = await connect(port, 'anon');
  const junk = await connect(port, 'junk', 'not-a-token');
  const A = await connect(port, 'A', token);
  const B = await connect(port, 'B', token);
  sc.clients.push(anon, junk, A, B);
  await step(sc, 'anonymous joins daily (AUTH_REQUIRED)', () => anon.s.emit('joinRoom', { mode: 'daily_solo' }));
  await step(sc, 'invalid token joins daily (AUTH_REQUIRED)', () => junk.s.emit('joinRoom', { mode: 'daily_solo' }));
  await step(sc, 'anonymous can still play solo', () => {
    seedRandom(80);
    anon.s.emit('joinRoom', { mode: 'solo', settings: settings(true, true) });
  });
  await step(sc, 'A joins daily', () => A.s.emit('joinRoom', { mode: 'daily_solo' }));
  await step(sc, 'B (same player, second socket) joins daily (DAILY_ALREADY_PLAYED)', () =>
    B.s.emit('joinRoom', { mode: 'daily_solo' }),
  );
  const mv = pickMove(A.st, { solo: true });
  await submit(sc, A, `A valid move ${mv.hexId} ${mv.champ}`, mv.hexId, mv.champ);
  await step(sc, 'A leaves mid-run', () => A.s.emit('leaveGame'));
  await step(sc, 'A tries daily again (DAILY_ALREADY_PLAYED)', () => A.s.emit('joinRoom', { mode: 'daily_solo' }));
  await step(sc, 'B tries daily again (DAILY_ALREADY_PLAYED)', () => B.s.emit('joinRoom', { mode: 'daily_solo' }));
});

// A player coming back: the new connection joins the step that records what it receives.
async function reconnectStep(sc, label, port, name, token) {
  let client;
  await step(sc, label, async () => {
    client = await connect(port, name, token);
    sc.clients.push(client);
  });
  return client;
}

// Daily run: the clock keeps running while away; a refresh inside the grace period resumes the run.
scenario('daily_disconnect', async (sc, port) => {
  const token = await guestToken('DailyDrop');
  const A = await connect(port, 'A', token);
  sc.clients.push(A);
  await step(sc, 'A joins daily', () => A.s.emit('joinRoom', { mode: 'daily_solo' }));
  const mv = pickMove(A.st, { solo: true });
  await submit(sc, A, `A valid move ${mv.hexId} ${mv.champ}`, mv.hexId, mv.champ);
  await step(sc, 'A connection drops (seat kept, daily clock keeps running)', () => A.s.disconnect());
  const A2 = await reconnectStep(sc, 'A returns within the grace: resumeSession', port, 'A2', token);
  await step(sc, 'A2 tries daily again (DAILY_ALREADY_PLAYED)', () => A2.s.emit('joinRoom', { mode: 'daily_solo' }));
  const mv2 = pickMove(A2.st, { solo: true });
  await submit(sc, A2, `A2 valid move ${mv2.hexId} ${mv2.champ}`, mv2.hexId, mv2.champ);
  await step(sc, 'A2 leaves', () => A2.s.emit('leaveGame'));
});

// Refreshing the page in a solo game: the game is still there, the limited clock was frozen meanwhile.
scenario('solo_refresh', async (sc, port) => {
  const token = await guestToken('SoloRefresh');
  const A = await connect(port, 'A', token);
  sc.clients.push(A);
  await step(sc, 'A joins solo (60 s turns)', () => {
    seedRandom(90);
    A.s.emit('joinRoom', {
      mode: 'solo',
      settings: { chainingEnabled: true, championLocking: true, roundDuration: 60 },
    });
  });
  const mv = pickMove(A.st, { solo: true });
  await submit(sc, A, `A valid move ${mv.hexId} ${mv.champ}`, mv.hexId, mv.champ);
  await step(sc, 'A connection drops (clock paused)', () => A.s.disconnect());
  const A2 = await reconnectStep(sc, 'A refreshes: resumeSession + clock continues', port, 'A2', token);
  const mv2 = pickMove(A2.st, { solo: true });
  await submit(sc, A2, `A2 valid move ${mv2.hexId} ${mv2.champ}`, mv2.hexId, mv2.champ);
  await step(sc, 'A2 leaves', () => A2.s.emit('leaveGame'));
});

// Same player opens a second tab: the newest connection takes the game, the old one is told and goes inert.
scenario('session_replaced', async (sc, port) => {
  const token = await guestToken('TwoTabs');
  const A = await connect(port, 'A', token);
  sc.clients.push(A);
  await step(sc, 'A joins solo', () => {
    seedRandom(91);
    A.s.emit('joinRoom', { mode: 'solo', settings: settings(true, true) });
  });
  const B = await reconnectStep(sc, 'second tab connects (SESSION_REPLACED to the first)', port, 'B', token);
  const mv = pickMove(A.st, { solo: true });
  await submit(sc, A, `replaced tab moves ${mv.hexId} ${mv.champ} (ignored)`, mv.hexId, mv.champ);
  await submit(sc, B, `new tab moves ${mv.hexId} ${mv.champ}`, mv.hexId, mv.champ);
  await step(sc, 'replaced tab leaves (ignored)', () => A.s.emit('leaveGame'));
  await step(sc, 'new tab leaves', () => B.s.emit('leaveGame'));
});

for (const chaining of [false, true]) {
  scenario(`solo chaining=${chaining ? 'on' : 'off'}`, async (sc, port) => {
    const A = await connect(port, 'A');
    sc.clients.push(A);
    const locking = !chaining;
    await step(sc, 'join solo', () => {
      seedRandom(chaining ? 12 : 11);
      A.s.emit('joinRoom', { roomCode: 'solo-t', settings: settings(chaining, locking), mode: 'solo' });
    });
    await soloEdgeCases(sc, A);
    await step(sc, 'rematch before the game is over (ignored)', () => A.s.emit('requestRematch'));
    await playOut(sc, () => A, { solo: true });
    await submit(sc, A, 'move after game over (GAME_OVER)', A.st.board[0].id, 'Ahri');
    await step(sc, 'leave', () => A.s.emit('leaveGame'));
  });
}

for (const chaining of [true, false]) {
  for (const locking of [true, false]) {
    scenario(`same_screen chaining=${chaining ? 'on' : 'off'} locking=${locking ? 'on' : 'off'}`, async (sc, port) => {
      const A = await connect(port, 'A');
      sc.clients.push(A);
      await step(sc, 'join same_screen', () => {
        seedRandom(20 + (chaining ? 2 : 0) + (locking ? 1 : 0));
        A.s.emit('joinRoom', { roomCode: 'same-t', settings: settings(chaining, locking), mode: 'same_screen' });
      });
      await twoPlayerEdgeCases(sc, () => A, locking);
      await playOut(sc, () => A, { solo: false });
      await step(sc, 'rematch', () => {
        seedRandom(99);
        A.s.emit('requestRematch');
      });
      await step(sc, 'leave', () => A.s.emit('leaveGame'));
    });
  }
}

scenario('friend', async (sc, port) => {
  const A = await connect(port, 'A');
  const B = await connect(port, 'B');
  const C = await connect(port, 'C');
  sc.clients.push(A, B, C);
  const actor = () => (A.st.current === 1 ? A : B);
  const s0 = settings(true, true);
  await step(sc, 'B joins a room that does not exist', () =>
    B.s.emit('joinRoom', { roomCode: 'ABCDEF', settings: s0, mode: 'friend' }),
  );
  await step(sc, 'A creates room', () => {
    seedRandom(30);
    A.s.emit('createRoom', { settings: s0 });
  });
  // Settings are editable by the host only while the game has not started
  await step(sc, 'non-host toggles chaining before start', () => C.s.emit('toggleChaining', { enabled: false }));
  await step(sc, 'host chaining off', () => A.s.emit('toggleChaining', { enabled: false }));
  await step(sc, 'host chaining on', () => A.s.emit('toggleChaining', { enabled: true }));
  await step(sc, 'host locking off', () => A.s.emit('toggleChampionLocking', { enabled: false }));
  await step(sc, 'host locking on', () => A.s.emit('toggleChampionLocking', { enabled: true }));
  await step(sc, 'host duration 60', () => A.s.emit('setRoundDuration', { duration: 60 }));
  await step(sc, 'host duration invalid', () => A.s.emit('setRoundDuration', { duration: 45 }));
  await step(sc, 'host duration 0', () => A.s.emit('setRoundDuration', { duration: 0 }));
  await step(sc, 'B joins (lowercase code, padded)', () =>
    B.s.emit('joinRoom', { roomCode: ` ${A.st.roomCode.toLowerCase()} `, mode: 'friend' }),
  );
  await step(sc, 'C joins as spectator', () => C.s.emit('joinRoom', { roomCode: A.st.roomCode, mode: 'friend' }));
  await submit(sc, B, 'B moves out of turn', B.st.board[0].id, 'Ahri');
  await submit(sc, C, 'spectator moves', C.st.board[0].id, 'Ahri');
  await step(sc, 'non-host toggles chaining', () => B.s.emit('toggleChaining', { enabled: false }));
  await step(sc, 'host chaining toggle after start', () => A.s.emit('toggleChaining', { enabled: false }));
  await step(sc, 'host locking toggle after start', () => A.s.emit('toggleChampionLocking', { enabled: false }));
  await step(sc, 'host duration after start', () => A.s.emit('setRoundDuration', { duration: 60 }));
  const mv = pickMove(A.st, { solo: false });
  await submit(sc, A, `A valid move ${mv.hexId} ${mv.champ}`, mv.hexId, mv.champ);
  await submit(sc, B, 'B wrong name', B.st.board[1].id, 'zzzzzz');
  await submit(sc, A, 'A move on owned hex', mv.hexId, 'Ahri');
  await playOut(sc, actor, { solo: false });
  await submit(sc, A, 'move after game over (GAME_OVER)', A.st.board[0].id, 'Ahri');
  await step(sc, 'spectator rematch', () => C.s.emit('requestRematch'));
  await step(sc, 'A rematch vote', () => A.s.emit('requestRematch'));
  await step(sc, 'B rematch vote', () => {
    seedRandom(31);
    B.s.emit('requestRematch');
  });
  await step(sc, 'B leaves', () => B.s.emit('leaveGame'));
  await step(sc, 'A disconnects', () => A.s.disconnect());
  await step(sc, 'C leaves', () => C.s.emit('leaveGame'));
});

scenario('online_summoners', async (sc, port) => {
  const A = await connect(port, 'A');
  const B = await connect(port, 'B');
  const C = await connect(port, 'C');
  sc.clients.push(A, B, C);
  const actor = () => (A.st.current === 1 ? A : B);
  await step(sc, 'C queues then cancels', async () => {
    C.s.emit('findMatch', { settings: settings(false, false) });
    await sleep(30);
    C.s.emit('cancelMatchmaking');
  });
  await step(sc, 'A queues', () => A.s.emit('findMatch', { settings: settings(true, true) }));
  await step(sc, 'B finds match', () => {
    seedRandom(40);
    B.s.emit('findMatch', { settings: settings(true, true) });
  });
  await submit(sc, B, 'B out of turn', B.st.board[0].id, 'Ahri');
  for (let i = 0; i < 6; i++) {
    const a = actor();
    const mv = pickMove(a.st, { solo: false });
    await submit(sc, a, `move ${i} ${a.label} ${mv.hexId} ${mv.champ}`, mv.hexId, mv.champ);
  }
  await step(sc, 'A leaves', () => A.s.emit('leaveGame'));
  await step(sc, 'B disconnects', () => B.s.disconnect());
  await step(sc, 'C disconnects', () => C.s.disconnect());
});

const TIMED = { chainingEnabled: true, championLocking: true, roundDuration: 60 };

// Matched pair of guests (A queued first = P1). Returns { A, B, tokens }.
async function matchedGuests(sc, port, app, seed) {
  const tokenA = (await app.players.create('ReconA')).token;
  const tokenB = (await app.players.create('ReconB')).token;
  const A = await connect(port, 'A', tokenA);
  const B = await connect(port, 'B', tokenB);
  sc.clients.push(A, B);
  await step(sc, 'A queues', () => A.s.emit('findMatch', { settings: TIMED }));
  await step(sc, 'B finds match', () => {
    seedRandom(seed);
    B.s.emit('findMatch', { settings: TIMED });
  });
  return { A, B, tokenA, tokenB };
}

// Online reconnect: the clock only stops while the seat on turn is away.
scenario('online_reconnect', async (sc, port, app) => {
  const { A, B, tokenA } = await matchedGuests(sc, port, app, 41);
  await step(sc, 'P1 (on turn) drops: clock paused, P2 informed', () => A.s.disconnect());
  const A2 = await reconnectStep(sc, 'P1 returns: resumeSession, clock continues, P2 informed', port, 'A2', tokenA);
  const mv = pickMove(A2.st, { solo: false });
  await submit(sc, A2, `A2 move ${mv.hexId} ${mv.champ}`, mv.hexId, mv.champ);
  await step(sc, 'P1 drops while P2 is on turn: clock keeps running', () => A2.s.disconnect());
  const mv2 = pickMove(B.st, { solo: false });
  await submit(sc, B, `B move ${mv2.hexId} ${mv2.champ} (turn reaches the absent P1: paused)`, mv2.hexId, mv2.champ);
  const A3 = await reconnectStep(sc, 'P1 returns again', port, 'A3', tokenA);
  const mv3 = pickMove(A3.st, { solo: false });
  await submit(sc, A3, `A3 move ${mv3.hexId} ${mv3.champ}`, mv3.hexId, mv3.champ);
  await step(sc, 'A3 leaves (opponent told at once)', () => A3.s.emit('leaveGame'));
});

// Grace expiry (0.3 s on a dedicated server): the opponent wins by forfeit, the loser can still read the result.
scenario(
  'online_forfeit',
  async (sc, port, app) => {
    const { A, B, tokenB } = await matchedGuests(sc, port, app, 42);
    const mv = pickMove(A.st, { solo: false });
    await submit(sc, A, `A move ${mv.hexId} ${mv.champ}`, mv.hexId, mv.champ);
    await step(sc, 'B (on turn) drops and stays away: forfeit', async () => {
      B.s.disconnect();
      await sleep(700);
    });
    await submit(sc, A, 'A moves after the game ended', A.st.board[0].id, 'Ahri');
    const B2 = await reconnectStep(
      sc,
      'B returns after the forfeit: resumeSession with the result',
      port,
      'B2',
      tokenB,
    );
    await submit(sc, B2, 'B2 moves after the game ended', B2.st.board[0].id, 'Ahri');
    await step(sc, 'A requests rematch (opponent gone)', () => A.s.emit('requestRematch'));
  },
  { config: { ...RELAXED_LIMITS, reconnectGraceSeconds: 0.3 } },
);

scenario('room_security', async (sc, port) => {
  const A = await connect(port, 'A');
  const B = await connect(port, 'B');
  const C = await connect(port, 'C', await guestToken('RoomC'));
  const D = await connect(port, 'D');
  sc.clients.push(A, B, C, D);
  await step(sc, 'A creates friend room', () => {
    seedRandom(50);
    A.s.emit('createRoom', { settings: settings(true, true) });
  });
  await step(sc, 'B joins', () => B.s.emit('joinRoom', { roomCode: A.st.roomCode, mode: 'friend' }));
  await step(sc, 'C tries to hijack with mode solo and the friend code', () =>
    C.s.emit('joinRoom', { roomCode: A.st.roomCode, settings: settings(false, false), mode: 'solo' }),
  );
  const mv = pickMove(A.st, { solo: false });
  await submit(sc, A, `A valid move ${mv.hexId} ${mv.champ} (room untouched)`, mv.hexId, mv.champ);
  await step(sc, 'C tries daily_solo with the friend code', () =>
    C.s.emit('joinRoom', { roomCode: A.st.roomCode, mode: 'daily_solo' }),
  );
  await step(sc, 'D starts solo', () => D.s.emit('joinRoom', { roomCode: 'ignored', mode: 'solo', settings: {} }));
  await step(sc, 'C joins D solo code as friend', () =>
    C.s.emit('joinRoom', { roomCode: D.st.roomCode, mode: 'friend' }),
  );
  await step(sc, 'C joins friend room as online_summoners', () =>
    C.s.emit('joinRoom', { roomCode: A.st.roomCode, mode: 'online_summoners' }),
  );
  await step(sc, 'C joins unknown code', () => C.s.emit('joinRoom', { roomCode: 'RIFT-1', mode: 'friend' }));
  await step(sc, 'C joins friend room as spectator (leaves its solo room)', () =>
    C.s.emit('joinRoom', { roomCode: A.st.roomCode, mode: 'friend' }),
  );
  await step(sc, 'A creates another room (leaves the first)', () => A.s.emit('createRoom', {}));
});

scenario('invalid_payloads', async (sc, port) => {
  const A = await connect(port, 'A');
  sc.clients.push(A);
  await step(sc, 'join solo', () => {
    seedRandom(60);
    A.s.emit('joinRoom', { roomCode: 'x', settings: settings(true, true), mode: 'solo' });
  });
  const hex = A.st.board[0].id;
  const emit = (ev, payload) => step(sc, `${ev} ${JSON.stringify(payload)?.slice(0, 40)}`, () => A.s.emit(ev, payload));
  await emit('submitMove', { hexId: hex, champName: 123 });
  await emit('submitMove', { hexId: hex, champName: 'a'.repeat(500) });
  await emit('submitMove', { hexId: 'hex_x', champName: 'Ahri' });
  await emit('submitMove', { hexId: `${hex}; DROP TABLE`, champName: 'Ahri' });
  await emit('submitMove', { hexId: hex });
  await emit('submitMove', null);
  await emit('submitMove', []);
  await emit('submitMove', 'Ahri');
  await emit('toggleChaining', { enabled: 'yes' });
  await emit('setRoundDuration', { duration: '30' });
  await emit('joinRoom', { roomCode: 'ABCDEF', mode: 'bogus' });
  await emit('joinRoom', null);
  await emit('joinRoom', { roomCode: 'x'.repeat(100), mode: 'friend' });
  await emit('findMatch', { settings: { roundDuration: 'abc' } });
  await emit('findMatch', null);
  await emit('createRoom', { settings: { chainingEnabled: 'x' } });
  await submit(sc, A, 'valid payload still works', hex, 'zzzzzz');
});

// Tight limits on a dedicated server: bursts are dropped, a sustained flood cuts the connection.
const TIGHT = {
  rateLimits: {
    socket: {
      submitMove: { capacity: 3, refillPerSec: 0.001 },
      lobby: { capacity: 2, refillPerSec: 0.001 },
      misc: { capacity: 20, refillPerSec: 0.001 },
      maxStrikes: 8,
    },
  },
};
scenario(
  'rate_limit',
  async (sc, port) => {
    const A = await connect(port, 'A');
    const B = await connect(port, 'B');
    sc.clients.push(A, B);
    await step(sc, 'A joins solo', () => {
      seedRandom(70);
      A.s.emit('joinRoom', { mode: 'solo', settings: settings(true, true) });
    });
    const hex = A.st.board[0].id;
    await step(sc, 'A burst of 6 moves (3 pass, 3 dropped)', () => {
      for (let i = 0; i < 6; i++) A.s.emit('submitMove', { hexId: hex, champName: 'zzzzzz' });
    });
    await step(sc, 'B lobby burst of 3 joins (2 pass, 1 dropped)', () => {
      seedRandom(71);
      for (let i = 0; i < 3; i++) B.s.emit('joinRoom', { mode: 'same_screen', settings: {} });
    });
    await step(sc, 'A sustained flood is cut off', () => {
      for (let i = 0; i < 12; i++) A.s.emit('submitMove', { hexId: hex, champName: 'zzzzzz' });
    });
  },
  { config: TIGHT },
);
async function buildAll() {
  await new Promise((r) => instance.server.listen(0, r));
  const port = instance.server.address().port;
  const out = {};
  for (const { name, fn, config } of scenarios) {
    const sc = { name, clients: [], steps: [] };
    // Scenarios with their own limits get a dedicated server instance.
    const own = config ? createApp(buildConfig({}, { ...config, ...SESSION }), { logger: quietLogger }) : null;
    if (own) await new Promise((r) => own.server.listen(0, r));
    await fn(sc, own ? own.server.address().port : port, own || instance);
    sc.clients.forEach((c) => c.s.disconnect());
    await sleep(60);
    if (own) own.close();
    out[name] = sc.steps;
  }
  return out;
}

async function main() {
  const mode = process.argv[2];
  if (mode !== '--write' && mode !== '--check') {
    console.error('Usage: node scripts/golden-sessions.js --write | --check');
    return 2;
  }
  const data = { scenarios: await buildAll() };
  const text = JSON.stringify(data, null, 1) + '\n';
  if (mode === '--write') {
    fs.mkdirSync(path.dirname(GOLDEN_FILE), { recursive: true });
    fs.writeFileSync(GOLDEN_FILE, text, 'utf8');
    const n = Object.values(data.scenarios).reduce((s, st) => s + st.length, 0);
    console.log(`wrote test/golden/sessions.json (${Object.keys(data.scenarios).length} scenarios, ${n} steps)`);
    return 0;
  }
  if (!fs.existsSync(GOLDEN_FILE)) {
    console.error('MISSING test/golden/sessions.json (run --write)');
    return 1;
  }
  const expected = JSON.parse(fs.readFileSync(GOLDEN_FILE, 'utf8')).scenarios;
  const actual = JSON.parse(text).scenarios;
  let failed = false;
  for (const name of new Set([...Object.keys(expected), ...Object.keys(actual)])) {
    const e = expected[name];
    const a = actual[name];
    if (JSON.stringify(e) === JSON.stringify(a)) continue;
    failed = true;
    let where = 'scenario missing or added';
    if (e && a) {
      const len = Math.max(e.length, a.length);
      for (let i = 0; i < len; i++) {
        if (JSON.stringify(e[i]) !== JSON.stringify(a[i])) {
          where = `step ${i} "${(e[i] || a[i]).step}"\n  expected: ${JSON.stringify(e[i])?.slice(0, 600)}\n  actual:   ${JSON.stringify(a[i])?.slice(0, 600)}`;
          break;
        }
      }
    }
    console.error(`DIFF sessions "${name}": ${where}`);
  }
  if (!failed) console.log('ok   test/golden/sessions.json');
  return failed ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
