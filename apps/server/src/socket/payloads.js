'use strict';
// Builders for server -> client event payloads. Key order is part of the recorded golden sessions.
const { timingOf } = require('../rooms/timing');

function createPayloads(engine) {
  const { championPool } = engine;

  return {
    // Solo / daily / same-screen session (single client, always player 1).
    initSolo(room) {
      return {
        roomCode: room.code,
        playerNum: 1,
        board: room.board,
        currentPlayer: 1,
        usedChampions: room.usedChampions,
        championPool,
        chainingEnabled: room.chainingEnabled,
        championLocking: room.championLocking,
        roundDuration: room.roundDuration,
        mode: room.mode,
        isDaily: room.isDaily,
        ...timingOf(room),
      };
    },

    // Friend room (player or spectator).
    initFriend(room, playerNum, isSpectator) {
      return {
        roomCode: room.code,
        playerNum,
        isSpectator,
        board: room.board,
        currentPlayer: room.currentPlayer,
        usedChampions: room.usedChampions,
        championPool,
        chainingEnabled: room.chainingEnabled,
        championLocking: room.championLocking,
        roundDuration: room.roundDuration,
        mode: room.mode,
        gameStarted: room.gameStarted || false,
        ...timingOf(room),
      };
    },

    // Online matchmaking.
    initMatch(room, playerNum) {
      return {
        roomCode: room.code,
        playerNum,
        board: room.board,
        currentPlayer: room.currentPlayer,
        usedChampions: room.usedChampions,
        championPool,
        chainingEnabled: room.chainingEnabled,
        championLocking: room.championLocking,
        roundDuration: room.roundDuration,
        mode: room.mode,
        ...timingOf(room),
      };
    },

    // Rematch re-initialisation (player or spectator).
    initRematch(room, isSpectator, playerNum) {
      return {
        roomCode: room.code,
        playerNum: isSpectator ? 0 : playerNum,
        isSpectator,
        board: room.board,
        currentPlayer: room.currentPlayer,
        usedChampions: room.usedChampions,
        championPool,
        chainingEnabled: room.chainingEnabled,
        championLocking: room.championLocking,
        roundDuration: room.roundDuration,
        mode: room.mode,
        isDaily: room.isDaily,
        ...timingOf(room),
      };
    },

    gameStart(room, { withDaily = false } = {}) {
      const payload = {
        currentPlayer: room.currentPlayer,
        chainingEnabled: room.chainingEnabled,
        championLocking: room.championLocking,
        roundDuration: room.roundDuration,
        mode: room.mode,
      };
      if (withDaily) payload.isDaily = room.isDaily;
      return { ...payload, ...timingOf(room) };
    },

    turnPass(room, reason, reasonCode, reasonParams) {
      return { reason, reasonCode, reasonParams: reasonParams || {}, currentPlayer: room.currentPlayer, ...timingOf(room) };
    },

    // Full state for a client that (re)connected to its running room. Sent automatically after the handshake.
    // `opponent*` describe the other seat in 2-player online modes.
    resumeSession(room, member, isSpectator) {
      const board = room.board;
      const claimedChampions = {};
      for (const hex of board)
        if (hex.claimedChampions && hex.claimedChampions.length) claimedChampions[hex.id] = hex.claimedChampions;
      const hexClaimCounts = {};
      for (const id of Object.keys(claimedChampions)) hexClaimCounts[id] = claimedChampions[id].length;

      const p1Score = board.filter((h) => h.owner === 1).length;
      const p2Score = board.filter((h) => h.owner === 2).length;
      const otherSeat = isSpectator ? null : member.playerNum === 1 ? 2 : 1;
      const other = otherSeat && Object.values(room.players).find((p) => p.playerNum === otherSeat);

      return {
        roomCode: room.code,
        playerNum: isSpectator ? 0 : member.playerNum,
        isSpectator,
        board,
        claimedChampions,
        hexClaimCounts,
        currentPlayer: room.currentPlayer,
        usedChampions: room.usedChampions,
        championPool,
        chainingEnabled: room.chainingEnabled,
        championLocking: room.championLocking,
        roundDuration: room.roundDuration,
        mode: room.mode,
        isDaily: room.isDaily,
        gameStarted: room.gameStarted,
        ended: room.ended,
        gameOver: room.ended ? room.gameOverPayload : null,
        p1Score,
        p2Score,
        unowned: board.length - p1Score - p2Score,
        soloStats: room.soloStats,
        soloPoints: room.soloStats.totalPoints,
        stats: room.stats,
        rematchVotes: Array.from(room.rematchVotes),
        rematchNeeded: engine.gameCore.isSingleClientMode(room.mode) ? 1 : 2,
        opponentConnected: other ? other.connected !== false : null,
        opponentReconnectDeadline: other && other.connected === false ? other.reconnectDeadline || null : null,
        ...timingOf(room),
      };
    },

    settingsUpdated(room, message) {
      return {
        chainingEnabled: room.chainingEnabled,
        championLocking: room.championLocking,
        roundDuration: room.roundDuration,
        message,
      };
    },
  };
}

module.exports = { createPayloads };
