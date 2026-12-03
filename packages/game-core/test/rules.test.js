import { describe, it, expect } from 'vitest';
import { triangular, mistakePenalty, determineWinner, isSoloMode, isSingleClientMode } from '../src/index.js';
import { game, hex, makeState, newStats } from './helpers.js';

// Ahri: Ionia, Mage, Female. "Noxus" does not match Ahri.
// Row of 4 hexes: [0]Ionia - [1]Mage - [2]Noxus - [3]Female   (q = 0..3, r = 0)
const row = (owners = [0, 0, 0, 0]) => [
  hex(0, 0, 'Ionia', owners[0]),
  hex(1, 0, 'Mage', owners[1]),
  hex(2, 0, 'Noxus', owners[2]),
  hex(3, 0, 'Female', owners[3]),
];

describe('scoring helpers', () => {
  it('N hexes -> N(N+1)/2', () => {
    expect([1, 2, 3, 4, 5].map(triangular)).toEqual([1, 3, 6, 10, 15]);
    expect(triangular(37)).toBe(703);
  });
  it('k-th mistake costs k(k+1)/2', () => {
    expect([1, 2, 3, 4].map(mistakePenalty)).toEqual([1, 3, 6, 10]);
  });
  it('winner by majority, 0 on a tie', () => {
    expect(determineWinner(5, 3)).toBe(1);
    expect(determineWinner(3, 5)).toBe(2);
    expect(determineWinner(4, 4)).toBe(0);
  });
  it('mode helpers', () => {
    expect(isSoloMode('solo') && isSoloMode('daily_solo')).toBe(true);
    expect(isSoloMode('same_screen')).toBe(false);
    expect(isSingleClientMode('same_screen')).toBe(true);
    expect(isSingleClientMode('friend')).toBe(false);
  });
});

describe('validateMove', () => {
  it('reports unknown hex and non-neutral target as plain errors', () => {
    const s = makeState(row([2, 0, 0, 0]));
    expect(game.validateMove(s, 'hex_9_9', 'Ahri')).toMatchObject({ ok: false, code: 'HEX_NOT_FOUND', mistake: false });
    expect(game.validateMove(s, 'hex_0_0', 'Ahri')).toMatchObject({
      ok: false,
      code: 'HEX_NOT_NEUTRAL',
      mistake: false,
    });
  });

  it('solo allows targeting an owned hex', () => {
    const s = makeState(row([1, 0, 0, 0]), { mode: 'solo' });
    expect(game.validateMove(s, 'hex_0_0', 'Ahri')).toMatchObject({ ok: true, champName: 'Ahri' });
  });

  it('mistake codes', () => {
    const s = makeState(row(), { championLocking: true, usedChampions: ['Ahri'] });
    expect(game.validateMove(s, 'hex_0_0', 'zzzzzz')).toMatchObject({ code: 'INVALID_CHAMPION', mistake: true });
    expect(game.validateMove(s, 'hex_0_0', 'Ahri')).toMatchObject({ code: 'CHAMPION_LOCKED', champName: 'Ahri' });
    expect(game.validateMove(s, 'hex_2_0', 'Lux')).toMatchObject({ code: 'CRITERIA_MISMATCH', champName: 'Lux' });
    s.championLocking = false;
    expect(game.validateMove(s, 'hex_1_0', 'rhaast')).toMatchObject({ code: 'CRITERIA_MISMATCH', champName: 'Kayn' });
    expect(game.validateMove(s, 'hex_0_0', 'Ahri')).toMatchObject({ ok: true });
  });

  it('solo rejects the same champion twice on one hex (before the lock check)', () => {
    const s = makeState(row(), { mode: 'solo', championLocking: true });
    game.applyMove(s, s.board[0], 'Ahri');
    expect(game.validateMove(s, 'hex_0_0', 'Ahri')).toMatchObject({ code: 'ALREADY_PLAYED_ON_HEX' });
    expect(game.validateMove(s, 'hex_3_0', 'Ahri')).toMatchObject({ code: 'CHAMPION_LOCKED' });
  });
});

describe('applyMove: chaining and claiming', () => {
  it('chaining ON claims the connected matching run, not disconnected matches', () => {
    const s = makeState(row(), { chainingEnabled: true });
    const res = game.applyMove(s, s.board[0], 'Ahri');
    expect(res.stolenHexIds).toEqual(['hex_1_0']);
    expect(s.board.map((h) => h.owner)).toEqual([1, 1, 0, 0]);
    expect(res.moveHexCount).toBe(2);
  });

  it('chaining OFF claims only direct matching neighbours', () => {
    // Ionia(target) - Mage - Female... make a 3-run: [0]Ionia [1]Mage [2]Female
    const board = [hex(0, 0, 'Ionia'), hex(1, 0, 'Mage'), hex(2, 0, 'Female')];
    const off = makeState(board.map((h) => ({ ...h })));
    expect(game.applyMove(off, off.board[0], 'Ahri').stolenHexIds).toEqual(['hex_1_0']);
    expect(off.board.map((h) => h.owner)).toEqual([1, 1, 0]);

    const on = makeState(
      board.map((h) => ({ ...h })),
      { chainingEnabled: true },
    );
    expect(game.applyMove(on, on.board[0], 'Ahri').stolenHexIds).toEqual(['hex_1_0', 'hex_2_0']);
    expect(on.board.map((h) => h.owner)).toEqual([1, 1, 1]);
  });

  it('steals a matching opponent hex through the chain, but the target must be neutral (checked by validateMove)', () => {
    const s = makeState(row([0, 2, 0, 0]), { chainingEnabled: true });
    const res = game.applyMove(s, s.board[0], 'Ahri');
    expect(res.stolenHexIds).toEqual(['hex_1_0']);
    expect(s.board[1].owner).toBe(1);
  });

  it('does not re-claim own hexes in 2-player modes but does in solo', () => {
    const own = () => makeState(row([0, 1, 0, 0]), { chainingEnabled: true });
    const versus = own();
    expect(game.applyMove(versus, versus.board[0], 'Ahri').stolenHexIds).toEqual([]);
    const solo = own();
    solo.mode = 'solo';
    expect(game.applyMove(solo, solo.board[0], 'Ahri').stolenHexIds).toEqual(['hex_1_0']);
  });

  it('records claimedBy / claimedChampions and locks the champion', () => {
    const s = makeState(row(), { championLocking: true });
    game.applyMove(s, s.board[0], 'Ahri');
    expect(s.usedChampions).toEqual(['Ahri']);
    expect(s.board[0]).toMatchObject({ owner: 1, claimedBy: 'Ahri', claimedChampions: ['Ahri'] });
    const s2 = makeState(row(), { championLocking: false });
    game.applyMove(s2, s2.board[0], 'Ahri');
    expect(s2.usedChampions).toEqual([]);
  });
});

describe('applyMove: solo scoring', () => {
  it('awards N(N+1)/2 for a move that takes N hexes', () => {
    const s = makeState([hex(0, 0, 'Ionia'), hex(1, 0, 'Mage'), hex(2, 0, 'Female'), hex(3, 0, 'Noxus')], {
      mode: 'solo',
      chainingEnabled: true,
    });
    const res = game.applyMove(s, s.board[0], 'Ahri', newStats());
    expect(res.moveHexCount).toBe(3);
    expect(res.solo).toMatchObject({ pointsEarned: 6, totalPoints: 6, uniqueClaimed: 3, totalHexes: 4, isOver: false });
    expect(res.solo.hexClaimCounts).toEqual({ hex_0_0: 1, hex_1_0: 1, hex_2_0: 1 });
    const res2 = game.applyMove(s, s.board[3], 'Garen', null);
    expect(res2.solo.pointsEarned).toBe(1);
    expect(res2.solo.totalPoints).toBe(7);
  });

  it('ends when every hex has been captured at least once', () => {
    const s = makeState([hex(0, 0, 'Ionia'), hex(1, 0, 'Mage')], { mode: 'solo', chainingEnabled: true });
    expect(game.applyMove(s, s.board[0], 'Ahri').solo.isOver).toBe(true);
  });

  it('mistakes cost k(k+1)/2 cumulatively', () => {
    const s = makeState(row(), { mode: 'solo' });
    expect(game.registerMistake(s)).toEqual({ mistakeCount: 1, penaltyPoints: 1, totalPoints: -1 });
    expect(game.registerMistake(s)).toEqual({ mistakeCount: 2, penaltyPoints: 3, totalPoints: -4 });
    expect(game.registerMistake(s)).toEqual({ mistakeCount: 3, penaltyPoints: 6, totalPoints: -10 });
  });

  it('registerMistake is a no-op outside solo modes', () => {
    const s = makeState(row());
    expect(game.registerMistake(s)).toBe(null);
    expect(s.soloStats.totalPoints).toBe(0);
  });

  it('updates solo stats', () => {
    const s = makeState(row(), { mode: 'solo', chainingEnabled: true });
    const stats = newStats();
    game.applyMove(s, s.board[0], 'Ahri', stats);
    expect(stats.playerStats[1]).toMatchObject({ championsPlayed: ['Ahri'], largestChain: 2, hexesRetaken: 1 });
    expect(stats.moves).toEqual([
      {
        playerNum: 1,
        champName: 'Ahri',
        primaryHexId: 'hex_0_0',
        stolenHexIds: ['hex_1_0'],
        totalClaimed: 2,
        pointsEarned: 3,
      },
    ]);
  });
});

describe('applyMove: two-player result', () => {
  it('counts hexes, detects the end and the winner', () => {
    const s = makeState([hex(0, 0, 'Ionia'), hex(1, 0, 'Mage', 2), hex(2, 0, 'Noxus', 2)], { chainingEnabled: true });
    const res = game.applyMove(s, s.board[0], 'Ahri', newStats());
    expect(res.versus).toEqual({ p1Count: 2, p2Count: 1, unowned: 0, isOver: true, winner: 1 });
  });

  it('is not over while neutral hexes remain', () => {
    const s = makeState(row());
    const res = game.applyMove(s, s.board[0], 'Ahri');
    expect(res.versus).toMatchObject({ unowned: 2, isOver: false });
  });

  it('player 2 moves are credited to player 2', () => {
    const s = makeState(row(), { currentPlayer: 2 });
    const stats = newStats();
    game.applyMove(s, s.board[0], 'Ahri', stats);
    expect(s.board[0].owner).toBe(2);
    expect(stats.playerStats[2].championsPlayed).toEqual(['Ahri']);
  });
});

describe('findConnectedChain', () => {
  it('returns hex ids in BFS order using board order for neighbours', () => {
    const s = makeState([hex(0, 0, 'Ionia'), hex(1, 0, 'Mage'), hex(2, 0, 'Female')]);
    expect(game.findConnectedChain(s, s.board[0], 'Ahri', 1)).toEqual(['hex_1_0', 'hex_2_0']);
  });
});

describe('calculateOptimalChampions', () => {
  it('sorts by best single-move claim, then board matches, then name', () => {
    const board = game.generateBoard('2026-12-02');
    const list = game.calculateOptimalChampions(board, true);
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1];
      const b = list[i];
      expect(a.maxSingleMoveClaim >= b.maxSingleMoveClaim).toBe(true);
      if (a.maxSingleMoveClaim === b.maxSingleMoveClaim) {
        expect(a.totalBoardMatches >= b.totalBoardMatches).toBe(true);
      }
    }
    const off = game.calculateOptimalChampions(board, false);
    expect(off[0].maxSingleMoveClaim).toBeLessThanOrEqual(list[0].maxSingleMoveClaim + 6);
  });
});
