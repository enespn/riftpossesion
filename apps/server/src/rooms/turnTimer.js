'use strict';
// Per-room turn clock. One setTimeout per room (armed only while a limited turn is running); there is no
// per-second broadcast: clients receive `turnEndsAt` and count down themselves.
//
//   start(room)     fresh game / rematch: first turn begins and is announced
//   restart(room)   same player, new clock (solo modes after a move or a timeout)
//   nextTurn(room)  hand the turn to the other player and begin their clock (caller emits turnPass, then announce)
//   announce(room)  emit `turnTimer` to the room
//   pause/resume    freeze/unfreeze the running turn (the player whose turn it is lost the connection)
//   stop(room)      game over / room closing
const { timingOf } = require('./timing');

function createTurnTimer({ io, engine, logger, onDailyExpired = () => {}, now = () => Date.now() }) {
  const { isSingleClientMode } = engine.gameCore;

  function clear(room) {
    if (room.timer) clearTimeout(room.timer);
    room.timer = null;
  }

  function schedule(room, ms) {
    clear(room);
    room.timer = setTimeout(() => expire(room), ms);
    if (room.timer.unref) room.timer.unref();
  }

  // Is the seat whose clock would run right now currently without a connection?
  // The daily run is never paused: its 150 s are the player's own budget.
  function seatIsAway(room) {
    if (room.isDaily) return false;
    const seat = isSingleClientMode(room.mode) ? 1 : room.currentPlayer;
    const member = Object.values(room.players).find((p) => p.playerNum === seat);
    return Boolean(member && member.connected === false);
  }

  // Adds the time spent on the running turn to a player's statistics (paused time is excluded).
  function account(room, playerNum = room.currentPlayer) {
    if (!room.turnStartedAt || !room.stats || !room.stats.playerStats[playerNum]) return;
    const until = room.paused && room.pausedAt ? room.pausedAt : now();
    room.stats.playerStats[playerNum].totalTimeSpent += Math.max(0, Math.round((until - room.turnStartedAt) / 1000));
  }

  // Starts a clock for room.currentPlayer. Does not announce.
  function begin(room) {
    clear(room);
    const t = now();
    const limited = room.roundDuration > 0;
    room.turnStartedAt = t;
    room.pausedAt = null;
    if (seatIsAway(room)) {
      room.paused = true;
      room.pausedAt = t;
      room.remainingMs = limited ? room.roundDuration * 1000 : null;
      room.turnEndsAt = null;
      return;
    }
    room.paused = false;
    room.remainingMs = null;
    room.turnEndsAt = limited ? t + room.roundDuration * 1000 : null;
    if (limited) schedule(room, room.roundDuration * 1000);
  }

  function announce(room) {
    io.to(room.code).emit('turnTimer', { currentPlayer: room.currentPlayer, ...timingOf(room, now()) });
  }

  function start(room) {
    room.turnStartedAt = null;
    begin(room);
    announce(room);
  }

  function restart(room) {
    account(room);
    begin(room);
    announce(room);
  }

  function nextTurn(room) {
    account(room);
    room.currentPlayer = room.currentPlayer === 1 ? 2 : 1;
    begin(room);
  }

  function stop(room) {
    clear(room);
    room.turnEndsAt = null;
    room.paused = false;
    room.remainingMs = null;
  }

  function pause(room) {
    if (room.paused || room.ended || !room.gameStarted || room.isDaily) return false;
    const t = now();
    room.paused = true;
    room.pausedAt = t;
    room.remainingMs = room.turnEndsAt ? Math.max(0, room.turnEndsAt - t) : null;
    room.turnEndsAt = null;
    clear(room);
    announce(room);
    return true;
  }

  // `announce: false` lets the caller build its own payload first and announce afterwards.
  function resume(room, { announce: doAnnounce = true } = {}) {
    if (!room.paused || room.ended) return false;
    const t = now();
    if (room.turnStartedAt && room.pausedAt) room.turnStartedAt += t - room.pausedAt;
    room.paused = false;
    room.pausedAt = null;
    if (room.remainingMs !== null && room.remainingMs !== undefined) {
      room.turnEndsAt = t + room.remainingMs;
      schedule(room, room.remainingMs);
    }
    room.remainingMs = null;
    if (doAnnounce) announce(room);
    return true;
  }

  // Turn (or daily run) time is up.
  function expire(room) {
    room.timer = null;
    if (!room.gameStarted || room.ended || room.paused) return;
    try {
      if (room.mode === 'daily_solo') {
        // The whole daily run lasts 150 s; when the clock expires the run concludes and registers its score.
        onDailyExpired(room);
        return;
      }

      if (room.mode === 'solo') {
        account(room);
        begin(room);
        io.to(room.code).emit('turnPass', {
          reason: `Timer expired! Turn reset.`,
          reasonCode: 'TIMER_EXPIRED_RESET',
          reasonParams: {},
          currentPlayer: 1,
          ...timingOf(room, now()),
        });
        announce(room);
        return;
      }

      const timedOutPlayer = room.currentPlayer;
      if (room.stats && room.stats.playerStats[timedOutPlayer]) room.stats.playerStats[timedOutPlayer].timeouts++;
      nextTurn(room);
      io.to(room.code).emit('turnPass', {
        reason: `Player ${timedOutPlayer} ran out of time! Turn passed.`,
        reasonCode: 'TIMER_EXPIRED_PASS',
        reasonParams: { playerNum: timedOutPlayer },
        currentPlayer: room.currentPlayer,
        ...timingOf(room, now()),
      });
      announce(room);
    } catch (err) {
      logger.error({ event: 'turn_expire_failed', err: err && err.message }, 'turn expiry failed');
    }
  }

  return { start, restart, nextTurn, begin, announce, stop, pause, resume, expire, account };
}

module.exports = { createTurnTimer };
