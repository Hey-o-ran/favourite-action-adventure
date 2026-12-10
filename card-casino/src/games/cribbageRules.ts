import type { Card } from '../cards';

export type HandScore = {
  fifteens: number;
  pairs: number;
  runs: number;
  flush: number;
  nobs: number;
  total: number;
};

export type PegScore = {
  count: number;
  fifteen: number;
  thirtyOne: number;
  pairs: number;
  runs: number;
  total: number;
};

/** Ace is 1; tens and face cards count as 10 for fifteens and the pegging total. */
export const cribValue = (card: Card): number => Math.min(card.rank, 10);

/** Count a four-card hand or crib together with the shared starter. */
export function scoreHand(hand: readonly Card[], starter: Card, isCrib = false): HandScore {
  if (hand.length !== 4) throw new Error('A cribbage hand must contain four cards');
  const cards = [...hand, starter];
  let fifteens = 0;
  for (let mask = 1; mask < 1 << cards.length; mask++) {
    let value = 0;
    for (let i = 0; i < cards.length; i++) if (mask & (1 << i)) value += cribValue(cards[i]);
    if (value === 15) fifteens += 2;
  }

  let pairs = 0;
  for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) {
    if (cards[i].rank === cards[j].rank) pairs += 2;
  }

  const counts = new Map<number, number>();
  for (const card of cards) counts.set(card.rank, (counts.get(card.rank) ?? 0) + 1);
  const ranks = [...counts.keys()].sort((a, b) => a - b);
  let longest = 0;
  let runs = 0;
  for (let start = 0; start < ranks.length; start++) {
    let end = start;
    let multiplicity = counts.get(ranks[start])!;
    while (end + 1 < ranks.length && ranks[end + 1] === ranks[end] + 1) {
      end++;
      multiplicity *= counts.get(ranks[end])!;
    }
    const length = end - start + 1;
    if (length >= 3 && length > longest) {
      longest = length;
      runs = length * multiplicity;
    } else if (length >= 3 && length === longest) {
      runs += length * multiplicity;
    }
    start = end;
  }

  const sameSuit = hand.every(card => card.suit === hand[0].suit);
  const fiveFlush = sameSuit && starter.suit === hand[0].suit;
  const flush = fiveFlush ? 5 : sameSuit && !isCrib ? 4 : 0;
  const nobs = hand.some(card => card.rank === 11 && card.suit === starter.suit) ? 1 : 0;
  return { fifteens, pairs, runs, flush, nobs, total: fifteens + pairs + runs + flush + nobs };
}

/** Score one legal card appended to the current pegging sequence, before go/last-card points. */
export function scorePegging(sequence: readonly Card[], card: Card): PegScore {
  const played = [...sequence, card];
  const count = played.reduce((sum, item) => sum + cribValue(item), 0);
  if (count > 31) throw new Error('A pegging play cannot exceed 31');

  let same = 1;
  for (let i = played.length - 2; i >= 0 && played[i].rank === card.rank; i--) same++;
  const pairs = same * (same - 1);

  let runs = 0;
  for (let length = played.length; length >= 3; length--) {
    const ranks = played.slice(-length).map(item => item.rank);
    const unique = new Set(ranks);
    if (unique.size === length && Math.max(...ranks) - Math.min(...ranks) === length - 1) {
      runs = length;
      break;
    }
  }

  const fifteen = count === 15 ? 2 : 0;
  const thirtyOne = count === 31 ? 2 : 0;
  return { count, fifteen, thirtyOne, pairs, runs, total: fifteen + thirtyOne + pairs + runs };
}

/** At a go or the final card, award one unless the sequence already scored 31. */
export function endSequencePoints(sequence: readonly Card[]): number {
  if (!sequence.length) return 0;
  return sequence.reduce((sum, card) => sum + cribValue(card), 0) === 31 ? 0 : 1;
}

/** The dealer scores two for a Jack turned up as the starter. */
export function heelsPoints(starter: Card): number {
  return starter.rank === 11 ? 2 : 0;
}
