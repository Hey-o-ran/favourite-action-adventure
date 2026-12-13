import type { SpeedCard, SpeedRoomView } from '../api';
import { canPlay } from './speedRules';

export { isRoomCode, normalizeRoomCode } from './landlordRoom';

/** The coins each player puts in, from the practice wallet. Zero is a free room. The winner takes twice this. */
export const SPEED_STAKES = [0, 10, 50, 100, 250, 500] as const;

const savedKey = (userId: string) => `card-casino.speed.room.${userId}`;

/** A room the player was in before a refresh or a closed tab, so the screen can open it again. */
export function loadSavedRoom(userId: string): string | null {
  try {
    return window.localStorage.getItem(savedKey(userId));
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

const rankNames = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const suitSymbols = ['♠', '♥', '♦', '♣'];

export function cardLabel(card: SpeedCard): string {
  return `${rankNames[card.rank - 1]}${suitSymbols[card.suit]}`;
}

export function isRedCard(card: SpeedCard): boolean {
  return card.suit === 1 || card.suit === 2;
}

/** The first pile that takes the card, or -1. The server checks again, so this only saves a round trip. */
export function pileFor(card: SpeedCard, piles: readonly SpeedCard[][]): number {
  return piles.findIndex(pile => canPlay(card, pile));
}

export type SpeedStage = 'waiting' | 'playing' | 'over';

/** Waiting for a guest, racing, or settled, as the server has described the room. */
export function speedStage(room: SpeedRoomView): SpeedStage {
  if (room.settlement) return 'over';
  return room.started ? 'playing' : 'waiting';
}

/** What the winner takes: both stakes. */
export const potOf = (stake: number) => stake * 2;
