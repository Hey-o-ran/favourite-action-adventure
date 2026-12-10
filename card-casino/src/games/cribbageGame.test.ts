import { describe, expect, it } from 'vitest';
import { newDeck, type Card, type Suit } from '../cards';
import { botDiscardIndices, botPeggingIndex, discardToCrib, newCribbageGame, nextCribbageDeal, playableIndices, playPeggingCard, type CribbageGame } from './cribbageGame';

const c = (rank: number, suit: Suit = 'clubs'): Card => ({ rank, suit });

function pegging(overrides: Partial<CribbageGame> = {}): CribbageGame {
  return {
    phase: 'pegging', dealer: 1, turn: 0, scores: [0, 0],
    hands: [[c(1), c(2), c(3), c(4)], [c(6), c(7), c(8), c(9)]],
    remaining: [[c(1)], [c(2)]], crib: [c(10), c(11), c(12), c(13)],
    starter: c(5, 'hearts'), sequence: [], lastPlay: null, countEvents: [], winner: null,
    ...overrides,
  };
}

describe('cribbage deal and crib', () => {
  it('deals six cards each, accepts exactly two distinct discards, and starts with the non-dealer', () => {
    const game = newCribbageGame(newDeck());
    expect(game.hands.map(hand => hand.length)).toEqual([6, 6]);
    expect(discardToCrib(game, [0, 0])).toBeNull();
    expect(discardToCrib(game, [0, 6])).toBeNull();
    const next = discardToCrib(game, [0, 1])!;
    expect(next.phase).toBe('pegging');
    expect(next.hands.map(hand => hand.length)).toEqual([4, 4]);
    expect(next.crib).toHaveLength(4);
    expect(next.turn).toBe(0);
  });

  it('scores heels for a jack starter and can end the game immediately', () => {
    const deck = newDeck();
    [deck[10], deck[12]] = [deck[12], deck[10]];
    const game = { ...newCribbageGame(deck), scores: [0, 119] as [number, number] };
    const next = discardToCrib(game, [0, 1])!;
    expect(next.scores[1]).toBe(121);
    expect(next.phase).toBe('finished');
    expect(next.winner).toBe(1);
  });

  it('chooses discards using the bot hand alone', () => {
    const hand = [c(1), c(5), c(5, 'diamonds'), c(10), c(11), c(13)];
    const indices = botDiscardIndices(hand);
    expect(indices).toHaveLength(2);
    expect(new Set(indices).size).toBe(2);
    expect(indices.every(i => i >= 0 && i < 6)).toBe(true);
  });
});

describe('cribbage pegging and counting', () => {
  it('rejects out-of-turn and over-31 plays, and scores a pair and fifteen together', () => {
    const game = pegging({ sequence: [c(5), c(5, 'diamonds')], remaining: [[c(5, 'hearts')], [c(10)]] });
    expect(playPeggingCard(game, 1, 0)).toBeNull();
    const next = playPeggingCard(game, 0, 0)!;
    expect(next.scores[0]).toBe(8);
    expect(next.turn).toBe(1);
    expect(playPeggingCard(pegging({ sequence: [c(10), c(10, 'diamonds'), c(10, 'hearts')] }), 0, 0)?.lastPlay?.end).toBe('31');
    expect(playPeggingCard(pegging({ sequence: [c(10), c(10, 'diamonds'), c(10, 'hearts')], remaining: [[c(2)], [c(3)]] }), 0, 0)).toBeNull();
  });

  it('skips an opponent who cannot play, then scores exactly 31 without an extra go point', () => {
    const game = pegging({ sequence: [c(10), c(10, 'diamonds')], remaining: [[c(9), c(2)], [c(5)]] });
    const first = playPeggingCard(game, 0, 0)!;
    expect(first.turn).toBe(0);
    expect(first.lastPlay?.skipped).toBe(1);
    const second = playPeggingCard(first, 0, 0)!;
    expect(second.lastPlay).toMatchObject({ end: '31', points: 2 });
    expect(second.sequence).toEqual([]);
    expect(second.turn).toBe(1);
  });

  it('awards one go point and lets the other player lead the reset sequence', () => {
    const game = pegging({ sequence: [c(10), c(10, 'diamonds')], remaining: [[c(9)], [c(3)]] });
    const next = playPeggingCard(game, 0, 0)!;
    expect(next.lastPlay).toMatchObject({ end: 'go', points: 1 });
    expect(next.scores[0]).toBe(1);
    expect(next.sequence).toEqual([]);
    expect(next.turn).toBe(1);
  });

  it('counts the non-dealer first and stops counting once a player reaches 121', () => {
    const game = pegging({
      turn: 1, scores: [120, 0], sequence: [c(10), c(10, 'diamonds'), c(10, 'hearts')],
      remaining: [[], [c(1, 'spades')]],
      hands: [[c(5), c(5, 'diamonds'), c(5, 'hearts'), c(11, 'spades')], [c(6), c(7), c(8), c(9)]],
      starter: c(5, 'spades'),
    });
    const next = playPeggingCard(game, 1, 0)!;
    expect(next.lastPlay).toMatchObject({ end: '31', points: 2 });
    expect(next.scores).toEqual([121, 2]);
    expect(next.countEvents).toHaveLength(1);
    expect(next.countEvents[0]).toMatchObject({ player: 0, kind: 'hand' });
    expect(next.winner).toBe(0);
    expect(nextCribbageDeal(next, newDeck())).toBeNull();
  });

  it('selects bot plays without inspecting the opposing hidden hand', () => {
    const a = pegging({ turn: 1, remaining: [[c(1)], [c(5), c(10)]] });
    const b = { ...a, remaining: [[c(13)], [c(5), c(10)]] as [Card[], Card[]] };
    expect(botPeggingIndex(a)).toBe(botPeggingIndex(b));
  });

  it('plays complete games to 121 using legal choices', () => {
    let seed = 42;
    const deck = () => {
      const cards = newDeck();
      for (let i = cards.length - 1; i > 0; i--) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const j = seed % (i + 1);
        [cards[i], cards[j]] = [cards[j], cards[i]];
      }
      return cards;
    };
    let game = newCribbageGame(deck());
    for (let step = 0; step < 2000 && game.winner === null; step++) {
      if (game.phase === 'discard') game = discardToCrib(game, [0, 1])!;
      else if (game.phase === 'pegging') {
        const index = game.turn === 1 ? botPeggingIndex(game) : playableIndices(game, 0)[0];
        expect(index).not.toBeNull();
        expect(index).not.toBeUndefined();
        game = playPeggingCard(game, game.turn, index!)!;
      } else if (game.phase === 'show') game = nextCribbageDeal(game, deck())!;
      else break;
    }
    expect(game.winner).not.toBeNull();
    expect(Math.max(...game.scores)).toBe(121);
  });
});
