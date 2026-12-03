// Test helper: a socket.io client that tracks the board like a real client and plays greedy moves.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { io: connectClient } = require('socket.io-client');
const engine = require('../../src/engine.js');

const CHAMPS = Object.keys(engine.CHAMPIONS);
const matches = (champ, hex) => engine.matchesCriteria(champ, hex.criteriaObj.name);

export const RELAXED = { capacity: 1e9, refillPerSec: 1e9 };
export const RELAXED_LIMITS = {
  rateLimits: { socket: { submitMove: RELAXED, lobby: RELAXED, misc: RELAXED, maxStrikes: 1e9 } },
};

export function connect(base, token) {
  return new Promise((resolve, reject) => {
    const s = connectClient(base, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      auth: token === undefined ? undefined : { token },
    });
    const c = { s, events: [], board: [], used: new Set(), over: false, current: 1, claimed: {} };
    s.onAny((e, d, extra) => {
      c.events.push({ e, d, extra });
      if (e === 'initSession') {
        c.board = JSON.parse(JSON.stringify(d.board));
        c.used = new Set(d.usedChampions);
        c.locking = d.championLocking;
        c.current = d.currentPlayer;
        c.over = false;
        c.claimed = {};
      } else if (e === 'resumeSession') {
        c.board = JSON.parse(JSON.stringify(d.board));
        c.used = new Set(d.usedChampions);
        c.locking = d.championLocking;
        c.current = d.currentPlayer;
        c.over = d.ended;
        c.claimed = JSON.parse(JSON.stringify(d.claimedChampions));
      } else if (e === 'moveSuccess') {
        for (const id of [d.primaryHexId, ...d.stolenHexIds]) {
          c.board.find((h) => h.id === id).owner = d.playerNum;
          (c.claimed[id] = c.claimed[id] || []).push(d.champName);
        }
        c.used.add(d.champName);
      } else if (e === 'turnPass') c.current = d.currentPlayer;
      else if (e === 'gameOver') c.over = true;
    });
    s.on('connect', () => resolve(c));
    s.on('connect_error', reject);
  });
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Resolves with the next event whose name is in `names`, starting from now.
export function nextEvent(c, names, timeoutMs = 3000) {
  const from = c.events.length;
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const tick = () => {
      const hit = c.events.slice(from).find((x) => names.includes(x.e));
      if (hit) return resolve(hit);
      if (Date.now() - started > timeoutMs) return reject(new Error(`timeout waiting for ${names.join('|')}`));
      setTimeout(tick, 5);
    };
    tick();
  });
}

// Resolves with the first event named `name` (searching from index `from`, default: everything received so far
// and later) that passes `where(event)`. Unlike nextEvent it also finds events that already arrived.
export function waitFor(c, name, { from = 0, timeoutMs = 3000, where = () => true } = {}) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const tick = () => {
      const hit = c.events.slice(from).find((x) => x.e === name && where(x));
      if (hit) return resolve(hit);
      if (Date.now() - started > timeoutMs) return reject(new Error(`timeout waiting for ${name}`));
      setTimeout(tick, 5);
    };
    tick();
  });
}

export async function emitAndWait(c, event, payload, names) {
  const p = nextEvent(c, names);
  c.s.emit(event, payload);
  return p;
}

function pickMove(c, { solo }) {
  for (const hex of c.board.filter((h) => h.owner === 0)) {
    let best = null;
    let bestScore = -1;
    for (const champ of CHAMPS) {
      if (!matches(champ, hex)) continue;
      if (c.locking && c.used.has(champ)) continue;
      if (solo && (c.claimed[hex.id] || []).includes(champ)) continue;
      const score = c.board.filter((h) => matches(champ, h)).length;
      if (score > bestScore) {
        best = champ;
        bestScore = score;
      }
    }
    if (best) return { hexId: hex.id, champName: best };
  }
  return null;
}

// Plays valid moves until the server sends gameOver. `maxMoves` stops early (returns false).
export async function playUntilOver(c, { solo, maxMoves = 300 } = {}) {
  for (let i = 0; i < maxMoves && !c.over; i++) {
    const mv = pickMove(c, { solo });
    if (!mv) return false; // stuck (e.g. every matching champion is locked)
    await emitAndWait(c, 'submitMove', mv, ['moveSuccess', 'hexVibrate', 'errorMsg']);
    await sleep(5);
  }
  return c.over;
}

export const lastOf = (c, name) => [...c.events].reverse().find((x) => x.e === name);
