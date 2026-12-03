'use strict';
const crypto = require('node:crypto');

// No 0/O/1/I so codes survive being read out loud or typed from a screenshot.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const FRIEND_CODE_LENGTH = 6;
const FRIEND_CODE_RE = new RegExp(`^[${CODE_ALPHABET}]{${FRIEND_CODE_LENGTH}}$`);

const SINGLE_CLIENT_MODES = ['solo', 'daily_solo', 'same_screen'];
const ROUND_DURATIONS = [30, 60, 0];

function randomCode(length, randomInt = crypto.randomInt) {
  let out = '';
  for (let i = 0; i < length; i++) out += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return out;
}

function emptyPlayerStats() {
  return { hexesOccupied: 0, championsPlayed: [], hexesRetaken: 0, largestChain: 0, timeouts: 0, totalTimeSpent: 0 };
}

function freshStats() {
  return { moves: [], playerStats: { 1: emptyPlayerStats(), 2: emptyPlayerStats() } };
}

function freshSoloStats() {
  return { totalPoints: 0, uniqueClaimedCount: 0, mistakeCount: 0 };
}

// Pure room-state factory. Modes: same_screen, online_summoners, friend, solo, daily_solo.
//
// Members (`players`, `spectators`) are keyed by the member key: the guest playerId when the socket has an
// identity (so a reconnect finds the same seat), otherwise the socket id. Each member record is
//   { playerNum?, spectator?, playerId, socketId, connected, graceTimer, reconnectDeadline }
function createRoomState({ code, mode, settings = {}, generateBoard, getDailyDateKey }) {
  const roomMode = mode || 'friend';
  const isDaily = roomMode === 'daily_solo';

  // Daily Solo Challenge has fixed rules: 150 s, Champion Locking ON, Hex Chaining ON.
  let chainingEnabled = settings.chainingEnabled !== undefined ? Boolean(settings.chainingEnabled) : false;
  let championLocking = settings.championLocking !== undefined ? Boolean(settings.championLocking) : true;
  const parsedDuration = parseInt(settings.roundDuration, 10);
  let roundDuration = ROUND_DURATIONS.includes(parsedDuration) ? parsedDuration : 30;

  if (isDaily) {
    chainingEnabled = true;
    championLocking = true;
    roundDuration = 150;
  }

  const boardSeed = isDaily ? getDailyDateKey() : null;

  return {
    code,
    mode: roomMode,
    isDaily,
    players: {},
    spectators: {},
    board: generateBoard(boardSeed),
    currentPlayer: 1, // 1: Blue, 2: Red
    usedChampions: [],
    gameStarted: false,
    ended: false, // a gameOver was sent; moves are refused until a rematch
    gameOverPayload: null,
    roundDuration,
    chainingEnabled,
    championLocking,
    // Turn clock (see rooms/turnTimer.js)
    timer: null,
    turnStartedAt: null,
    turnEndsAt: null,
    paused: false,
    pausedAt: null,
    remainingMs: null,
    rematchVotes: new Set(),
    stats: freshStats(),
    soloStats: freshSoloStats(),
  };
}

function* membersOf(room) {
  for (const [key, member] of Object.entries(room.players)) yield [key, member];
  for (const [key, member] of Object.entries(room.spectators)) yield [key, member];
}

class RoomManager {
  constructor({ engine, maxRooms = Infinity, randomInt = crypto.randomInt }) {
    this.engine = engine;
    this.maxRooms = maxRooms;
    this.randomInt = randomInt;
    this.rooms = new Map();
    this.memberRoom = new Map(); // member key -> room code
  }

  get size() {
    return this.rooms.size;
  }

  isFull() {
    return this.rooms.size >= this.maxRooms;
  }

  has(code) {
    return this.rooms.has(code);
  }

  get(code) {
    return this.rooms.get(code);
  }

  // Unique code; `prefix` (e.g. "SOLO-", "MM-") is added on top of the random part.
  generateCode({ prefix = '', length = FRIEND_CODE_LENGTH } = {}) {
    for (let attempt = 0; attempt < 50; attempt++) {
      const code = prefix + randomCode(length, this.randomInt);
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('Could not allocate a unique room code');
  }

  create({ code, mode, settings }) {
    const room = createRoomState({
      code,
      mode,
      settings,
      generateBoard: this.engine.generateBoard,
      getDailyDateKey: this.engine.getDailyDateKey,
    });
    this.rooms.set(code, room);
    return room;
  }

  destroy(room) {
    if (room.timer) clearTimeout(room.timer);
    room.timer = null;
    for (const [key, member] of membersOf(room)) {
      if (member.graceTimer) clearTimeout(member.graceTimer);
      member.graceTimer = null;
      if (this.memberRoom.get(key) === room.code) this.memberRoom.delete(key);
    }
    this.rooms.delete(room.code);
  }

  bind(key, code) {
    this.memberRoom.set(key, code);
  }

  unbind(key) {
    this.memberRoom.delete(key);
  }

  codeOf(key) {
    return this.memberRoom.get(key) || null;
  }

  roomOf(key) {
    const code = this.memberRoom.get(key);
    return code ? this.rooms.get(code) || null : null;
  }

  // True when nobody is connected and nobody is still within their reconnect grace.
  isAbandoned(room) {
    for (const [, member] of membersOf(room)) {
      if (member.connected !== false || member.graceTimer) return false;
    }
    return true;
  }

  // Remove a member from its room. Destroys the room when nobody can come back to it.
  // Returns { room, empty } or null when the key was not in a room.
  removeMember(key) {
    const room = this.roomOf(key);
    if (!room) return null;
    const member = room.players[key] || room.spectators[key];
    if (member && member.graceTimer) clearTimeout(member.graceTimer);
    delete room.players[key];
    delete room.spectators[key];
    this.memberRoom.delete(key);
    const empty = this.isAbandoned(room);
    if (empty) this.destroy(room);
    return { room, empty };
  }

  closeAll() {
    for (const room of [...this.rooms.values()]) this.destroy(room);
    this.rooms.clear();
    this.memberRoom.clear();
  }
}

module.exports = {
  RoomManager,
  createRoomState,
  randomCode,
  freshStats,
  freshSoloStats,
  CODE_ALPHABET,
  FRIEND_CODE_LENGTH,
  FRIEND_CODE_RE,
  SINGLE_CLIENT_MODES,
  ROUND_DURATIONS,
};
