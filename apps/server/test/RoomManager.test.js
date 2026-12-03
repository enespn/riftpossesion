import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { RoomManager, createRoomState, CODE_ALPHABET, FRIEND_CODE_RE } = require('../src/rooms/RoomManager.js');

const engine = {
  generateBoard: (seed) => [{ id: 'hex_0_0', seed }],
  getDailyDateKey: () => '2026-12-02',
};

function manager(opts = {}) {
  return new RoomManager({ engine, ...opts });
}

describe('createRoomState', () => {
  const make = (mode, settings) =>
    createRoomState({
      code: 'X',
      mode,
      settings,
      generateBoard: engine.generateBoard,
      getDailyDateKey: engine.getDailyDateKey,
    });

  it('defaults to friend mode with sane settings', () => {
    const r = make(undefined, {});
    expect(r.mode).toBe('friend');
    expect(r.chainingEnabled).toBe(false);
    expect(r.championLocking).toBe(true);
    expect(r.roundDuration).toBe(30);
    expect(r.isDaily).toBe(false);
    expect(r.board[0].seed).toBeNull();
  });

  it('forces the daily rules and seeds the board with the UTC date', () => {
    const r = make('daily_solo', { chainingEnabled: false, championLocking: false, roundDuration: 60 });
    expect(r.isDaily).toBe(true);
    expect(r.chainingEnabled).toBe(true);
    expect(r.championLocking).toBe(true);
    expect(r.roundDuration).toBe(150);
    expect(r.board[0].seed).toBe('2026-12-02');
  });

  it('ignores unsupported durations', () => {
    expect(make('solo', { roundDuration: 45 }).roundDuration).toBe(30);
    expect(make('solo', { roundDuration: 0 }).roundDuration).toBe(0);
  });

  it('does not let settings turn a room into a daily room', () => {
    expect(make('solo', { isDaily: true }).isDaily).toBe(false);
  });
});

describe('RoomManager codes', () => {
  it('generates 6-char codes from the unambiguous alphabet', () => {
    const m = manager();
    for (let i = 0; i < 200; i++) {
      const code = m.generateCode();
      expect(code).toMatch(FRIEND_CODE_RE);
      for (const ch of code) expect(CODE_ALPHABET).toContain(ch);
    }
    expect(CODE_ALPHABET).not.toMatch(/[01OI]/);
  });

  it('adds the prefix and avoids collisions', () => {
    // randomInt that always yields the same character: second call must fail after 50 collisions.
    const m = manager({ randomInt: () => 0 });
    const first = m.generateCode({ prefix: 'SOLO-' });
    expect(first).toBe('SOLO-AAAAAA');
    m.create({ code: first, mode: 'solo' });
    expect(() => m.generateCode({ prefix: 'SOLO-' })).toThrow();
  });

  it('retries on collision', () => {
    const seq = [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1];
    let i = 0;
    const m = manager({ randomInt: () => seq[i++ % seq.length] });
    m.create({ code: 'AAAAAA', mode: 'friend' });
    expect(m.generateCode()).toBe('BBBBBB');
  });
});

describe('RoomManager membership', () => {
  it('binds sockets and resolves their room', () => {
    const m = manager();
    const room = m.create({ code: 'ABCDEF', mode: 'friend' });
    room.players.s1 = { playerNum: 1 };
    m.bind('s1', 'ABCDEF');
    expect(m.roomOf('s1')).toBe(room);
    expect(m.codeOf('s1')).toBe('ABCDEF');
    expect(m.roomOf('nobody')).toBeNull();
  });

  it('removes a member and destroys the room only when empty', () => {
    const m = manager();
    const room = m.create({ code: 'ABCDEF', mode: 'friend' });
    room.players.s1 = { playerNum: 1 };
    room.spectators.s2 = { spectator: true };
    m.bind('s1', 'ABCDEF');
    m.bind('s2', 'ABCDEF');

    expect(m.removeMember('s1')).toMatchObject({ empty: false });
    expect(m.has('ABCDEF')).toBe(true);
    expect(m.removeMember('s2')).toMatchObject({ empty: true });
    expect(m.has('ABCDEF')).toBe(false);
    expect(m.removeMember('s2')).toBeNull();
  });

  it('clears the timer when destroying a room', () => {
    const m = manager();
    const room = m.create({ code: 'ABCDEF', mode: 'friend' });
    room.timer = setInterval(() => {}, 1000);
    m.destroy(room);
    expect(room.timer).toBeNull();
    expect(m.size).toBe(0);
  });

  it('reports when the room cap is reached', () => {
    const m = manager({ maxRooms: 1 });
    expect(m.isFull()).toBe(false);
    m.create({ code: 'ABCDEF', mode: 'friend' });
    expect(m.isFull()).toBe(true);
  });
});
