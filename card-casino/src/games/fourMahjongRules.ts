import { shuffled } from './mahjongRules';

/**
 * Four-player Mahjong with the basic winning hand: four sets and a pair. No flowers, no scoring and no special hands.
 *
 * A face is 0-33: characters 1-9, dots 1-9, bamboo 1-9, then East, South, West, North, and the red, green and white
 * dragons. There are four of each, so 136 tiles. Seat 0 is the player; play goes 0, 1, 2, 3.
 */
export type Face = number;
export type Seat = number;
export const FACES = 34;
export const SEATS = 4;
export const FIRST_HONOUR = 27;

export type Meld = { kind: 'chow' | 'pung' | 'kong'; faces: Face[]; concealed?: boolean };
/** What a player can do with the tile just discarded. A chow names its lowest tile. */
export type Claim = { kind: 'win' | 'kong' | 'pung' } | { kind: 'chow'; low: Face };

export interface Table {
  /** Tiles held, sorted, without the melds on the table. */
  hands: Face[][];
  melds: Meld[][];
  discards: Face[][];
  wall: Face[];
  dealer: Seat;
  turn: Seat;
  /** draw: `turn` must draw. discard: `turn` must discard. claim: the others may take `last`. */
  phase: 'draw' | 'discard' | 'claim' | 'over';
  /** The tile `turn` has just drawn. Left out after a chow or pung, when nothing was drawn. */
  drawn?: Face;
  last?: { by: Seat; face: Face };
  /** Left out when the wall ran out and nobody won. `from` is the seat whose discard was taken. */
  result?: { winner: Seat; from?: Seat };
}

const sorted = (faces: readonly Face[]) => [...faces].sort((a, b) => a - b);
export const countOf = (hand: readonly Face[], face: Face) => hand.filter((f) => f === face).length;
const without = (hand: readonly Face[], remove: readonly Face[]): Face[] => {
  const left = [...hand];
  for (const face of remove) {
    const i = left.indexOf(face);
    if (i < 0) throw new Error('That tile is not in the hand');
    left.splice(i, 1);
  }
  return left;
};
const replace = <T,>(list: readonly T[], i: number, value: T) => list.map((item, j) => (j === i ? value : item));
export const nextSeat = (seat: Seat): Seat => (seat + 1) % SEATS;

/** Whether `low`, `low + 1` and `low + 2` are three tiles of one suit. */
export const isRun = (low: Face) => low >= 0 && low < FIRST_HONOUR && low % 9 <= 6;

export function tally(hand: readonly Face[]): number[] {
  const counts = new Array<number>(FACES).fill(0);
  for (const face of hand) counts[face]++;
  return counts;
}

function allSets(counts: number[], from = 0): boolean {
  let face = from;
  while (face < FACES && counts[face] === 0) face++;
  if (face === FACES) return true;
  if (counts[face] >= 3) {
    counts[face] -= 3;
    const ok = allSets(counts, face);
    counts[face] += 3;
    if (ok) return true;
  }
  if (isRun(face) && counts[face + 1] > 0 && counts[face + 2] > 0) {
    for (let i = 0; i < 3; i++) counts[face + i]--;
    const ok = allSets(counts, face);
    for (let i = 0; i < 3; i++) counts[face + i]++;
    if (ok) return true;
  }
  return false;
}

/** Whether the tiles held are some number of sets and one pair. Melds on the table are already sets, so leave them out. */
export function isWinning(hand: readonly Face[]): boolean {
  if (hand.length % 3 !== 2) return false;
  const counts = tally(hand);
  for (let face = 0; face < FACES; face++) {
    if (counts[face] < 2) continue;
    counts[face] -= 2;
    const ok = allSets(counts);
    counts[face] += 2;
    if (ok) return true;
  }
  return false;
}

/** Deals 13 tiles each. The dealer draws first. */
export function newTable(dealer: Seat = 0, random = Math.random): Table {
  const wall = shuffled(Array.from({ length: FACES * 4 }, (_, i) => i % FACES), random);
  return {
    hands: Array.from({ length: SEATS }, () => sorted(wall.splice(0, 13))),
    melds: [[], [], [], []],
    discards: [[], [], [], []],
    wall, dealer, turn: dealer, phase: 'draw',
  };
}

/** `turn` takes the next tile. With no tiles left, the hand ends with no winner. */
export function draw(table: Table): Table {
  if (table.phase !== 'draw') return table;
  if (table.wall.length === 0) return { ...table, phase: 'over', drawn: undefined };
  const [face, ...wall] = table.wall;
  return { ...table, wall, drawn: face, phase: 'discard', hands: replace(table.hands, table.turn, sorted([...table.hands[table.turn], face])) };
}

export function discard(table: Table, face: Face): Table {
  if (table.phase !== 'discard' || !table.hands[table.turn].includes(face)) return table;
  const by = table.turn;
  return {
    ...table, phase: 'claim', drawn: undefined, last: { by, face },
    hands: replace(table.hands, by, without(table.hands[by], [face])),
    discards: replace(table.discards, by, [...table.discards[by], face]),
  };
}

/** Whether `turn` has won with the tile they drew. */
export const canWinNow = (table: Table) =>
  table.phase === 'discard' && table.drawn !== undefined && isWinning(table.hands[table.turn]);

export const declareWin = (table: Table): Table =>
  canWinNow(table) ? { ...table, phase: 'over', result: { winner: table.turn } } : table;

/** Kongs `turn` can make after drawing: four in hand, or the fourth tile of a pung on the table. It needs a tile to draw. */
export function ownKongs(table: Table): Face[] {
  if (table.phase !== 'discard' || table.drawn === undefined || table.wall.length === 0) return [];
  const hand = table.hands[table.turn];
  return [...new Set(hand)].filter((face) =>
    countOf(hand, face) === 4 || table.melds[table.turn].some((m) => m.kind === 'pung' && m.faces[0] === face));
}

export function makeOwnKong(table: Table, face: Face): Table {
  if (!ownKongs(table).includes(face)) return table;
  const { turn } = table;
  const hand = table.hands[turn];
  const faces = [face, face, face, face];
  const concealed = countOf(hand, face) === 4;
  const melds: Meld[] = concealed
    ? [...table.melds[turn], { kind: 'kong', faces, concealed: true }]
    : table.melds[turn].map((m) => (m.kind === 'pung' && m.faces[0] === face ? { kind: 'kong', faces } : m));
  return draw({
    ...table, phase: 'draw', drawn: undefined,
    hands: replace(table.hands, turn, without(hand, concealed ? faces : [face])),
    melds: replace(table.melds, turn, melds),
  });
}

/** Everything `seat` may do with the last discard. Only the next player may chow. */
export function claimsFor(table: Table, seat: Seat): Claim[] {
  if (table.phase !== 'claim' || !table.last || table.last.by === seat) return [];
  const { by, face } = table.last;
  const hand = table.hands[seat];
  const held = countOf(hand, face);
  const claims: Claim[] = [];
  if (isWinning([...hand, face])) claims.push({ kind: 'win' });
  if (held === 3 && table.wall.length > 0) claims.push({ kind: 'kong' });
  if (held >= 2) claims.push({ kind: 'pung' });
  if (seat === nextSeat(by)) {
    for (const low of [face - 2, face - 1, face])
      if (isRun(low) && face - low <= 2 && [low, low + 1, low + 2].every((f) => f === face || hand.includes(f)))
        claims.push({ kind: 'chow', low });
  }
  return claims;
}

const PRIORITY: Record<Claim['kind'], number> = { win: 3, kong: 2, pung: 2, chow: 1 };

/**
 * Settles the last discard once everyone has answered (`choices` by seat, null to pass). A win beats a pung or kong,
 * which beats a chow. If two players could win, the one whose turn comes first does. With no claim, the next player draws.
 */
export function settleClaims(table: Table, choices: readonly (Claim | null)[]): Table {
  if (table.phase !== 'claim' || !table.last) return table;
  const { by, face } = table.last;
  let best: { seat: Seat; claim: Claim } | undefined;
  for (let i = 1; i < SEATS; i++) {
    const seat = (by + i) % SEATS;
    const choice = choices[seat];
    if (!choice) continue;
    const claim = claimsFor(table, seat).find((c) => c.kind === choice.kind && (c.kind !== 'chow' || choice.kind !== 'chow' || c.low === choice.low));
    if (claim && (!best || PRIORITY[claim.kind] > PRIORITY[best.claim.kind])) best = { seat, claim };
  }
  if (!best) return { ...table, phase: 'draw', turn: nextSeat(by), drawn: undefined };

  const { seat, claim } = best;
  const taken = { ...table, turn: seat, drawn: undefined, discards: replace(table.discards, by, table.discards[by].slice(0, -1)) };
  if (claim.kind === 'win')
    return { ...taken, phase: 'over', result: { winner: seat, from: by }, hands: replace(table.hands, seat, sorted([...table.hands[seat], face])) };

  const faces = claim.kind === 'chow' ? [claim.low, claim.low + 1, claim.low + 2] : new Array<Face>(claim.kind === 'kong' ? 4 : 3).fill(face);
  const melded: Table = {
    ...taken, phase: 'discard',
    hands: replace(table.hands, seat, without(table.hands[seat], without(faces, [face]))),
    melds: replace(table.melds, seat, [...table.melds[seat], { kind: claim.kind, faces }]),
  };
  return claim.kind === 'kong' ? draw({ ...melded, phase: 'draw' }) : melded;
}
