import { describe, expect, it } from 'vitest';
import type { Card, Suit } from '../cards';
import { cribValue, endSequencePoints, heelsPoints, scoreHand, scorePegging } from './cribbageRules';

const card = (rank: number, suit: Suit = 'clubs'): Card => ({ rank, suit });

describe('cribbage hand scoring', () => {
  it('counts the maximum 29-point hand, including nobs', () => {
    const score = scoreHand([card(5, 'clubs'), card(5, 'diamonds'), card(5, 'hearts'), card(11, 'spades')], card(5, 'spades'));
    expect(score).toEqual({ fifteens: 16, pairs: 12, runs: 0, flush: 0, nobs: 1, total: 29 });
  });

  it('scores each run in a double-double run, plus both pairs', () => {
    const score = scoreHand([card(3, 'clubs'), card(3, 'diamonds'), card(4, 'clubs'), card(4, 'hearts')], card(5, 'spades'));
    expect(score.runs).toBe(12);
    expect(score.pairs).toBe(4);
  });

  it('counts a four-card flush in a hand but only five cards in the crib', () => {
    const hand = [card(1), card(3), card(6), card(9)];
    expect(scoreHand(hand, card(12, 'hearts')).flush).toBe(4);
    expect(scoreHand(hand, card(12, 'hearts'), true).flush).toBe(0);
    expect(scoreHand(hand, card(12), true).flush).toBe(5);
  });

  it('counts only a jack in the hand for nobs, and a starter jack for heels', () => {
    const hand = [card(11, 'hearts'), card(2), card(4), card(8)];
    expect(scoreHand(hand, card(12, 'hearts')).nobs).toBe(1);
    expect(scoreHand(hand, card(11, 'spades')).nobs).toBe(0);
    expect(heelsPoints(card(11))).toBe(2);
    expect(heelsPoints(card(10))).toBe(0);
  });

  it('uses face-card value ten and requires four hand cards', () => {
    expect(cribValue(card(13))).toBe(10);
    expect(cribValue(card(1))).toBe(1);
    expect(() => scoreHand([card(1)], card(2))).toThrow();
  });
});

describe('cribbage pegging', () => {
  it('scores fifteen and consecutive pairs, including three and four of a kind', () => {
    expect(scorePegging([card(5)], card(5, 'diamonds')).pairs).toBe(2);
    const third = scorePegging([card(5), card(5, 'diamonds')], card(5, 'hearts'));
    expect(third).toMatchObject({ count: 15, fifteen: 2, pairs: 6, total: 8 });
    expect(scorePegging([card(5), card(5, 'diamonds'), card(5, 'hearts')], card(5, 'spades')).pairs).toBe(12);
  });

  it('scores the longest consecutive suffix even if cards were played out of order', () => {
    const score = scorePegging([card(8), card(3), card(5)], card(4));
    expect(score.runs).toBe(3);
    expect(scorePegging([card(3), card(5), card(4)], card(6)).runs).toBe(4);
    expect(scorePegging([card(3), card(4), card(4, 'hearts')], card(5)).runs).toBe(0);
  });

  it('scores 31 once, awards one for go or last card below 31, and rejects overshoots', () => {
    const sequence = [card(10), card(10, 'hearts'), card(10, 'spades')];
    const score = scorePegging(sequence, card(1));
    expect(score).toMatchObject({ count: 31, thirtyOne: 2 });
    expect(endSequencePoints([...sequence, card(1)])).toBe(0);
    expect(endSequencePoints([card(10), card(9)])).toBe(1);
    expect(endSequencePoints([])).toBe(0);
    expect(() => scorePegging(sequence, card(2))).toThrow();
  });
});
