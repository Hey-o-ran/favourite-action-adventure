import { newDeck, shuffle, type Card } from '../cards';
import { cribValue, endSequencePoints, heelsPoints, scoreHand, scorePegging, type HandScore } from './cribbageRules';

export type Player = 0 | 1;
export type CountEvent = { player: Player; kind: 'hand' | 'crib'; score: HandScore };
export type PegEvent = { player: Player; card: Card; points: number; end: 'go' | 'last' | '31' | null; skipped: Player | null };
export type CribbageGame = {
  phase: 'discard' | 'pegging' | 'show' | 'finished';
  dealer: Player;
  turn: Player;
  scores: [number, number];
  hands: [Card[], Card[]];
  remaining: [Card[], Card[]];
  crib: Card[];
  starter: Card;
  sequence: Card[];
  lastPlay: PegEvent | null;
  countEvents: CountEvent[];
  winner: Player | null;
};

const other = (player: Player): Player => player === 0 ? 1 : 0;
const cardId = (card: Card) => `${card.rank}-${card.suit}`;
const award = (scores: [number, number], player: Player, points: number): [number, number] => {
  const next: [number, number] = [...scores];
  next[player] = Math.min(121, next[player] + points);
  return next;
};
const winnerOf = (scores: [number, number]): Player | null =>
  scores[0] >= 121 ? 0 : scores[1] >= 121 ? 1 : null;

function deal(dealer: Player, scores: [number, number], deck: readonly Card[]): CribbageGame {
  if (deck.length < 13 || new Set(deck.map(cardId)).size !== deck.length) throw new Error('A deal needs distinct cards');
  const hands: [Card[], Card[]] = [[], []];
  for (let i = 0; i < 12; i++) hands[i % 2].push(deck[i]);
  return {
    phase: 'discard', dealer, turn: 0, scores: [...scores], hands,
    remaining: [[], []], crib: [], starter: deck[12], sequence: [], lastPlay: null,
    countEvents: [], winner: null,
  };
}

export function newCribbageGame(deck: readonly Card[] = shuffle(newDeck())): CribbageGame {
  return deal(1, [0, 0], deck);
}

/** Bot keeps the four cards with the best average hand score over unseen starters. */
export function botDiscardIndices(hand: readonly Card[]): [number, number] {
  if (hand.length !== 6) throw new Error('The bot needs six cards');
  const own = new Set(hand.map(cardId));
  const possibleStarters = newDeck().filter(card => !own.has(cardId(card)));
  let best: [number, number] = [0, 1];
  let bestValue = -1;
  for (let first = 0; first < 6; first++) for (let second = first + 1; second < 6; second++) {
    const keep = hand.filter((_, i) => i !== first && i !== second);
    const value = possibleStarters.reduce((sum, starter) => sum + scoreHand(keep, starter).total, 0);
    if (value > bestValue) { bestValue = value; best = [first, second]; }
  }
  return best;
}

export function discardToCrib(game: CribbageGame, chosen: readonly number[]): CribbageGame | null {
  if (game.phase !== 'discard' || chosen.length !== 2 || new Set(chosen).size !== 2 ||
      chosen.some(i => !Number.isInteger(i) || i < 0 || i >= game.hands[0].length)) return null;
  const bot = botDiscardIndices(game.hands[1]);
  const selected = [new Set(chosen), new Set(bot)];
  const crib = game.hands.flatMap((hand, player) => hand.filter((_, i) => selected[player].has(i)));
  const hands: [Card[], Card[]] = [
    game.hands[0].filter((_, i) => !selected[0].has(i)),
    game.hands[1].filter((_, i) => !selected[1].has(i)),
  ];
  const scores = award(game.scores, game.dealer, heelsPoints(game.starter));
  const winner = winnerOf(scores);
  return { ...game, phase: winner === null ? 'pegging' : 'finished', hands, remaining: [[...hands[0]], [...hands[1]]],
    crib, scores, winner, turn: other(game.dealer) };
}

export function playableIndices(game: CribbageGame, player: Player): number[] {
  if (game.phase !== 'pegging' || game.winner !== null) return [];
  const count = game.sequence.reduce((sum, card) => sum + cribValue(card), 0);
  return game.remaining[player].flatMap((card, i) => count + cribValue(card) <= 31 ? [i] : []);
}

function countHands(game: CribbageGame): CribbageGame {
  let scores: [number, number] = [...game.scores];
  const events: CountEvent[] = [];
  const nonDealer = other(game.dealer);
  const order: { player: Player; kind: 'hand' | 'crib'; cards: Card[] }[] = [
    { player: nonDealer, kind: 'hand', cards: game.hands[nonDealer] },
    { player: game.dealer, kind: 'hand', cards: game.hands[game.dealer] },
    { player: game.dealer, kind: 'crib', cards: game.crib },
  ];
  for (const item of order) {
    if (winnerOf(scores) !== null) break;
    const score = scoreHand(item.cards, game.starter, item.kind === 'crib');
    events.push({ player: item.player, kind: item.kind, score });
    scores = award(scores, item.player, score.total);
  }
  return { ...game, phase: 'show', scores, countEvents: events, winner: winnerOf(scores) };
}

/** Play one card; forced go and sequence reset are handled automatically. */
export function playPeggingCard(game: CribbageGame, player: Player, index: number): CribbageGame | null {
  if (game.phase !== 'pegging' || game.turn !== player || !playableIndices(game, player).includes(index)) return null;
  const card = game.remaining[player][index];
  const score = scorePegging(game.sequence, card);
  const remaining: [Card[], Card[]] = [
    game.remaining[0].filter((_, i) => player !== 0 || i !== index),
    game.remaining[1].filter((_, i) => player !== 1 || i !== index),
  ];
  let scores = award(game.scores, player, score.total);
  let next: CribbageGame = { ...game, scores, remaining, sequence: [...game.sequence, card],
    lastPlay: { player, card, points: score.total, end: null, skipped: null }, winner: winnerOf(scores) };
  if (next.winner !== null) return { ...next, phase: 'finished' };

  if (score.count === 31) {
    next = { ...next, sequence: [], lastPlay: { ...next.lastPlay!, end: '31' } };
    if (!remaining[0].length && !remaining[1].length) return countHands(next);
    return { ...next, turn: remaining[other(player)].length ? other(player) : player };
  }

  const opponent = other(player);
  if (playableIndices(next, opponent).length) return { ...next, turn: opponent };
  if (playableIndices(next, player).length) return { ...next, turn: player, lastPlay: { ...next.lastPlay!, skipped: opponent } };

  const last = !remaining[0].length && !remaining[1].length;
  const extra = endSequencePoints(next.sequence);
  scores = award(next.scores, player, extra);
  next = { ...next, scores, sequence: [], winner: winnerOf(scores),
    lastPlay: { ...next.lastPlay!, points: next.lastPlay!.points + extra, end: last ? 'last' : 'go' } };
  if (next.winner !== null) return { ...next, phase: 'finished' };
  if (last) return countHands(next);
  return { ...next, turn: remaining[opponent].length ? opponent : player };
}

/** Pick a legal bot card using only its hand and the public pegging sequence. */
export function botPeggingIndex(game: CribbageGame): number | null {
  if (game.turn !== 1) return null;
  const legal = playableIndices(game, 1);
  if (!legal.length) return null;
  return legal.reduce((best, index) => {
    const a = scorePegging(game.sequence, game.remaining[1][index]).total;
    const b = scorePegging(game.sequence, game.remaining[1][best]).total;
    return a > b || (a === b && cribValue(game.remaining[1][index]) < cribValue(game.remaining[1][best])) ? index : best;
  });
}

export function nextCribbageDeal(game: CribbageGame, deck: readonly Card[] = shuffle(newDeck())): CribbageGame | null {
  if (game.phase !== 'show' || game.winner !== null) return null;
  return deal(other(game.dealer), game.scores, deck);
}
