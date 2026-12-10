// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { LandlordGameView, LandlordRoomView } from '../api';
import { newLandlordDeck } from './landlordRules';
import {
  LANDLORD_STAKES,
  bidChoices,
  canStart,
  canStartWithBots,
  isBotId,
  isBotSeat,
  cardsFromServer,
  checkPlay,
  claimState,
  clearSavedRoom,
  escrowOf,
  isMyTurn,
  isRoomCode,
  leaveCase,
  loadSavedRoom,
  myOutcome,
  normalizeRoomCode,
  parseServerCard,
  roomStage,
  saveRoom,
  seatLabel,
  seatName,
  serverCardId,
} from './landlordRoom';

const CODE = 'ab12'.repeat(8);

function game(over: Partial<LandlordGameView> = {}): LandlordGameView {
  return { phase: 'playing', hand: [], cardCounts: [17, 17, 17], turn: 0, bids: [], bombs: 0, multiplier: 1, redeals: 0, ...over };
}
function room(over: Partial<LandlordRoomView> = {}): LandlordRoomView {
  return { code: CODE, host: 'u0', players: ['u0'], seat: 0, stake: 50, escrow: 1200, expiresAt: 1, version: 0, ...over };
}
const full = { players: ['u0', 'u1', 'u2'] };
const cards = (text: string) => cardsFromServer(text.split(' '));

describe('cards from the server', () => {
  it('reads every card in the deck, and writes it back as the same text', () => {
    const ids = newLandlordDeck().map(serverCardId);
    expect(new Set(ids).size).toBe(54);
    for (const id of ids) expect(serverCardId(parseServerCard(id)!)).toBe(id);
  });

  it('reads ranks and suits', () => {
    expect(parseServerCard('3S')).toMatchObject({ rank: 3, suit: 'spades' });
    expect(parseServerCard('10H')).toMatchObject({ rank: 10, suit: 'hearts' });
    expect(parseServerCard('QD')).toMatchObject({ rank: 12, suit: 'diamonds' });
    expect(parseServerCard('AC')).toMatchObject({ rank: 14, suit: 'clubs' });
    expect(parseServerCard('2S')).toMatchObject({ rank: 15 });
    expect(parseServerCard('SJ')).toEqual({ id: 52, rank: 16 });
    expect(parseServerCard('BJ')).toMatchObject({ rank: 17 });
  });

  it('gives each card its own id, so a selection can be told apart', () => {
    const ids = cardsFromServer(newLandlordDeck().map(serverCardId)).map((c) => c.id);
    expect(new Set(ids).size).toBe(54);
  });

  it('leaves out anything that is not a card instead of breaking', () => {
    expect(parseServerCard('1S')).toBeNull();
    expect(parseServerCard('3X')).toBeNull();
    expect(parseServerCard('')).toBeNull();
    expect(cardsFromServer(['3S', 'nonsense', 'BJ'])).toHaveLength(2);
  });
});

describe('checking a play', () => {
  it('needs cards that make a combination', () => {
    expect(checkPlay([], undefined)).toBe('none');
    expect(checkPlay(cards('3S 5H'), undefined)).toBe('invalid');
    expect(checkPlay(cards('3S 3H'), undefined)).toBe('ok');
  });

  it('uses the standard rules: a run goes up to the ace, never wraps past it, and has no 2 or joker', () => {
    expect(checkPlay(cards('10S JH QD KC AS'), undefined)).toBe('ok');
    expect(checkPlay(cards('AS 2H 3D 4C 5S'), undefined)).toBe('invalid');
    expect(checkPlay(cards('JS QH KD AC 2S'), undefined)).toBe('invalid');
  });

  it('does not treat a straight flush as special in a room', () => {
    // Five of one suit in a row is just a straight: it does not beat a bomb.
    expect(checkPlay(cards('3S 4S 5S 6S 7S'), { by: 1, cards: ['9S', '9H', '9D', '9C'], type: 'bomb' })).toBe('cannotBeat');
  });

  it('must beat what is on the table', () => {
    const trick = { by: 1, cards: ['7S', '7H'], type: 'pair' };
    expect(checkPlay(cards('8S 8H'), trick)).toBe('ok');
    expect(checkPlay(cards('6S 6H'), trick)).toBe('cannotBeat');
    expect(checkPlay(cards('7D 7C'), trick)).toBe('cannotBeat');
    expect(checkPlay(cards('9S'), trick)).toBe('cannotBeat');
  });

  it('lets a bomb or the rocket beat anything', () => {
    const trick = { by: 1, cards: ['2S', '2H'], type: 'pair' };
    expect(checkPlay(cards('4S 4H 4D 4C'), trick)).toBe('ok');
    expect(checkPlay(cards('SJ BJ'), trick)).toBe('ok');
  });

  it('accepts what the server accepts and the solo rules refuse', () => {
    // The two jokers as two of the wings of an airplane, and as the two extra cards of four of a kind.
    expect(checkPlay(cards('3S 3H 3D 4S 4H 4D 5S 5H 5D BJ SJ 6C'), undefined)).toBe('ok');
    expect(checkPlay(cards('7S 7H 7D 7C BJ SJ'), undefined)).toBe('ok');
    // A four of a kind as two pairs, the wings of an airplane with pairs.
    expect(checkPlay(cards('9S 9H 9D 10S 10H 10D 8S 8H 8D 8C'), undefined)).toBe('ok');
    // But the jokers are not a pair, so they cannot be the wings of an airplane with pairs.
    expect(checkPlay(cards('9S 9H 9D 10S 10H 10D 8S 8H BJ SJ'), undefined)).toBe('invalid');
  });

  it('reads the play on the table by the type the server named', () => {
    // 7-8-9-10 as triples is a four-link airplane, or a three-link airplane with three wings: the server says which it played.
    const table = ['7S', '7H', '7D', '8S', '8H', '8D', '9S', '9H', '9D', '10S', '10H', '10D'];
    const mine = cards('9C 9S 9D 10C 10S 10D JC JS JD 3S 3H 3D'); // three triples up to J, with three 3s as the wings
    expect(checkPlay(mine, { by: 1, cards: table, type: 'airplaneWithSingles' })).toBe('ok');
    expect(checkPlay(mine, { by: 1, cards: table, type: 'airplane' })).toBe('cannotBeat');
  });

  it('leaves the judgement to the server when it cannot read the play on the table', () => {
    expect(checkPlay(cards('3S'), { by: 1, cards: ['??'], type: 'single' })).toBe('ok');
  });
});

describe('bids', () => {
  it('offers only higher bids than the current one', () => {
    expect(bidChoices({})).toEqual([1, 2, 3]);
    expect(bidChoices({ bid: 1 })).toEqual([2, 3]);
    expect(bidChoices({ bid: 3 })).toEqual([]);
  });
});

describe('seats', () => {
  it('puts the player after you on your left and the one before you on your right', () => {
    expect(seatLabel(0, 0)).toBe('you');
    expect(seatLabel(1, 0)).toBe('left');
    expect(seatLabel(2, 0)).toBe('right');
    expect(seatLabel(0, 1)).toBe('right');
    expect(seatLabel(2, 1)).toBe('left');
    expect(seatLabel(0, 2)).toBe('left');
    expect(seatLabel(1, 2)).toBe('right');
  });
});

describe('the state of a room', () => {
  it('tells waiting, bidding, playing and over apart', () => {
    expect(roomStage(room())).toBe('waiting');
    expect(roomStage(room({ game: game({ phase: 'bidding' }) }))).toBe('bidding');
    expect(roomStage(room({ game: game() }))).toBe('playing');
    expect(roomStage(room({ game: game({ phase: 'over' }) }))).toBe('over');
    expect(roomStage(room({ settlement: { outcome: 'refunded' } }))).toBe('over');
  });

  it('lets only the host start, with three players, before the deal', () => {
    expect(canStart(room())).toBe(false);
    expect(canStart(room({ players: ['u0', 'u1'] }))).toBe(false);
    expect(canStart(room(full))).toBe(true);
    expect(canStart(room({ ...full, seat: 1 }))).toBe(false);
    expect(canStart(room({ ...full, game: game() }))).toBe(false);
  });

  it('knows when it is your turn', () => {
    expect(isMyTurn(room({ ...full, game: game({ turn: 0 }) }))).toBe(true);
    expect(isMyTurn(room({ ...full, game: game({ turn: 2 }) }))).toBe(false);
    expect(isMyTurn(room({ ...full, game: game({ phase: 'over', turn: 0 }) }))).toBe(false);
    expect(isMyTurn(room())).toBe(false);
  });

  it('says what leaving would do', () => {
    expect(leaveCase(room({ seat: 1, players: ['u0', 'u1'] }))).toBe('guestBeforeDeal');
    expect(leaveCase(room())).toBe('hostBeforeDeal');
    expect(leaveCase(room({ ...full, game: game() }))).toBe('afterDealStaked');
    expect(leaveCase(room({ ...full, stake: 0, escrow: 0, game: game() }))).toBe('afterDealFree');
    expect(leaveCase(room({ ...full, game: game({ phase: 'over' }) }))).toBe('over');
    expect(leaveCase(room({ settlement: { outcome: 'refunded' } }))).toBe('over');
  });
});

describe('bots', () => {
  it('knows a bot by its id', () => {
    expect(isBotId('bot:1')).toBe(true);
    expect(isBotId('u0')).toBe(false);
    const r = room({ players: ['u0', 'bot:1', 'bot:2'] });
    expect(isBotSeat(r, 0)).toBe(false);
    expect(isBotSeat(r, 1)).toBe(true);
    expect(isBotSeat(r, 5)).toBe(false);
  });

  it('lets only the host start with bots, before the deal, with seats still empty', () => {
    expect(canStartWithBots(room())).toBe(true);
    expect(canStartWithBots(room({ players: ['u0', 'u1'] }))).toBe(true);
    expect(canStartWithBots(room(full))).toBe(false);
    expect(canStartWithBots(room({ players: ['u9', 'u0'], seat: 1 }))).toBe(false);
    expect(canStartWithBots(room({ game: game() }))).toBe(false);
    expect(canStartWithBots(room({ settlement: { outcome: 'refunded' } }))).toBe(false);
  });
});


describe('claiming a win', () => {
  const live = (over: Partial<LandlordRoomView> = {}) => room({ ...full, game: game(), ...over });

  it('is only for a player who is waiting on someone else', () => {
    expect(claimState(live({ awaiting: 'u0' }), 0).waitingOnOther).toBe(false);
    expect(claimState(live({ awaiting: 'u1', claimableAt: 10_000 }), 0).waitingOnOther).toBe(true);
    expect(claimState(live(), 0).waitingOnOther).toBe(false);
    expect(claimState(live({ awaiting: 'u1', settlement: { outcome: 'refunded' } }), 0).waitingOnOther).toBe(false);
  });

  it('counts the seconds left, rounding up, down to zero', () => {
    const r = live({ awaiting: 'u1', claimableAt: 10_000 });
    expect(claimState(r, 0).secondsLeft).toBe(10);
    expect(claimState(r, 9_001).secondsLeft).toBe(1);
    expect(claimState(r, 10_000).secondsLeft).toBe(0);
    expect(claimState(r, 20_000).secondsLeft).toBe(0);
  });
});

describe('the result', () => {
  it('says which side you were on and whether it won', () => {
    const over = (landlord: number, winner: 'landlord' | 'farmers', seat: number) =>
      room({ ...full, seat, game: game({ phase: 'over', landlord, result: { winner, spring: false, multiplier: 2 } }) });
    expect(myOutcome(over(0, 'landlord', 0))).toEqual({ side: 'landlord', won: true });
    expect(myOutcome(over(0, 'farmers', 0))).toEqual({ side: 'landlord', won: false });
    expect(myOutcome(over(0, 'farmers', 2))).toEqual({ side: 'farmer', won: true });
    expect(myOutcome(over(0, 'landlord', 2))).toEqual({ side: 'farmer', won: false });
  });

  it('is unknown before a landlord or a result exists', () => {
    expect(myOutcome(room(full))).toBeUndefined();
    expect(myOutcome(room({ ...full, game: game({ landlord: 0 }) }))).toBeUndefined();
  });
});

describe('stakes and codes', () => {
  it('holds 24 times the stake, and a free room holds nothing', () => {
    expect(escrowOf(100)).toBe(2400);
    expect(escrowOf(0)).toBe(0);
    expect(LANDLORD_STAKES[0]).toBe(0);
  });

  it('accepts a pasted code with spaces, line breaks and capitals', () => {
    expect(normalizeRoomCode(`  ${CODE.toUpperCase().slice(0, 16)}\n${CODE.slice(16)} `)).toBe(CODE);
    expect(isRoomCode(CODE)).toBe(true);
    expect(isRoomCode(CODE.slice(1))).toBe(false);
    expect(isRoomCode('g'.repeat(32))).toBe(false);
  });
});

describe('remembering the room', () => {
  afterEach(() => window.localStorage.clear());

  it('saves, loads and clears the code for each player', () => {
    expect(loadSavedRoom('u1')).toBeNull();
    saveRoom('u1', CODE);
    expect(loadSavedRoom('u1')).toBe(CODE);
    expect(loadSavedRoom('u2')).toBeNull();
    clearSavedRoom('u1');
    expect(loadSavedRoom('u1')).toBeNull();
  });

  it('ignores a saved value that is not a room code', () => {
    window.localStorage.setItem('card-casino.landlord.room.u1', 'not a code');
    expect(loadSavedRoom('u1')).toBeNull();
  });
});

describe('seatName', () => {
  it('gives the name a player sat down with', () => {
    expect(seatName(room({ playerNames: ['Ada', 'Bo', 'Cy'] }), 1)).toBe('Bo');
  });

  it('gives nothing for a missing, blank or stand-in name, or for a bot', () => {
    expect(seatName(room(), 0)).toBeUndefined();
    expect(seatName(room({ playerNames: ['  ', 'Player', 'Bot'], players: ['u0', 'u1', 'bot:1'] }), 0)).toBeUndefined();
    expect(seatName(room({ playerNames: ['  ', 'Player', 'Bot'], players: ['u0', 'u1', 'bot:1'] }), 1)).toBeUndefined();
    expect(seatName(room({ playerNames: ['  ', 'Player', 'Bot'], players: ['u0', 'u1', 'bot:1'] }), 2)).toBeUndefined();
  });
});
