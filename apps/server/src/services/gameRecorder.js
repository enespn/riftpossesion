'use strict';
// Single hook for "a game just ended": persists the daily run or the 2-player match.
// Always called AFTER the gameOver emit; database failures are logged and never reach the game.

const MATCH_MODES = ['same_screen', 'friend', 'online_summoners'];

function createGameRecorder({ repo, daily, logger, now = () => Date.now() }) {
  const pending = new Set();

  function recordMatch(room, versus) {
    if (room.matchRecorded) return Promise.resolve();
    room.matchRecorded = true;
    const idOf = (n) => {
      const p = Object.values(room.players).find((x) => x.playerNum === n);
      return (p && p.playerId) || null;
    };
    const task = repo
      .recordMatch({
        mode: room.mode,
        roomCode: room.code,
        settings: {
          chainingEnabled: room.chainingEnabled,
          championLocking: room.championLocking,
          roundDuration: room.roundDuration,
        },
        p1PlayerId: idOf(1),
        p2PlayerId: idOf(2),
        winner: versus.winner,
        p1Score: versus.p1Score,
        p2Score: versus.p2Score,
        moves: room.stats ? room.stats.moves : [],
        startedAt: new Date(room.gameStartedAt || now()),
        endedAt: new Date(now()),
      })
      .catch((err) => logger.error({ event: 'match_save_failed', err: err && err.message }, 'failed to save match'));
    pending.add(task);
    task.finally(() => pending.delete(task));
    return task;
  }

  return {
    // `versus` = { winner, p1Score, p2Score } for 2-player modes.
    onGameOver(room, versus) {
      try {
        if (room.mode === 'daily_solo') return daily.finishRoom(room);
        if (MATCH_MODES.includes(room.mode) && versus) return recordMatch(room, versus);
      } catch (err) {
        logger.error({ event: 'recorder_failed', err: err && err.message }, 'game recorder failed');
      }
      return Promise.resolve();
    },
    drain: () => Promise.allSettled([...pending]),
  };
}

module.exports = { createGameRecorder, MATCH_MODES };
