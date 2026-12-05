// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMyStats, type MyStats } from '../api';
import { BADGES } from '../badges';
import { enGB } from '../i18n/en-GB';
import { zhCN } from '../i18n/zh-CN';
import { Badges, BADGE_TEXT } from './Badges';

vi.mock('../api', async (original) => ({
  ...await original<typeof import('../api')>(),
  getMyStats: vi.fn(),
}));

const SEEN = 'card-casino.badgesSeen.me';
const mine = (over: Partial<MyStats> = {}): MyStats => ({
  wins: 0, draws: 0, losses: 0, seconds: 0, games: [], streaks: { current: 0, longest: 0 }, ...over,
});
const card = (name: string) => screen.getByRole('heading', { name }).closest('li')!;

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('Badges', () => {
  it('shows earned and locked badges with their progress', async () => {
    vi.mocked(getMyStats).mockResolvedValue(mine({ wins: 3 }));
    render(<Badges token="token" userId="me" />);
    expect(await screen.findByRole('heading', { name: 'Badges' }, { timeout: 5000 })).toBeVisible();
    expect(getMyStats).toHaveBeenCalledWith('token');

    const first = within(card('First win'));
    expect(first.getByText('Earned')).toBeVisible();
    expect(first.getByText('1 of 1')).toBeVisible();

    const tenWins = within(card('Ten wins'));
    expect(tenWins.queryByText('Earned')).toBeNull();
    expect(tenWins.getByText('3 of 10')).toBeVisible();
  });

  it('shows time badges in hours and minutes', async () => {
    vi.mocked(getMyStats).mockResolvedValue(mine({ seconds: 1800 }));
    render(<Badges token="token" userId="me" />);
    await screen.findByRole('heading', { name: 'Badges' }, { timeout: 5000 });
    expect(within(card('An hour in')).getByText('30m of 1h')).toBeVisible();
  });

  it('marks badges earned since the last visit as New, once', async () => {
    window.localStorage.setItem(SEEN, JSON.stringify(['first-win']));
    vi.mocked(getMyStats).mockResolvedValue(mine({ wins: 10 }));
    const { unmount } = render(<Badges token="token" userId="me" />);
    await screen.findByRole('heading', { name: 'Badges' }, { timeout: 5000 });
    expect(within(card('Ten wins')).getByText('New')).toBeVisible();
    expect(within(card('First win')).queryByText('New')).toBeNull();
    unmount();

    render(<Badges token="token" userId="me" />);
    await screen.findByRole('heading', { name: 'Badges' }, { timeout: 5000 });
    expect(screen.queryByText('New')).toBeNull();
  });

  it('does not mark anything New on the first ever visit', async () => {
    vi.mocked(getMyStats).mockResolvedValue(mine({ wins: 10 }));
    render(<Badges token="token" userId="me" />);
    await screen.findByRole('heading', { name: 'Badges' }, { timeout: 5000 });
    expect(screen.queryByText('New')).toBeNull();
    expect(screen.getAllByText('Earned')).toHaveLength(2);
  });

  it('keeps the New marks separate for each player on the same browser', async () => {
    // Ada has already seen her first win. Bob has seen nothing yet, so his own first win is new to him.
    window.localStorage.setItem('card-casino.badgesSeen.ada', JSON.stringify(['first-win']));
    window.localStorage.setItem('card-casino.badgesSeen.bob', JSON.stringify([]));
    vi.mocked(getMyStats).mockResolvedValue(mine({ wins: 1 }));
    render(<Badges token="token" userId="bob" />);
    await screen.findByRole('heading', { name: 'Badges' }, { timeout: 5000 });
    expect(within(card('First win')).getByText('New')).toBeVisible();
    expect(JSON.parse(window.localStorage.getItem('card-casino.badgesSeen.bob')!)).toEqual(['first-win']);
    expect(JSON.parse(window.localStorage.getItem('card-casino.badgesSeen.ada')!)).toEqual(['first-win']);
  });

  it('says so when the badges cannot be loaded', async () => {
    vi.mocked(getMyStats).mockRejectedValue(new Error('offline'));
    render(<Badges token="token" userId="me" />);
    expect(await screen.findByRole('alert', {}, { timeout: 5000 })).toHaveTextContent('Could not load badges.');
  });

  it('still works when the browser blocks storage', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.mocked(getMyStats).mockResolvedValue(mine({ wins: 1 }));
    render(<Badges token="token" userId="me" />);
    expect(await screen.findByText('Earned', {}, { timeout: 5000 })).toBeVisible();
    vi.restoreAllMocks();
  });
});

describe('badge text', () => {
  it('has a name and description in both languages for every badge', () => {
    for (const badge of BADGES) {
      const text = BADGE_TEXT[badge.id];
      expect(text, badge.id).toBeDefined();
      for (const key of [text.name, text.description]) {
        expect(enGB[key], key).toBeTruthy();
        expect(zhCN[key], key).toBeTruthy();
      }
    }
  });
});
