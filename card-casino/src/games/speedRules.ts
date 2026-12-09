/** Speed: both players race to empty their stock by playing hand cards onto the centre piles. */

export type Card = { id: number; rank: number; suit: number }; // rank 1 (Ace) to 13 (King), suit 0 to 3
export type Who = 'player' | 'bot';
export type Move = { handIndex: number; pileIndex: number };

export type SpeedState = {
  playerStock: Card[];
  playerHand: Card[];
  botStock: Card[];
  botHand: Card[];
  piles: Card[][];
  spare: Card[];
};

export const HAND_SIZE = 4;
export const STOCK_SIZE = 15;
export const START_PILES = 4;

export function shuffled<T>(items: readonly T[], random = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Ace and King are next to each other, so the ranks wrap around. */
export function isNext(a: number, b: number): boolean {
  return Math.abs(a - b) === 1 || (a === 1 && b === 13) || (a === 13 && b === 1);
}

export function canPlay(card: Card, pile: readonly Card[]): boolean {
  const top = pile[pile.length - 1];
  return top !== undefined && isNext(card.rank, top.rank);
}

export function newGame(random = Math.random): SpeedState {
  const deck: Card[] = shuffled(
    Array.from({ length: 52 }, (_, id) => ({ id, rank: (id % 13) + 1, suit: Math.floor(id / 13) })),
    random,
  );
  const take = (count: number) => deck.splice(0, count);
  const playerStock = take(STOCK_SIZE);
  const botStock = take(STOCK_SIZE);
  const playerHand = take(HAND_SIZE);
  const botHand = take(HAND_SIZE);
  const piles = Array.from({ length: START_PILES }, () => take(1));
  return { playerStock, playerHand, botStock, botHand, piles, spare: deck };
}

export function legalMoves(state: SpeedState, who: Who): Move[] {
  const hand = who === 'player' ? state.playerHand : state.botHand;
  const moves: Move[] = [];
  hand.forEach((card, handIndex) => {
    state.piles.forEach((pile, pileIndex) => {
      if (canPlay(card, pile)) moves.push({ handIndex, pileIndex });
    });
  });
  return moves;
}

/** Plays a hand card onto a pile, then refills the hand from that player's stock. */
export function applyMove(state: SpeedState, who: Who, move: Move): SpeedState {
  const hand = who === 'player' ? state.playerHand : state.botHand;
  const stock = who === 'player' ? state.playerStock : state.botStock;
  const card = hand[move.handIndex];
  if (!card || !state.piles[move.pileIndex] || !canPlay(card, state.piles[move.pileIndex])) return state;
  const newHand = hand.filter((_, i) => i !== move.handIndex);
  const newStock = [...stock];
  if (newStock.length > 0) newHand.push(newStock.shift() as Card);
  const piles = state.piles.map((pile, i) => (i === move.pileIndex ? [...pile, card] : pile));
  return who === 'player'
    ? { ...state, playerHand: newHand, playerStock: newStock, piles }
    : { ...state, botHand: newHand, botStock: newStock, piles };
}

export function isOver(state: SpeedState): 'player' | 'bot' | null {
  if (state.playerStock.length === 0 && state.playerHand.length === 0) return 'player';
  if (state.botStock.length === 0 && state.botHand.length === 0) return 'bot';
  return null;
}

/** When neither player can play: turn over one spare card as a new pile, or, if none are left, gather the piles back in. */
export function resolveStuck(state: SpeedState, random = Math.random): SpeedState {
  if (state.spare.length > 0) {
    const [top, ...rest] = state.spare;
    return { ...state, spare: rest, piles: [...state.piles, [top]] };
  }
  const gathered = shuffled(state.piles.flat(), random);
  const piles = Array.from({ length: Math.min(START_PILES, gathered.length) }, () => [gathered.shift() as Card]);
  return { ...state, piles, spare: gathered };
}

/** The bot picks a random legal move, so it is not perfect but not easy to predict. */
export function botMove(state: SpeedState, random = Math.random): Move | null {
  const moves = legalMoves(state, 'bot');
  if (moves.length === 0) return null;
  return moves[Math.floor(random() * moves.length)];
}
