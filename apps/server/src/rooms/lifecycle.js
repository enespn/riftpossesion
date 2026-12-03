'use strict';
// Every way a game can end funnels through here: marks the room ended, stops the clock, emits `gameOver`
// and hands the result to the recorder (daily run / match row, written in the background).
const { shortId } = require('../logger');

function createLifecycle({ io, engine, recorder, timer, logger }) {
  function conclude(room, payload, versus, extra = {}) {
    timer.stop(room);
    room.ended = true;
    room.gameOverPayload = payload;
    io.to(room.code).emit('gameOver', payload);
    logger.info(
      { event: 'game_over', room: room.code, mode: room.mode, winner: payload.winner, ...extra },
      'game over',
    );
    recorder.onGameOver(room, versus);
  }

  const optimal = (room) => engine.calculateOptimalChampions(room.board, room.chainingEnabled);

  // Solo: all 37 hexes captured at least once.
  function soloComplete(room) {
    timer.stop(room);
    timer.account(room, 1);
    if (room.stats) room.stats.playerStats[1].hexesOccupied = room.soloStats.uniqueClaimedCount || 0;
    conclude(room, {
      winner: 1,
      mode: room.mode,
      soloPoints: room.soloStats.totalPoints,
      message: `CONGRATULATIONS! ALL 37 HEXES CAPTURED! FINAL SCORE: ${room.soloStats.totalPoints} POINTS!`,
      messageCode: 'SOLO_ALL_CAPTURED',
      messageParams: { score: room.soloStats.totalPoints },
      chainingEnabled: room.chainingEnabled,
      championLocking: room.championLocking,
      stats: room.stats,
      optimalChampions: optimal(room),
    });
  }

  // Daily: the 150 s clock ran out.
  function dailyTimeUp(room) {
    if (room.ended) return;
    timer.account(room, 1);
    if (room.stats) room.stats.playerStats[1].hexesOccupied = room.soloStats.uniqueClaimedCount || 0;
    conclude(room, {
      winner: 1,
      mode: 'daily_solo',
      soloPoints: room.soloStats.totalPoints,
      message: `TIME'S UP! (2m 30s) FINAL SCORE: ${room.soloStats.totalPoints} POINTS!`,
      messageCode: 'SOLO_TIME_UP',
      messageParams: { score: room.soloStats.totalPoints, duration: 150 },
      chainingEnabled: room.chainingEnabled,
      championLocking: room.championLocking,
      stats: room.stats,
      optimalChampions: optimal(room),
    });
  }

  // 2-player modes: no neutral hex left. `v` is the versus result of applyMove.
  function versusOver(room, v) {
    timer.stop(room);
    if (room.stats) {
      timer.account(room, room.currentPlayer);
      room.stats.playerStats[1].hexesOccupied = v.p1Count;
      room.stats.playerStats[2].hexesOccupied = v.p2Count;
    }
    conclude(
      room,
      {
        winner: v.winner,
        p1Score: v.p1Count,
        p2Score: v.p2Count,
        mode: room.mode,
        chainingEnabled: room.chainingEnabled,
        championLocking: room.championLocking,
        stats: room.stats,
        optimalChampions: optimal(room),
      },
      { winner: v.winner, p1Score: v.p1Count, p2Score: v.p2Count },
    );
  }

  // The player in seat `forfeitedPlayerNum` lost: the opponent wins. `cause` is 'disconnect' (grace ran out)
  // or 'left' (the player chose to leave).
  function forfeit(room, forfeitedPlayerNum, cause = 'disconnect') {
    if (room.ended) return;
    const winner = forfeitedPlayerNum === 1 ? 2 : 1;
    const p1Count = room.board.filter((h) => h.owner === 1).length;
    const p2Count = room.board.filter((h) => h.owner === 2).length;
    timer.stop(room);
    if (room.stats) {
      room.stats.playerStats[1].hexesOccupied = p1Count;
      room.stats.playerStats[2].hexesOccupied = p2Count;
    }
    const forfeited = Object.values(room.players).find((p) => p.playerNum === forfeitedPlayerNum);
    conclude(
      room,
      {
        winner,
        p1Score: p1Count,
        p2Score: p2Count,
        mode: room.mode,
        chainingEnabled: room.chainingEnabled,
        championLocking: room.championLocking,
        stats: room.stats,
        optimalChampions: optimal(room),
        reason: 'forfeit',
        forfeitedPlayerNum,
        forfeitCause: cause,
      },
      { winner, p1Score: p1Count, p2Score: p2Count },
      { reason: 'forfeit', forfeitCause: cause, forfeitedPlayerNum, player: shortId(forfeited && forfeited.playerId) },
    );
  }

  return { soloComplete, dailyTimeUp, versusOver, forfeit };
}

module.exports = { createLifecycle };
