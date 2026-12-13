import { describe, expect, it } from 'vitest';
import { chooseClaim, chooseDiscard, chooseMove, distance, unseen } from './fourMahjongBots';
import {
  canWinNow, claimsFor, declareWin, discard, draw, isWinning, makeOwnKong, newTable, ownKongs, settleClaims, tally, type Claim, type Table,
} from './fourMahjongRules';

const HONOURS: Record<string, number> = { E: 27, S: 28, W: 29, N: 30, R: 31, G: 32, H: 33 };
/** '123c 55d EE': characters, dots, bamboo (b), then winds and dragons (R, G and H for white). */
const tiles = (text: string): number[] => text.split(/\s+/).filter(Boolean).flatMap((group) => {
  const suit = { c: 0, d: 9, b: 18 }[group.slice(-1)];
  return suit === undefined ? [...group].map((l) => HONOURS[l]) : [...group.slice(0, -1)].map((n) => suit + Number(n) - 1);
}).sort((a, b) => a - b);
const tile = (text: string) => tiles(text)[0];

const JUNK = '147c 258d 369b ESWN';
const table = (over: Partial<Table> = {}): Table => ({
  hands: [tiles(JUNK), tiles(JUNK), tiles(JUNK), tiles(JUNK)],
  melds: [[], [], [], []], discards: [[], [], [], []], wall: tiles('99c 99d'), dealer: 0, turn: 0, phase: 'draw', ...over,
});
/** Seat 0 has just discarded `face`, and the others hold these hands. */
const thrown = (face: string, hands: [string, string, string], over: Partial<Table> = {}) =>
  table({ phase: 'claim', last: { by: 0, face: tile(face) }, discards: [[tile(face)], [], [], []], hands: [tiles(JUNK), ...hands.map(tiles)], ...over });
const kinds = (claims: Claim[]) => claims.map((c) => (c.kind === 'chow' ? `chow${c.low}` : c.kind));
const total = (t: Table) => tally([...t.hands.flat(), ...t.discards.flat(), ...t.wall, ...t.melds.flat().flatMap((m) => m.faces)]);

describe('a winning hand', () => {
  it.each([
    ['runs, a triplet and a pair', '123c 456d 789b EEE RR'],
    ['four triplets', '111c 222d 333b NNN HH'],
    ['tiles that must be split the right way', '11123456789999c'],
    ['overlapping runs', '112233c 445566d 77b'],
    ['a pair alone, with four melds on the table', 'GG'],
  ])('%s', (_, hand) => expect(isWinning(tiles(hand))).toBe(true));

  it.each([
    ['no pair', '123c 456d 789b EEE RG'],
    ['a run across two suits', '89c 1d 456d 789b EEE RR'],
    ['a run of winds', '123c 456d 789b ESW RR'],
    ['seven pairs', '1133c 5577d 2244b EE'],
    ['one tile too few', '123c 456d 789b EEE R'],
  ])('is not: %s', (_, hand) => expect(isWinning(tiles(hand))).toBe(false));
});

describe('drawing and discarding', () => {
  it('deals 13 tiles each from four of every face, and the dealer draws first', () => {
    const t = newTable(2);
    expect(t.hands.map((h) => h.length)).toEqual([13, 13, 13, 13]);
    expect(t.wall).toHaveLength(84);
    expect(total(t).every((n) => n === 4)).toBe(true);
    expect([t.turn, t.phase]).toEqual([2, 'draw']);
  });

  it('draws a tile, discards one, then the next player draws', () => {
    const drawn = draw(table());
    expect([drawn.hands[0].length, drawn.drawn, drawn.phase]).toEqual([14, tile('9c'), 'discard']);
    const out = discard(drawn, tile('E'));
    expect([out.hands[0].length, out.phase, out.discards[0]]).toEqual([13, 'claim', [tile('E')]]);
    const next = settleClaims(out, [null, null, null, null]);
    expect([next.turn, next.phase]).toEqual([1, 'draw']);
  });

  it('refuses a tile you do not hold, a second draw and a discard before drawing', () => {
    const drawn = draw(table());
    expect(discard(drawn, tile('R'))).toBe(drawn);
    expect(draw(drawn)).toBe(drawn);
    const before = table();
    expect(discard(before, tile('E'))).toBe(before);
  });

  it('ends with no winner when the wall is empty', () => {
    const end = draw(table({ wall: [] }));
    expect([end.phase, end.result]).toEqual(['over', undefined]);
  });

  it('wins on a drawn tile, but not straight after a claim', () => {
    const ready = table({ hands: [tiles('123c 456d 789b EEE R'), ...table().hands.slice(1)], wall: [tile('R')] });
    const drawn = draw(ready);
    expect(canWinNow(drawn)).toBe(true);
    expect(declareWin(drawn).result).toEqual({ winner: 0 });
    expect(canWinNow({ ...drawn, drawn: undefined })).toBe(false);
  });
});

describe('claiming a discard', () => {
  it('offers a chow to the next player only, with every run the tile fits', () => {
    const hands: [string, string, string] = ['3467c ESWNRGH 11d', '3467c ESWNRGH 11d', '3467c ESWNRGH 11d'];
    expect(kinds(claimsFor(thrown('5c', hands), 1))).toEqual(['chow2', 'chow3', 'chow4']);
    expect(claimsFor(thrown('5c', hands), 2)).toEqual([]);
    expect(claimsFor(thrown('5c', hands), 0)).toEqual([]);
  });

  it('never makes a run across suits or from winds', () => {
    const hands: [string, string, string] = ['89c 23d EWN RGH 147b', JUNK, JUNK];
    expect(claimsFor(thrown('1d', hands), 1).map((c) => (c.kind === 'chow' ? c.low : -1))).toEqual([9]);
    expect(claimsFor(thrown('S', hands), 1)).toEqual([]);
  });

  it('offers a pung or kong to anyone, and no kong when there is no tile left to draw', () => {
    const hands: [string, string, string] = [JUNK, JUNK, '555c 258d 369b ESWN'];
    expect(kinds(claimsFor(thrown('5c', hands), 3))).toEqual(['kong', 'pung']);
    expect(kinds(claimsFor(thrown('5c', hands, { wall: [] }), 3))).toEqual(['pung']);
  });

  it('moves the tile into a meld, and the claimer discards without drawing', () => {
    const t = thrown('5c', [JUNK, JUNK, '55c 1258d 369b ESWN']);
    const after = settleClaims(t, [null, null, null, { kind: 'pung' }]);
    expect([after.turn, after.phase, after.drawn]).toEqual([3, 'discard', undefined]);
    expect(after.hands[3]).toHaveLength(11);
    expect(after.melds[3]).toEqual([{ kind: 'pung', faces: tiles('555c') }]);
    expect(after.discards[0]).toEqual([]);
  });

  it('draws a replacement tile for a kong', () => {
    const t = thrown('5c', [JUNK, JUNK, '555c 258d 369b ESWN']);
    const after = settleClaims(t, [null, null, null, { kind: 'kong' }]);
    expect([after.hands[3].length, after.wall.length, after.phase, after.drawn]).toEqual([11, 3, 'discard', tile('9c')]);
  });

  it('puts a win before a pung, and a pung before a chow', () => {
    const t = thrown('5c', ['46c 11258d 369b ESW', '123d 456d 789b EEE 5c', '55c 1258d 369b ESWN']);
    const chow: Claim = { kind: 'chow', low: tile('4c') };
    expect(settleClaims(t, [null, chow, { kind: 'win' }, { kind: 'pung' }]).result).toEqual({ winner: 2, from: 0 });
    expect(settleClaims(t, [null, chow, null, { kind: 'pung' }]).turn).toBe(3);
    expect(settleClaims(t, [null, chow, null, null]).melds[1][0].kind).toBe('chow');
  });

  it('gives the win to the player whose turn comes first', () => {
    const ready = '123d 456d 789b EEE 5c';
    expect(settleClaims(thrown('5c', [JUNK, ready, ready]), [null, null, { kind: 'win' }, { kind: 'win' }]).result?.winner).toBe(2);
  });

  it('ignores a claim the player cannot make', () => {
    expect(settleClaims(thrown('5c', [JUNK, JUNK, JUNK]), [null, { kind: 'win' }, { kind: 'pung' }, null]).phase).toBe('draw');
  });
});

describe('kongs on your own turn', () => {
  it('makes a hidden kong from four in hand and draws again', () => {
    const t = draw(table({ hands: [tiles('5555c 258d 369b ESW'), ...table().hands.slice(1)] }));
    expect(ownKongs(t)).toEqual([tile('5c')]);
    const after = makeOwnKong(t, tile('5c'));
    expect(after.melds[0]).toEqual([{ kind: 'kong', faces: tiles('5555c'), concealed: true }]);
    expect([after.hands[0].length, after.wall.length, after.phase]).toEqual([11, 2, 'discard']);
  });

  it('adds the fourth tile to a pung on the table', () => {
    const melds: Table['melds'] = [[{ kind: 'pung', faces: tiles('555c') }], [], [], []];
    const t = draw(table({ melds, hands: [tiles('5c 258d 369b ESW'), ...table().hands.slice(1)] }));
    const after = makeOwnKong(t, tile('5c'));
    expect(after.melds[0]).toEqual([{ kind: 'kong', faces: tiles('5555c') }]);
    expect(after.hands[0]).toHaveLength(11);
  });

  it('is not possible with an empty wall', () => {
    expect(ownKongs(draw(table({ wall: tiles('9c'), hands: [tiles('5555c 258d 369b ESW'), ...table().hands.slice(1)] })))).toEqual([]);
  });
});

describe('the bots', () => {
  it.each([
    ['won', '123c 456d 789b EEE RR', 0, -1],
    ['one tile short', '123c 456d 789b EEE R', 0, 0],
    ['two tiles short', '123c 456d 789b EE RG', 0, 1],
    ['three tiles short', '123c 456d 78b EE RG 1d', 0, 2],
    ['one tile short with melds on the table', '45c RR', 3, 0],
  ])('measure a hand that is %s', (_, hand, melds, far) => expect(distance(tiles(hand), melds)).toBe(far));

  it('throw the tile that is no use', () => {
    const t = table({ phase: 'discard', hands: [tiles('123c 456d 78b EEE RR N'), ...table().hands.slice(1)] });
    expect(chooseDiscard(t, 0)).toBe(tile('N'));
  });

  it('take a win, take a useful tile and pass on a useless one', () => {
    expect(chooseClaim(thrown('5c', ['123d 456d 789b EEE 5c', JUNK, JUNK]), 1)).toEqual({ kind: 'win' });
    expect(chooseClaim(thrown('5c', ['46c 123d 456d 789b RG', JUNK, JUNK]), 1)).toEqual({ kind: 'chow', low: tile('4c') });
    expect(chooseClaim(thrown('5c', [JUNK, JUNK, JUNK]), 1)).toBeNull();
  });

  it('do not use tiles they cannot see', () => {
    const t = thrown('5c', [JUNK, JUNK, JUNK]);
    const other = { ...t, hands: [tiles('RRRR GGGG HHHH 1c'), t.hands[1], tiles('RRRR GGGG HHHH 1c'), t.hands[3]], wall: tiles('1b') };
    expect(unseen(other, 1)).toEqual(unseen(t, 1));
  });

  it('play whole hands that always finish, keep every tile and often have a winner', () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let wins = 0;
    const games = 30;
    for (let game = 0; game < games; game++) {
      let t = newTable(game % 4, random);
      for (let step = 0; t.phase !== 'over'; step++) {
        expect(step).toBeLessThan(600);
        if (t.phase === 'draw') t = draw(t);
        else if (t.phase === 'claim') { const now = t; t = settleClaims(now, now.hands.map((_, s) => chooseClaim(now, s))); }
        else {
          const move = chooseMove(t);
          t = move.kind === 'win' ? declareWin(t) : move.kind === 'kong' ? makeOwnKong(t, move.face) : discard(t, move.face);
        }
        const held = t.hands.map((h, s) => h.length + 3 * t.melds[s].length);
        const full = t.phase === 'discard' ? t.turn : t.result?.winner;
        expect(held).toEqual([0, 1, 2, 3].map((s) => (s === full ? 14 : 13)));
      }
      if (t.result) { wins++; expect(isWinning(t.hands[t.result.winner])).toBe(true); }
      // A tile won from a discard moves into the winner's hand, so all 136 are still there.
      expect(total(t).every((n) => n === 4)).toBe(true);
    }
    expect(wins).toBeGreaterThan(games / 2);
  });
});
