'use strict';
// zod schemas for every client -> server socket event and for REST bodies/queries.
const { z } = require('zod');
const { FRIEND_CODE_RE } = require('../rooms/RoomManager');

const SOCKET_MODES = ['friend', 'solo', 'daily_solo', 'same_screen'];
const HEX_ID_RE = /^hex_-?\d_-?\d$/;
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
// Control, format (zero-width / bidi overrides) and line/paragraph separator characters.
const FORBIDDEN_NICK_CHARS = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;

function isRealDate(s) {
  const t = Date.parse(`${s}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().startsWith(s);
}

const roundDuration = z.union([z.literal(0), z.literal(30), z.literal(60), z.literal(150)]);
const turnDuration = z.union([z.literal(0), z.literal(30), z.literal(60)]);

const settings = z.object({
  chainingEnabled: z.boolean().optional(),
  championLocking: z.boolean().optional(),
  roundDuration: roundDuration.optional(),
});

const hexId = z.string().max(16).regex(HEX_ID_RE);
const champName = z.string().max(40);

const nickname = z
  .string()
  .trim()
  .min(1)
  .max(16)
  .refine((s) => !FORBIDDEN_NICK_CHARS.test(s));

const socketEvents = {
  findMatch: z.object({ settings: settings.optional() }),
  createRoom: z.object({ settings: settings.optional() }).optional(),
  // roomCode is only meaningful for friend rooms; other modes ignore it (server generates codes).
  joinRoom: z.object({
    roomCode: z.string().max(32).optional(),
    settings: settings.optional(),
    mode: z.enum(SOCKET_MODES),
  }),
  toggleChaining: z.object({ enabled: z.boolean() }),
  toggleChampionLocking: z.object({ enabled: z.boolean() }),
  setRoundDuration: z.object({ duration: turnDuration }),
  submitMove: z.object({ hexId, champName }),
};

const rest = {
  playerCreate: z.object({ nickname: nickname.optional() }),
  playerRename: z.object({ nickname }),
  analyticsHit: z
    .object({
      visitorId: z.string().uuid(),
      sessionId: z.string().uuid(),
      type: z.enum(['start', 'beat', 'end']),
    })
    .strict(),
  leaderboardQuery: z.object({
    date: z
      .string()
      .regex(DATE_KEY_RE)
      .refine(isRealDate) // rejects 2026-13-45, 2026-02-31
      .optional(),
  }),
};

// Normalise a friend room code typed by a user; returns the canonical code or null.
function normalizeFriendCode(raw) {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  return FRIEND_CODE_RE.test(code) ? code : null;
}

module.exports = { socketEvents, rest, normalizeFriendCode, HEX_ID_RE, SOCKET_MODES };
