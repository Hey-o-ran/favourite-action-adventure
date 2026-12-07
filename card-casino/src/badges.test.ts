import { describe, expect, it } from 'vitest';
import { BADGE_GAMES, BADGES, badgeStates, newlyEarned, type BadgeStats } from './badges';

const none: BadgeStats = { wins: 0, seconds: 0, games: [], streaks: { current: 0, longest: 0 } };
const stats = (over: Partial<BadgeStats>): BadgeStats => ({ ...none, ...over });
const game = (name: string, wins = 0, draws = 0, losses = 0, seconds = 0) => ({ game: name, wins, draws, losses, seconds });
const earnedIds = (s: BadgeStats) => badgeStates(s).filter((b) => b.earned).map((b) => b.def.id);

describe('badges', () => {
  it('has nothing earned for a new player', () => {
    expect(earnedIds(none)).toEqual([]);
    expect(badgeStates(none).every((b) => b.progress === 0)).toBe(true);
  });

  it('gives the first win badge on the first win', () => {
    expect(earnedIds(stats({ wins: 1 }))).toEqual(['first-win']);
  });

  it('counts wins in total for the winning milestones', () => {
    expect(earnedIds(stats({ wins: 9 }))).not.toContain('wins-10');
    expect(earnedIds(stats({ wins: 10 }))).toContain('wins-10');
    expect(earnedIds(stats({ wins: 50 }))).toContain('wins-50');
  });

  it('gives the one-game badge for 10 wins in a single game, not spread across games', () => {
    const spread = stats({ wins: 20, games: [game('blackjack', 5), game('slots', 5), game('roulette', 5), game('holdem', 5)] });
    expect(earnedIds(spread)).not.toContain('one-game-10');
    expect(earnedIds(stats({ wins: 10, games: [game('blackjack', 10)] }))).toContain('one-game-10');
  });

  it('counts a game as tried only when a round was played in it', () => {
    const timeOnly = stats({ games: [game('blackjack', 0, 0, 0, 600), game('slots', 1)] });
    expect(badgeStates(timeOnly).find((b) => b.def.id === 'explore-5')!.progress).toBe(1);
  });

  it('ignores games that are not in the catalogue when counting tried games', () => {
    const unknown = stats({ games: ['blackjack', 'chess', 'snake', 'poker', 'bingo'].map((g) => game(g, 1)) });
    expect(badgeStates(unknown).find((b) => b.def.id === 'explore-5')!.progress).toBe(1);
  });

  it('gives the explore badges for 5 games and for every game', () => {
    const five = BADGE_GAMES.slice(0, 5).map((g) => game(g, 1));
    expect(earnedIds(stats({ games: five }))).toContain('explore-5');
    expect(earnedIds(stats({ games: five }))).not.toContain('explore-all');
    const all = BADGE_GAMES.map((g) => game(g, 0, 1));
    expect(earnedIds(stats({ games: all }))).toContain('explore-all');
  });

  it('gives the time badges at exactly 1 hour and 10 hours of play', () => {
    expect(earnedIds(stats({ seconds: 3599 }))).not.toContain('time-1h');
    expect(earnedIds(stats({ seconds: 3600 }))).toContain('time-1h');
    expect(earnedIds(stats({ seconds: 36_000 }))).toContain('time-10h');
  });

  it('uses the longest daily bonus streak, so a broken streak keeps its badge', () => {
    expect(earnedIds(stats({ streaks: { current: 0, longest: 7 } }))).toContain('streak-7');
    expect(earnedIds(stats({ streaks: { current: 6, longest: 6 } }))).not.toContain('streak-7');
  });

  it('caps progress at the target so bars never overflow', () => {
    const state = badgeStates(stats({ wins: 120 })).find((b) => b.def.id === 'wins-50')!;
    expect(state.progress).toBe(50);
    expect(state.earned).toBe(true);
  });

  it('gives every badge a unique id', () => {
    const ids = BADGES.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('newlyEarned', () => {
  it('marks nothing as new on the first visit', () => {
    expect(newlyEarned(['first-win'], null)).toEqual([]);
  });

  it('returns the earned badges that were not seen before', () => {
    expect(newlyEarned(['first-win', 'wins-10'], ['first-win'])).toEqual(['wins-10']);
    expect(newlyEarned(['first-win'], ['first-win'])).toEqual([]);
  });
});
