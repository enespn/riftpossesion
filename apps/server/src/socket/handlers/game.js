'use strict';
const { freshStats, freshSoloStats } = require('../../rooms/RoomManager');
const { socketEvents } = require('../validators');
const { sendError } = require('../guard');

function registerGameHandlers(socket, ctx, on) {
  const { io, timer, payloads, engine, daily, lifecycle, membership } = ctx;
  const { game, gameCore } = engine;

  function passTurn(room, reason, reasonCode, reasonParams) {
    timer.nextTurn(room);
    io.to(room.code).emit('turnPass', payloads.turnPass(room, reason, reasonCode, reasonParams));
    timer.announce(room);
  }

  on('submitMove', { category: 'submitMove', schema: socketEvents.submitMove }, ({ hexId, champName }) => {
    const found = membership.lookup(socket);
    if (!found || found.isSpectator) return;
    const { room, member: player } = found;

    // Nothing is playable before the game starts or after it ended (including the daily clock running out).
    if (!room.gameStarted) return;
    if (room.ended || (room.isDaily && room.turnEndsAt && Date.now() > room.turnEndsAt)) {
      return sendError(socket, 'GAME_OVER');
    }

    // Online 2-player modes: the socket must be the current player.
    // same_screen / solo: one socket operates the session so turns alternate freely.
    if (!gameCore.isSingleClientMode(room.mode) && player.playerNum !== room.currentPlayer) {
      socket.emit('errorMsg', 'It is not your turn!', 'NOT_YOUR_TURN');
      return;
    }

    const isSolo = gameCore.isSoloMode(room.mode);

    // Rule decisions (target validity, name resolution, locking, criteria) live in @rift/game-core.
    const check = game.validateMove(room, hexId, champName);
    if (!check.ok) {
      if (!check.mistake) {
        socket.emit(
          'errorMsg',
          check.code === 'HEX_NOT_FOUND' ? 'Target hex not found!' : 'Target must be an unclaimed, neutral hex!',
          check.code === 'HEX_NOT_FOUND' ? 'HEX_NOT_FOUND' : 'HEX_NOT_NEUTRAL',
        );
        return;
      }

      let reason;
      if (check.code === 'INVALID_CHAMPION') reason = `Invalid champion! ${isSolo ? 'Try again.' : 'Turn passes.'}`;
      else if (check.code === 'ALREADY_PLAYED_ON_HEX') {
        reason = `${check.champName} was already played on this hex! Use another champion.`;
      } else if (check.code === 'CHAMPION_LOCKED') {
        reason = `Champion was already locked! ${isSolo ? 'Try another.' : 'Turn passes.'}`;
      } else reason = `Criteria mismatch! ${isSolo ? 'Try again.' : 'Turn passes.'}`;

      const penaltyInfo = game.registerMistake(room);
      io.to(room.code).emit('hexVibrate', {
        hexId: check.hex.id,
        reason,
        playerNum: room.currentPlayer,
        penalty: penaltyInfo,
        // Machine-readable rejection code (INVALID_CHAMPION | CHAMPION_LOCKED | ALREADY_PLAYED_ON_HEX | CRITERIA_MISMATCH).
        code: check.code,
        ...(check.code === 'ALREADY_PLAYED_ON_HEX' ? { params: { champName: check.champName } } : {}),
      });
      if (room.dailyRun) daily.noteProgress(room);
      // Solo mode keeps the player on their turn without resetting the timer
      if (!isSolo) {
        passTurn(room, reason, check.code, {
          champName: check.champName || null,
          penalty: penaltyInfo ? penaltyInfo.penaltyPoints : null,
          solo: false,
        });
      }
      return;
    }

    const validKey = check.champName;
    const result = game.applyMove(room, check.hex, validKey, room.stats);
    const stolenHexIds = result.stolenHexIds;

    if (isSolo) {
      const s = result.solo;
      io.to(room.code).emit('moveSuccess', {
        primaryHexId: result.primaryHexId,
        stolenHexIds,
        playerNum: 1,
        champName: validKey,
        mode: 'solo',
        soloPoints: s.totalPoints,
        pointsEarned: s.pointsEarned,
        moveHexCount: result.moveHexCount,
        uniqueClaimed: s.uniqueClaimed,
        totalHexes: s.totalHexes,
        chained: room.chainingEnabled,
        hexClaimCounts: s.hexClaimCounts,
      });

      // Solo game ends when all 37 hexes have been captured at least once
      if (s.isOver) {
        lifecycle.soloComplete(room);
        return;
      }

      if (room.dailyRun) daily.noteProgress(room);
      // The daily clock is the whole run: moves never reset it.
      if (room.mode !== 'daily_solo') timer.restart(room);
      return;
    }

    // Standard 2-player modes (same screen, online summoners, friend)
    const v = result.versus;
    io.to(room.code).emit('moveSuccess', {
      primaryHexId: result.primaryHexId,
      stolenHexIds,
      playerNum: room.currentPlayer,
      champName: validKey,
      p1Score: v.p1Count,
      p2Score: v.p2Count,
      unowned: v.unowned,
      mode: room.mode,
      chained: room.chainingEnabled,
    });

    if (v.isOver) {
      lifecycle.versusOver(room, v);
      return;
    }

    passTurn(room, `${validKey} claimed ${result.moveHexCount} hex(es)!`, 'MOVE_CLAIMED', {
      champName: validKey,
      count: result.moveHexCount,
    });
  });

  // Rematch (online summoners / friend need both players; single-client modes need one vote). Only after a game ended.
  on('requestRematch', { category: 'misc' }, () => {
    const found = membership.lookup(socket);
    if (!found) return;
    const { room, member: playerInfo, isSpectator } = found;
    // One attempt per day: the daily run cannot be replayed (also enforced by UNIQUE(player_id, date)).
    if (room.mode === 'daily_solo') return sendError(socket, 'DAILY_NO_REMATCH');
    if (!room.ended || isSpectator) return;

    room.rematchVotes.add(playerInfo.playerNum);

    io.to(room.code).emit('rematchStatusUpdate', {
      votedPlayerNums: Array.from(room.rematchVotes),
      needed: Object.keys(room.players).length,
      voterNum: playerInfo.playerNum,
    });

    const requiredVotes = gameCore.isSingleClientMode(room.mode) ? 1 : 2;
    if (room.rematchVotes.size < requiredVotes) return;

    timer.stop(room);

    // Fresh board (or the daily seed)
    room.board = engine.generateBoard(room.isDaily ? engine.getDailyDateKey() : null);
    room.currentPlayer = 1;
    room.usedChampions = [];
    room.rematchVotes = new Set();
    room.soloStats = freshSoloStats();
    room.stats = freshStats();
    room.gameStarted = true;
    room.gameStartedAt = Date.now();
    room.matchRecorded = false;
    room.ended = false;
    room.gameOverPayload = null;
    room.turnStartedAt = null;
    timer.begin(room);

    const everyone = { ...room.players, ...room.spectators };
    Object.values(everyone).forEach((data) => {
      if (data.connected === false) return;
      io.to(data.socketId).emit('initSession', payloads.initRematch(room, Boolean(data.spectator), data.playerNum));
    });

    io.to(room.code).emit('gameStart', payloads.gameStart(room));
    timer.announce(room);
  });
}

module.exports = { registerGameHandlers };
