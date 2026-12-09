import { describe, expect, it } from 'vitest';
import { applyMove, botMove, canPlay, isNext, isOver, legalMoves, newGame, resolveStuck, type Card, type SpeedState } from './speedRules';

const card = (rank: number, id = rank): Card => ({ id, rank, suit: 0 });

function stateWith(overrides: Partial<SpeedState>): SpeedState {
  return { playerStock: [], playerHand: [], botStock: [], botHand: [], piles: [[card(7)]], spare: [], ...overrides };
}

describe('isNext', () => {
  it('accepts a rank one above or below', () => {
    expect(isNext(6, 7)).toBe(true);
    expect(isNext(8, 7)).toBe(true);
  });

  it('wraps between Ace and King', () => {
    expect(isNext(1, 13)).toBe(true);
    expect(isNext(13, 1)).toBe(true);
  });

  it('rejects the same rank and two apart', () => {
    expect(isNext(7, 7)).toBe(false);
    expect(isNext(5, 7)).toBe(false);
  });
});

describe('canPlay', () => {
  it('checks against the top card of the pile', () => {
    expect(canPlay(card(8), [card(2), card(7)])).toBe(true);
    expect(canPlay(card(2), [card(2), card(7)])).toBe(false);
  });

  it('never plays onto an empty pile', () => {
    expect(canPlay(card(8), [])).toBe(false);
  });
});

describe('newGame', () => {
  it('deals all 52 cards exactly once', () => {
    const state = newGame(() => 0.5);
    const all = [
      ...state.playerStock, ...state.playerHand, ...state.botStock, ...state.botHand,
      ...state.piles.flat(), ...state.spare,
    ];
    expect(all).toHaveLength(52);
    expect(new Set(all.map(c => c.id)).size).toBe(52);
  });

  it('starts each player with a full hand and 15 stock cards', () => {
    const state = newGame(() => 0.5);
    expect(state.playerHand).toHaveLength(4);
    expect(state.botHand).toHaveLength(4);
    expect(state.playerStock).toHaveLength(15);
    expect(state.botStock).toHaveLength(15);
    expect(state.piles).toHaveLength(4);
  });
});

describe('legalMoves and applyMove', () => {
  it('lists every hand card that fits a pile', () => {
    const state = stateWith({ playerHand: [card(6), card(9)], piles: [[card(7)], [card(2)]] });
    expect(legalMoves(state, 'player')).toEqual([{ handIndex: 0, pileIndex: 0 }]);
  });

  it('plays the card and refills the hand from stock', () => {
    const state = stateWith({ playerHand: [card(6, 1), card(9, 2)], playerStock: [card(3, 3)] });
    const next = applyMove(state, 'player', { handIndex: 0, pileIndex: 0 });
    expect(next.piles[0].map(c => c.rank)).toEqual([7, 6]);
    expect(next.playerHand.map(c => c.rank)).toEqual([9, 3]);
    expect(next.playerStock).toHaveLength(0);
  });

  it('ignores an illegal move', () => {
    const state = stateWith({ playerHand: [card(9)] });
    expect(applyMove(state, 'player', { handIndex: 0, pileIndex: 0 })).toBe(state);
  });
});

describe('isOver', () => {
  it('is won when stock and hand are empty', () => {
    const stillPlaying = { playerStock: [card(5)], playerHand: [] };
    expect(isOver(stateWith({ ...stillPlaying, botStock: [card(2)], botHand: [card(3)] }))).toBeNull();
    expect(isOver(stateWith({ ...stillPlaying, botStock: [card(2)], botHand: [] }))).toBeNull();
    expect(isOver(stateWith({ playerStock: [], playerHand: [] }))).toBe('player');
    expect(isOver(stateWith({ playerStock: [card(5)], botStock: [], botHand: [] }))).toBe('bot');
  });
});

describe('resolveStuck', () => {
  it('turns over a spare card as a new pile while any are left', () => {
    const state = stateWith({ spare: [card(4, 9), card(5, 10)] });
    const next = resolveStuck(state);
    expect(next.piles).toHaveLength(2);
    expect(next.piles[1][0].id).toBe(9);
    expect(next.spare.map(c => c.id)).toEqual([10]);
  });

  it('gathers the piles back when no spare cards are left', () => {
    const state = stateWith({ piles: [[card(7, 1)], [card(2, 2)], [card(9, 3)]], spare: [] });
    const next = resolveStuck(state, () => 0.5);
    const cards = [...next.piles.flat(), ...next.spare];
    expect(cards.map(c => c.id).sort()).toEqual([1, 2, 3]);
    expect(next.piles.length).toBeGreaterThan(0);
  });
});

describe('botMove', () => {
  it('returns null when the bot has no legal move', () => {
    expect(botMove(stateWith({ botHand: [card(2)] }))).toBeNull();
  });

  it('picks one of the legal moves', () => {
    const state = stateWith({ botHand: [card(6), card(8)], piles: [[card(7)]] });
    expect(botMove(state, () => 0)).toEqual({ handIndex: 0, pileIndex: 0 });
  });
});
