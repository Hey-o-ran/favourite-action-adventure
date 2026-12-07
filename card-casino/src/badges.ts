import type { GameStats, MyStats } from './api';

/*
 * Achievement badges. They are worked out from the player's own stats on the server, so nothing is stored for them.
 * They are cosmetic for now and will unlock shop items once the shop exists. Results are browser-reported, like the
 * leaderboard's, so a badge is a fun milestone, not proof of skill.
 */

/** The games that count towards "tried every game". These are the same ids the server records stats for. */
export const BADGE_GAMES = [
  'blackjack',
  'baccarat',
  'red-dog',
  'video-poker',
  'klondike',
  'higher-lower',
  'crazy-eights',
  'holdem',
  'gin-rummy',
  'roulette',
  'slots',
  'shengji',
  'landlord',
] as const;


/** The part of the stats the badges look at. A player with no stats has all zeros. */
export type BadgeStats = Pick<MyStats, 'wins' | 'seconds' | 'games'> & { streaks: MyStats['streaks'] };

export interface BadgeDef {
  id: string;
  /** How much progress earns the badge, in the same units as `progress`. */
  target: number;
  /** How far the player has got, in the same units as `target`. It can be above the target. */
  progress: (stats: BadgeStats) => number;
}

/** Games with at least one round played: a win, a draw or a loss. */
const roundsPlayed = (game: GameStats) => game.wins + game.draws + game.losses > 0;

const gamesTried = (stats: BadgeStats) => stats.games.filter((g) => BADGE_GAMES.includes(g.game as (typeof BADGE_GAMES)[number]) && roundsPlayed(g)).length;

/** All the badges, in the order they are shown. */
export const BADGES: BadgeDef[] = [
  { id: 'first-win', target: 1, progress: (s) => s.wins },
  { id: 'wins-10', target: 10, progress: (s) => s.wins },
  { id: 'wins-50', target: 50, progress: (s) => s.wins },
  { id: 'one-game-10', target: 10, progress: (s) => Math.max(0, ...s.games.map((g) => g.wins)) },
  { id: 'explore-5', target: 5, progress: gamesTried },
  { id: 'explore-all', target: BADGE_GAMES.length, progress: gamesTried },
  { id: 'time-1h', target: 60 * 60, progress: (s) => s.seconds },
  { id: 'time-10h', target: 10 * 60 * 60, progress: (s) => s.seconds },
  { id: 'streak-7', target: 7, progress: (s) => s.streaks.longest },
  { id: 'streak-30', target: 30, progress: (s) => s.streaks.longest },
];

export interface BadgeState {
  def: BadgeDef;
  /** Progress capped at the target, so a progress bar never overflows. */
  progress: number;
  earned: boolean;
}

/** Every badge with the player's progress on it. */
export function badgeStates(stats: BadgeStats): BadgeState[] {
  return BADGES.map((def) => {
    const raw = def.progress(stats);
    return { def, progress: Math.min(raw, def.target), earned: raw >= def.target };
  });
}

/**
 * The ids of the badges the player has earned that they have not yet seen. The first time, when nothing has been seen,
 * every earned badge is treated as seen so an old player is not flooded with "new" badges.
 */
export function newlyEarned(earned: string[], seen: string[] | null): string[] {
  if (seen === null) return [];
  const known = new Set(seen);
  return earned.filter((id) => !known.has(id));
}
