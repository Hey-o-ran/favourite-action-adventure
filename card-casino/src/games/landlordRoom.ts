import type { LandlordBid, LandlordCardId, LandlordGameView, LandlordRoomView } from '../api';
import type { Suit } from '../cards';
import type { LCard } from './landlordRules';

/*
 * Pure helpers for playing Landlord in a room with other people. The server deals, checks every play and settles the
 * money; these only turn what it sends into what the screen shows, and check a play before it is sent so the Play
 * button can answer at once. Nothing here decides a result.
 */

/** The stakes a host can choose, in practice coins per point. 0 is a free room. */
export const LANDLORD_STAKES = [0, 10, 25, 50, 100, 200, 400] as const;
/** How many times the stake each player has held until the game ends. The server sends the exact amount as `escrow`. */
export const ESCROW_MULTIPLE = 24;
/** The most players in a room. */
export const SEATS = 3;

export const escrowOf = (stake: number) => stake * ESCROW_MULTIPLE;

// ---- Cards

const SUIT_OF_LETTER: Record<string, Suit> = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' };
const LETTER_OF_SUIT: Record<Suit, string> = { spades: 'S', hearts: 'H', diamonds: 'D', clubs: 'C' };
const SUIT_ORDER = ['S', 'H', 'D', 'C'];
const FACE_RANK: Record<string, number> = { '10': 10, J: 11, Q: 12, K: 13, A: 14, '2': 15 };
const FACE_OF_RANK: Record<number, string> = { 10: '10', 11: 'J', 12: 'Q', 13: 'K', 14: 'A', 15: '2' };

/** A card the server wrote ('3S', '10H', 'SJ', 'BJ') as the card the table draws, or null if it is not a card. */
export function parseServerCard(id: LandlordCardId): LCard | null {
  if (id === 'SJ') return { id: 52, rank: 16 };
  if (id === 'BJ') return { id: 53, rank: 17 };
  const suit = SUIT_OF_LETTER[id.slice(-1)];
  const face = id.slice(0, -1);
  const rank = FACE_RANK[face] ?? (/^[3-9]$/.test(face) ? Number(face) : undefined);
  if (!suit || rank === undefined) return null;
  // The id is the card's place in the deck, so every card has its own and a selection can be told apart.
  return { id: (rank - 3) * 4 + SUIT_ORDER.indexOf(id.slice(-1)), rank, suit };
}

/** The server's name for a card. */
export function serverCardId(card: LCard): LandlordCardId {
  if (card.rank === 16) return 'SJ';
  if (card.rank === 17) return 'BJ';
  return (FACE_OF_RANK[card.rank] ?? String(card.rank)) + LETTER_OF_SUIT[card.suit!];
}

/** Cards from the server, in the same order. Anything that is not a card is left out rather than breaking the screen. */
export const cardsFromServer = (ids: readonly LandlordCardId[]): LCard[] =>
  ids.map(parseServerCard).filter((c): c is LCard => c !== null);

export const serverIdsOf = (cards: readonly LCard[]): LandlordCardId[] => cards.map(serverCardId);

// ---- Checking a play before it is sent

/*
 * The server's own reading of a play, ported from its `readings` and `beats`. It is not the same as the solo game's
 * `classify`: the server allows the two jokers as wings (the extra cards of an airplane or four-with-two) and a four of a
 * kind as two pairs in an airplane, which the solo rules refuse. Using the server's reading keeps the Play button from
 * blocking a play the server would accept. If this ever drifts from the server, the server still has the last word.
 */
export interface RoomCombo {
  type: string;
  rank: number;
  /** How many links a run has, or 1 for anything else. */
  length: number;
}

const ACE = 14;
const SMALL_JOKER = 16;
const BIG_JOKER = 17;

const countRanks = (cards: readonly LCard[]) => {
  const counts = new Map<number, number>();
  for (const c of cards) counts.set(c.rank, (counts.get(c.rank) ?? 0) + 1);
  return counts;
};

/** The top rank of the highest run of `length` ranks in a row (up to the ace) that each have at least `min` cards. */
function highestRun(counts: Map<number, number>, min: number, length: number): number | undefined {
  for (let top = ACE; top - length + 1 >= 3; top--) {
    let ok = true;
    for (let r = top - length + 1; r <= top; r++) {
      if ((counts.get(r) ?? 0) < min) {
        ok = false;
        break;
      }
    }
    if (ok) return top;
  }
  return undefined;
}

/** The top rank if the ranks held are exactly one run in a row up to the ace, each with `each` cards. */
function exactRun(counts: Map<number, number>, each: number, minLength: number): number | undefined {
  const ranks = [...counts.keys()].sort((a, b) => a - b);
  if (ranks.length < minLength || ranks.some((r) => counts.get(r) !== each)) return undefined;
  const top = ranks[ranks.length - 1];
  if (top > ACE || top - ranks[0] !== ranks.length - 1) return undefined;
  return top;
}

/** Every way the server can read these cards (some sets have more than one). Empty if they are not a valid play. */
export function roomReadings(cards: readonly LCard[]): RoomCombo[] {
  const n = cards.length;
  const counts = countRanks(cards);
  const shape = [...counts.values()].sort((a, b) => b - a).join('');
  const rankWith = (count: number) => [...counts].find(([, c]) => c === count)?.[0] ?? 0;
  const out: RoomCombo[] = [];

  if (n === 2 && counts.has(SMALL_JOKER) && counts.has(BIG_JOKER)) return [{ type: 'rocket', rank: BIG_JOKER, length: 1 }];
  if (shape === '4') out.push({ type: 'bomb', rank: rankWith(4), length: 1 });
  if (shape === '1') out.push({ type: 'single', rank: rankWith(1), length: 1 });
  if (shape === '2') out.push({ type: 'pair', rank: rankWith(2), length: 1 });
  if (shape === '3') out.push({ type: 'triple', rank: rankWith(3), length: 1 });
  if (shape === '31') out.push({ type: 'tripleWithSingle', rank: rankWith(3), length: 1 });
  if (shape === '32') out.push({ type: 'tripleWithPair', rank: rankWith(3), length: 1 });
  if (n === 6 && shape.startsWith('4')) out.push({ type: 'fourWithTwoSingles', rank: rankWith(4), length: 1 });
  if (shape === '422') out.push({ type: 'fourWithTwoPairs', rank: rankWith(4), length: 1 });

  let top = n >= 5 ? exactRun(counts, 1, 5) : undefined;
  if (top) out.push({ type: 'straight', rank: top, length: n });
  top = n >= 6 ? exactRun(counts, 2, 3) : undefined;
  if (top) out.push({ type: 'pairStraight', rank: top, length: n / 2 });
  top = n >= 6 ? exactRun(counts, 3, 2) : undefined;
  if (top) out.push({ type: 'airplane', rank: top, length: n / 3 });

  // Airplanes with wings: a run of k triples plus k single cards, or plus k pairs.
  if (n >= 8 && n % 4 === 0) {
    const k = n / 4;
    top = highestRun(counts, 3, k);
    if (top) out.push({ type: 'airplaneWithSingles', rank: top, length: k });
  }
  if (n >= 10 && n % 5 === 0) {
    const k = n / 5;
    top = highestRun(counts, 3, k);
    if (top) {
      const rest = new Map(counts);
      for (let r = top - k + 1; r <= top; r++) rest.set(r, rest.get(r)! - 3);
      if ([...rest.values()].every((c) => c % 2 === 0)) out.push({ type: 'airplaneWithPairs', rank: top, length: k });
    }
  }
  return out;
}

/** Whether `play` beats `last`: a rocket beats everything, a bomb beats any other type, otherwise the same type and size with a higher rank. */
export function roomBeats(play: RoomCombo, last: RoomCombo): boolean {
  if (play.type === 'rocket') return true;
  if (last.type === 'rocket') return false;
  if (play.type === 'bomb' && last.type !== 'bomb') return true;
  return play.type === last.type && play.length === last.length && play.rank > last.rank;
}

/** 'none': nothing is chosen. 'invalid': the cards are not a combination. 'cannotBeat': they do not beat the play on the table. */
export type PlayCheck = 'ok' | 'none' | 'invalid' | 'cannotBeat';

/**
 * Whether the chosen cards can be played now. This only drives the Play button: the server checks again and has the last
 * word. The play on the table is read by the type the server named, because a set of cards can be read in more than one way
 * (it may have been played as a smaller airplane than the biggest it could be). If that type does not fit the cards, the
 * judgement is left to the server.
 */
export function checkPlay(selected: readonly LCard[], trick: LandlordGameView['trick']): PlayCheck {
  if (selected.length === 0) return 'none';
  const mine = roomReadings(selected);
  if (mine.length === 0) return 'invalid';
  if (!trick) return 'ok';
  const readings = roomReadings(cardsFromServer(trick.cards));
  const last = readings.find((r) => r.type === trick.type) ?? readings[0];
  if (!last) return 'ok';
  return mine.some((combo) => roomBeats(combo, last)) ? 'ok' : 'cannotBeat';
}

/** The bids still open: only a higher bid than the current one counts. Passing is always possible. */
export const bidChoices = (game: Pick<LandlordGameView, 'bid'>): LandlordBid[] =>
  ([1, 2, 3] as const).filter((b) => b > (game.bid ?? 0));

// ---- Seats

export type SeatLabel = 'you' | 'left' | 'right';

/** The player after you in turn order sits on your left, the one before you on your right. */
export function seatLabel(seat: number, mySeat: number): SeatLabel {
  if (seat === mySeat) return 'you';
  return seat === (mySeat + 1) % SEATS ? 'left' : 'right';
}

/**
 * The display name a player had when they sat down, or undefined when there is nothing worth showing: no name, the
 * server's stand-in "Player" (a room made before names existed), or a bot, which has its own label.
 */
export function seatName(room: LandlordRoomView, seat: number): string | undefined {
  if (isBotSeat(room, seat)) return undefined;
  const name = room.playerNames?.[seat]?.trim();
  return name && name !== "Player" ? name : undefined;
}

export const isHostSeat = (seat: number) => seat === 0;

/** Your own account id in this room, or undefined if you have no seat. */
export const myId = (room: LandlordRoomView): string | undefined => room.players[room.seat];

// ---- The state of a room

export type RoomStage = 'waiting' | 'bidding' | 'playing' | 'over';

export function roomStage(room: LandlordRoomView): RoomStage {
  if (room.settlement || room.game?.phase === 'over') return 'over';
  if (!room.game) return 'waiting';
  return room.game.phase;
}

/** Only the host can start, and only with all three seats taken and before the deal. */
export const canStart = (room: LandlordRoomView) =>
  room.seat === 0 && room.players.length === SEATS && !room.game && !room.settlement;

const BOT_PREFIX = 'bot:';
/** Seats the server fills with bots have ids that start with this. */
export const isBotId = (id: string) => id.startsWith(BOT_PREFIX);
export const isBotSeat = (room: LandlordRoomView, seat: number) => {
  const id = room.players[seat];
  return id !== undefined && isBotId(id);
};

/** The host can start before three people have joined, and let bots take the empty seats. */
export const canStartWithBots = (room: LandlordRoomView) =>
  room.seat === 0 && room.players.length < SEATS && !room.game && !room.settlement;

export const isMyTurn = (room: LandlordRoomView) => !!room.game && room.game.phase !== 'over' && room.game.turn === room.seat;

/**
 * What leaving would do, so the confirmation can say so: a guest before the deal gets their coins back, a host before the
 * deal closes the room for everyone, and after the deal the held amount goes to the other two (a staked room) or the game
 * simply ends (a free room).
 */
export type LeaveCase = 'guestBeforeDeal' | 'hostBeforeDeal' | 'afterDealStaked' | 'afterDealFree' | 'over';

export function leaveCase(room: LandlordRoomView): LeaveCase {
  if (roomStage(room) === 'over') return 'over';
  if (!room.game) return room.seat === 0 ? 'hostBeforeDeal' : 'guestBeforeDeal';
  return room.stake > 0 ? 'afterDealStaked' : 'afterDealFree';
}

/**
 * Whether to offer "Claim win": another player has been idle on their turn. `secondsLeft` counts down to when the server
 * allows the claim (0 means now).
 */
export function claimState(room: LandlordRoomView, now: number): { waitingOnOther: boolean; secondsLeft: number } {
  const waitingOnOther = room.awaiting !== undefined && room.awaiting !== myId(room) && !room.settlement;
  const secondsLeft = waitingOnOther && room.claimableAt !== undefined ? Math.max(0, Math.ceil((room.claimableAt - now) / 1000)) : 0;
  return { waitingOnOther, secondsLeft };
}

/** What the hand's result means for you: which side you were on, and whether that side won. Undefined until it is known. */
export function myOutcome(room: LandlordRoomView): { side: 'landlord' | 'farmer'; won: boolean } | undefined {
  const game = room.game;
  if (!game || room.seat < 0 || game.landlord === undefined) return undefined;
  const winner = game.result?.winner ?? (room.settlement?.outcome === 'played' ? room.settlement.winner : undefined);
  if (!winner) return undefined;
  const side = game.landlord === room.seat ? 'landlord' : 'farmer';
  return { side, won: (winner === 'landlord') === (side === 'landlord') };
}

// ---- The room code

const CODE = /^[0-9a-f]{32}$/;

/** A pasted code with spaces, line breaks or capitals still counts. */
export const normalizeRoomCode = (text: string) => text.replace(/\s+/g, '').toLowerCase();
export const isRoomCode = (text: string) => CODE.test(text);

// ---- Remembering the room, so a refresh puts the player back in it

const savedKey = (userId: string) => `card-casino.landlord.room.${userId}`;

export function loadSavedRoom(userId: string): string | null {
  try {
    const code = window.localStorage.getItem(savedKey(userId));
    return code && isRoomCode(code) ? code : null;
  } catch {
    return null;
  }
}

export function saveRoom(userId: string, code: string): void {
  try {
    window.localStorage.setItem(savedKey(userId), code);
  } catch {
    // Storage blocked: the room is remembered until the page is closed, no longer.
  }
}

export function clearSavedRoom(userId: string): void {
  try {
    window.localStorage.removeItem(savedKey(userId));
  } catch {
    // Nothing to clear.
  }
}
