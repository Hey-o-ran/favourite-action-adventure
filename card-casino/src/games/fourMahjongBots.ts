import { canWinNow, claimsFor, FIRST_HONOUR, makeOwnKong, ownKongs, settleClaims, tally, type Claim, type Face, type Seat, type Table } from './fourMahjongRules';

/** The most part-sets that fit in one group of faces, by `pair * 5 + sets`. -1 if that many sets do not fit. */
type Fit = readonly number[];
const fits = new Map<string, Fit>();

/** Works out one suit (or the honours, which make no runs). The same groups come up again and again, so they are kept. */
function fitGroup(counts: number[], runs: boolean): Fit {
  const key = counts.join('') + runs;
  const known = fits.get(key);
  if (known) return known;
  const fit = new Array<number>(10).fill(-1);
  const search = (from: number, sets: number, partials: number, pair: number) => {
    let i = from;
    while (i < counts.length && counts[i] === 0) i++;
    if (i === counts.length) {
      const at = pair * 5 + Math.min(sets, 4);
      fit[at] = Math.max(fit[at], Math.min(partials, 4));
      return;
    }
    const take = (at: number[], s: number, p: number, d: number) => {
      for (const j of at) counts[j]--;
      search(i, sets + s, partials + p, pair + d);
      for (const j of at) counts[j]++;
    };
    const next = runs && i + 1 < counts.length && counts[i + 1] > 0;
    const second = runs && i + 2 < counts.length && counts[i + 2] > 0;
    if (counts[i] >= 3) take([i, i, i], 1, 0, 0);
    if (next && second) take([i, i + 1, i + 2], 1, 0, 0);
    if (counts[i] >= 2) {
      if (!pair) take([i, i], 0, 0, 1);
      take([i, i], 0, 1, 0);
    }
    if (next) take([i, i + 1], 0, 1, 0);
    if (second) take([i, i + 2], 0, 1, 0);
    take([i], 0, 0, 0); // Leave this tile unused.
  };
  search(0, 0, 0, 0);
  if (fits.size > 5000) fits.clear();
  fits.set(key, fit);
  return fit;
}

/**
 * How many tiles a hand is from being one tile short of winning: 0 means one tile short, -1 means it has won.
 * `melds` is how many sets are already on the table.
 */
export function distance(hand: readonly Face[], melds: number): number {
  const counts = tally(hand);
  const groups = [0, 9, 18].map((start) => fitGroup(counts.slice(start, start + 9), true));
  groups.push(fitGroup(counts.slice(FIRST_HONOUR), false));
  let total: number[] = new Array<number>(10).fill(-1);
  total[Math.min(melds, 4)] = 0;
  for (const fit of groups) {
    const merged = new Array<number>(10).fill(-1);
    total.forEach((have, a) => fit.forEach((more, b) => {
      if (have < 0 || more < 0 || (a >= 5 && b >= 5)) return;
      const at = (a >= 5 || b >= 5 ? 5 : 0) + Math.min(4, (a % 5) + (b % 5));
      merged[at] = Math.max(merged[at], have + more);
    }));
    total = merged;
  }
  // Only four sets count, so part-sets beyond that are no help.
  return Math.min(...total.map((partials, at) => (partials < 0 ? 8 : 8 - 2 * (at % 5) - Math.min(partials, 4 - (at % 5)) - (at >= 5 ? 1 : 0))));
}

/** How many of each face `seat` cannot see: not in their hand, on the table or discarded. Bots never look at hidden tiles. */
export function unseen(table: Table, seat: Seat): number[] {
  const seen = tally([
    ...table.hands[seat],
    ...table.discards.flat(),
    ...table.melds.flatMap((melds, owner) => melds.flatMap((m) => (m.concealed && owner !== seat ? [] : m.faces))),
  ]);
  return seen.map((n) => Math.max(0, 4 - n));
}

const drop = (hand: readonly Face[], face: Face) => {
  const i = hand.indexOf(face);
  return [...hand.slice(0, i), ...hand.slice(i + 1)];
};

/** The discard that leaves the hand closest to winning, then the one that leaves the most tiles that would help. */
export function chooseDiscard(table: Table, seat: Seat): Face {
  const hand = table.hands[seat];
  const melds = table.melds[seat].length;
  const options = [...new Set(hand)].map((face) => ({ face, rest: drop(hand, face), far: distance(drop(hand, face), melds) }));
  const nearest = Math.min(...options.map((o) => o.far));
  const tied = options.filter((o) => o.far === nearest);
  if (tied.length === 1) return tied[0].face;
  const left = unseen(table, seat);
  const helpful = (rest: Face[]) => left.reduce((sum, n, face) => (n > 0 && distance([...rest, face], melds) < nearest ? sum + n : sum), 0);
  return tied.map((o) => ({ face: o.face, score: helpful(o.rest) })).reduce((a, b) => (b.score >= a.score ? b : a)).face;
}

/** What a bot does with the last discard: win if it can, otherwise only take a tile that brings it closer. */
export function chooseClaim(table: Table, seat: Seat): Claim | null {
  const claims = claimsFor(table, seat);
  const win = claims.find((c) => c.kind === 'win');
  if (win) return win;
  let best: Claim | null = null;
  let nearest = distance(table.hands[seat], table.melds[seat].length);
  for (const claim of claims) {
    if (claim.kind === 'kong') continue;
    const after = settleClaims(table, table.hands.map((_, s) => (s === seat ? claim : null)));
    const far = distance(after.hands[seat], after.melds[seat].length);
    if (far < nearest) { best = claim; nearest = far; }
  }
  return best;
}

export type BotMove = { kind: 'win' } | { kind: 'kong'; face: Face } | { kind: 'discard'; face: Face };

/** A bot's move once it has drawn: win, make a kong that does not set it back, or discard. */
export function chooseMove(table: Table): BotMove {
  const seat = table.turn;
  if (canWinNow(table)) return { kind: 'win' };
  const face = chooseDiscard(table, seat);
  const far = distance(drop(table.hands[seat], face), table.melds[seat].length);
  for (const kong of ownKongs(table)) {
    // Judge the kong by the tiles kept, not by the replacement tile, which the bot cannot know.
    const kept = table.hands[seat].filter((f) => f !== kong);
    const melds = makeOwnKong(table, kong).melds[seat].length;
    if (distance(kept, melds) <= far) return { kind: 'kong', face: kong };
  }
  return { kind: 'discard', face };
}
