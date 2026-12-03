import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { socketEvents, rest, normalizeFriendCode } = require('../src/socket/validators.js');

const ok = (schema, v) => schema.safeParse(v).success;

describe('submitMove', () => {
  const s = socketEvents.submitMove;
  it('accepts a well-formed move', () => {
    expect(ok(s, { hexId: 'hex_0_-3', champName: 'Ahri' })).toBe(true);
    expect(ok(s, { hexId: 'hex_-3_3', champName: '' })).toBe(true);
    expect(ok(s, { hexId: 'hex_0_0', champName: 'a'.repeat(40) })).toBe(true);
  });
  it('rejects non-string and oversized champion names', () => {
    expect(ok(s, { hexId: 'hex_0_0', champName: 123 })).toBe(false);
    expect(ok(s, { hexId: 'hex_0_0', champName: null })).toBe(false);
    expect(ok(s, { hexId: 'hex_0_0', champName: 'a'.repeat(41) })).toBe(false);
  });
  it('rejects malformed hex ids', () => {
    for (const hexId of ['hex_x', 'hex_0', 'hex_0_0; DROP', 'HEX_0_0', 'hex_10_0', 'hex_0_-', '', 5, null]) {
      expect(ok(s, { hexId, champName: 'Ahri' })).toBe(false);
    }
  });
  it('rejects non-object payloads', () => {
    for (const p of [null, undefined, 'Ahri', 5, [], true]) expect(ok(s, p)).toBe(false);
  });
});

describe('joinRoom / createRoom / findMatch', () => {
  it('accepts every client mode and rejects others (incl. online_summoners)', () => {
    for (const mode of ['friend', 'solo', 'daily_solo', 'same_screen']) {
      expect(ok(socketEvents.joinRoom, { roomCode: 'ABCDEF', mode })).toBe(true);
    }
    for (const mode of ['online_summoners', 'bogus', '', null, undefined]) {
      expect(ok(socketEvents.joinRoom, { roomCode: 'ABCDEF', mode })).toBe(false);
    }
  });
  it('limits the room code length', () => {
    expect(ok(socketEvents.joinRoom, { roomCode: 'x'.repeat(33), mode: 'friend' })).toBe(false);
    expect(ok(socketEvents.joinRoom, { mode: 'solo' })).toBe(true);
  });
  it('validates settings', () => {
    const base = { mode: 'solo' };
    expect(ok(socketEvents.joinRoom, { ...base, settings: { chainingEnabled: true, roundDuration: 150 } })).toBe(true);
    expect(ok(socketEvents.joinRoom, { ...base, settings: { chainingEnabled: 'yes' } })).toBe(false);
    expect(ok(socketEvents.joinRoom, { ...base, settings: { roundDuration: 45 } })).toBe(false);
    expect(ok(socketEvents.findMatch, { settings: { roundDuration: '30' } })).toBe(false);
  });
  it('strips unknown settings keys (e.g. isDaily)', () => {
    const r = socketEvents.joinRoom.parse({ mode: 'solo', settings: { isDaily: true, chainingEnabled: true } });
    expect(r.settings).toEqual({ chainingEnabled: true });
  });
  it('createRoom allows an empty payload', () => {
    expect(ok(socketEvents.createRoom, undefined)).toBe(true);
    expect(ok(socketEvents.createRoom, {})).toBe(true);
    expect(ok(socketEvents.createRoom, { settings: { championLocking: false } })).toBe(true);
    expect(ok(socketEvents.createRoom, 'x')).toBe(false);
  });
});

describe('host settings events', () => {
  it('requires booleans / allowed durations', () => {
    expect(ok(socketEvents.toggleChaining, { enabled: true })).toBe(true);
    expect(ok(socketEvents.toggleChaining, { enabled: 'true' })).toBe(false);
    expect(ok(socketEvents.toggleChampionLocking, { enabled: 1 })).toBe(false);
    for (const duration of [0, 30, 60]) expect(ok(socketEvents.setRoundDuration, { duration })).toBe(true);
    for (const duration of [45, 150, '30', null]) expect(ok(socketEvents.setRoundDuration, { duration })).toBe(false);
  });
});

describe('normalizeFriendCode', () => {
  it('canonicalises valid codes', () => {
    expect(normalizeFriendCode(' abcd23 ')).toBe('ABCD23');
  });
  it('rejects wrong length, ambiguous characters and non-strings', () => {
    for (const c of ['ABCDE', 'ABCDEFG', 'ABCD0E', 'ABCDIE', 'SOLO-ABCDEF', '', 5, null, undefined]) {
      expect(normalizeFriendCode(c)).toBeNull();
    }
  });
});

describe('player nickname schemas', () => {
  const s = rest.playerRename;
  it('trims and accepts valid nicknames; creation may omit it', () => {
    expect(s.parse({ nickname: '  Faker  ' })).toEqual({ nickname: 'Faker' });
    expect(rest.playerCreate.parse({})).toEqual({});
    expect(rest.playerCreate.parse({ nickname: 'Zed' })).toEqual({ nickname: 'Zed' });
  });
  it('rejects bad nicknames', () => {
    for (const nickname of [
      '',
      '   ',
      'a'.repeat(17),
      'bad\u0000name',
      'tab\tname',
      'zero\u200bwidth',
      'rtl\u202eoverride',
      5,
    ]) {
      expect(ok(s, { nickname })).toBe(false);
      expect(ok(rest.playerCreate, { nickname })).toBe(false);
    }
    expect(ok(s, { nickname: 'a'.repeat(16) })).toBe(true);
    expect(ok(s, {})).toBe(false);
  });
});

describe('leaderboardQuery', () => {
  it('accepts only YYYY-MM-DD', () => {
    expect(ok(rest.leaderboardQuery, {})).toBe(true);
    expect(ok(rest.leaderboardQuery, { date: '2026-12-02' })).toBe(true);
    for (const date of ['__proto__', '2026-1-2', 'today', '2026-12-02x']) {
      expect(ok(rest.leaderboardQuery, { date })).toBe(false);
    }
  });
});
