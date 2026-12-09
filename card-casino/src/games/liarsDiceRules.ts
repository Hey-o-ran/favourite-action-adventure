/** Free solo Liar's Dice: each face counts as itself; there are no wild dice. */
export type Bid = { quantity: number; face: number; player: number };
export type Reveal = { bid: Bid; challenger: number; count: number; loser: number; hands: number[][] };
export type DiceMatch = {
  dice: number[][];
  turn: number;
  bid: Bid | null;
  reveal: Reveal | null;
  winner: number | null;
};

const roll = (count: number, random: () => number) =>
  Array.from({ length: count }, () => Math.floor(random() * 6) + 1);

export function newMatch(random: () => number = Math.random): DiceMatch {
  return { dice: [roll(5, random), roll(5, random), roll(5, random)], turn: 0, bid: null, reveal: null, winner: null };
}

function nextPlayer(dice: number[][], current: number): number {
  for (let step = 1; step <= dice.length; step++) {
    const next = (current + step) % dice.length;
    if (dice[next].length) return next;
  }
  return current;
}

export function isLegalBid(state: DiceMatch, quantity: number, face: number): boolean {
  if (state.reveal || state.winner !== null || !state.dice[state.turn]?.length) return false;
  if (!Number.isInteger(quantity) || !Number.isInteger(face) || face < 1 || face > 6) return false;
  const total = state.dice.reduce((sum, dice) => sum + dice.length, 0);
  if (quantity < 1 || quantity > total) return false;
  return !state.bid || quantity > state.bid.quantity || (quantity === state.bid.quantity && face > state.bid.face);
}

export function makeBid(state: DiceMatch, quantity: number, face: number): DiceMatch | null {
  if (!isLegalBid(state, quantity, face)) return null;
  const bid = { quantity, face, player: state.turn };
  return { ...state, bid, turn: nextPlayer(state.dice, state.turn) };
}

export function challenge(state: DiceMatch): DiceMatch | null {
  if (!state.bid || state.reveal || state.winner !== null) return null;
  const count = state.dice.flat().filter(die => die === state.bid!.face).length;
  const loser = count >= state.bid.quantity ? state.turn : state.bid.player;
  const dice = state.dice.map((hand, i) => i === loser ? hand.slice(0, -1) : [...hand]);
  const active = dice.map((hand, i) => hand.length ? i : -1).filter(i => i >= 0);
  return {
    ...state,
    dice,
    reveal: { bid: state.bid, challenger: state.turn, count, loser, hands: state.dice.map(hand => [...hand]) },
    winner: active.length === 1 ? active[0] : null,
  };
}

export function nextRound(state: DiceMatch, random: () => number = Math.random): DiceMatch | null {
  if (!state.reveal || state.winner !== null) return null;
  const dice = state.dice.map(hand => roll(hand.length, random));
  const loser = state.reveal.loser;
  return { dice, turn: dice[loser].length ? loser : nextPlayer(dice, loser), bid: null, reveal: null, winner: null };
}

/** Probability of reaching a bid, based on the bot's own dice and unknown opposing dice only. */
export function bidProbability(ownDice: readonly number[], unknownCount: number, quantity: number, face: number): number {
  const needed = quantity - ownDice.filter(die => die === face).length;
  if (needed <= 0) return 1;
  if (needed > unknownCount) return 0;
  let probability = Math.pow(5 / 6, unknownCount);
  let answer = 0;
  for (let hits = 0; hits <= unknownCount; hits++) {
    if (hits >= needed) answer += probability;
    if (hits < unknownCount) probability *= (unknownCount - hits) / (hits + 1) / 5;
  }
  return answer;
}

export function botAction(state: DiceMatch): { kind: 'challenge' } | { kind: 'bid'; quantity: number; face: number } | null {
  if (state.reveal || state.winner !== null || state.turn === 0 || !state.dice[state.turn]?.length) return null;
  const own = state.dice[state.turn];
  const total = state.dice.reduce((sum, hand) => sum + hand.length, 0);
  const unknown = total - own.length;
  if (state.bid && bidProbability(own, unknown, state.bid.quantity, state.bid.face) < 0.32) return { kind: 'challenge' };
  let best: { quantity: number; face: number; probability: number } | null = null;
  for (let quantity = 1; quantity <= total; quantity++) for (let face = 1; face <= 6; face++) {
    if (!isLegalBid(state, quantity, face)) continue;
    const probability = bidProbability(own, unknown, quantity, face);
    if (!best || probability > best.probability) best = { quantity, face, probability };
  }
  if (!best || (state.bid && best.probability < 0.15)) return state.bid ? { kind: 'challenge' } : null;
  return { kind: 'bid', quantity: best.quantity, face: best.face };
}
