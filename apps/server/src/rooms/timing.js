'use strict';

// Turn timing fields shared by `turnTimer`, `gameStart`, `turnPass`, `initSession` and `resumeSession`.
//   turnEndsAt     epoch ms the turn expires; null when unlimited, paused or not started
//   turnStartedAt  epoch ms the turn began (pauses are excluded); null before the game starts
//   totalDuration  seconds per turn (daily: whole run); 0 = unlimited
//   paused         the clock is stopped (the player whose turn it is has lost the connection)
//   remainingMs    ms left while paused (null otherwise / when unlimited)
//   serverNow      server clock, lets the client correct its clock offset
function timingOf(room, now = Date.now()) {
  return {
    turnEndsAt: room.turnEndsAt || null,
    turnStartedAt: room.turnStartedAt || null,
    totalDuration: room.roundDuration,
    paused: Boolean(room.paused),
    remainingMs: room.paused && room.remainingMs !== undefined ? room.remainingMs : null,
    serverNow: now,
  };
}

module.exports = { timingOf };
