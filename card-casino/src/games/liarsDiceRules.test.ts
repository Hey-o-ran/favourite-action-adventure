import { describe, expect, it } from 'vitest';
import { bidProbability, botAction, challenge, isLegalBid, makeBid, newMatch, nextRound, type DiceMatch } from './liarsDiceRules';

function state(): DiceMatch {
  return { dice: [[2, 2], [2, 3], [4, 5]], turn: 0, bid: null, reveal: null, winner: null };
}

describe('Liar dice rules', () => {
  it('starts three players with five dice each', () => {
    const game = newMatch(() => 0);
    expect(game.dice).toEqual([[1, 1, 1, 1, 1], [1, 1, 1, 1, 1], [1, 1, 1, 1, 1]]);
    expect(game.turn).toBe(0);
  });

  it('requires a higher quantity or a higher face at the same quantity', () => {
    const after = makeBid(state(), 2, 3)!;
    expect(after.turn).toBe(1);
    expect(isLegalBid(after, 2, 3)).toBe(false);
    expect(isLegalBid(after, 2, 2)).toBe(false);
    expect(isLegalBid(after, 2, 4)).toBe(true);
    expect(isLegalBid(after, 3, 1)).toBe(true);
    expect(isLegalBid(after, 7, 1)).toBe(false);
    expect(makeBid(after, 1.5, 3)).toBeNull();
  });

  it('makes the challenger lose a die when the bid is true, preserving the revealed dice', () => {
    const result = challenge(makeBid(state(), 3, 2)!)!;
    expect(result.reveal).toMatchObject({ count: 3, loser: 1, challenger: 1 });
    expect(result.reveal!.hands[1]).toEqual([2, 3]);
    expect(result.dice[1]).toHaveLength(1);
    expect(makeBid(result, 4, 2)).toBeNull();
    const next = nextRound(result, () => 0.99)!;
    expect(next.turn).toBe(1);
    expect(next.dice[1]).toEqual([6]);
    expect(next.bid).toBeNull();
  });

  it('makes the bidder lose on a false bid and skips an eliminated player', () => {
    const start = { ...state(), dice: [[2], [3], [4]], turn: 0 };
    const result = challenge(makeBid(start, 2, 2)!)!;
    expect(result.reveal?.loser).toBe(0);
    expect(result.dice[0]).toHaveLength(0);
    expect(nextRound(result, () => 0)!.turn).toBe(1);
  });

  it('ends when only one player retains dice', () => {
    const start = { ...state(), dice: [[2], [3], []], turn: 0 };
    const result = challenge(makeBid(start, 2, 2)!)!;
    expect(result.winner).toBe(1);
    expect(nextRound(result)).toBeNull();
  });

  it('calculates probabilities using only known own dice and chooses legal bot actions', () => {
    expect(bidProbability([2], 1, 2, 2)).toBeCloseTo(1 / 6);
    const game = makeBid(state(), 2, 2)!;
    const action = botAction(game)!;
    if (action.kind === 'bid') expect(isLegalBid(game, action.quantity, action.face)).toBe(true);
    else expect(game.bid).not.toBeNull();
    expect(botAction(state())).toBeNull();
  });
});
