// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getMyStats, getPlayerProfile } from '../api';
import { SessionContext, type Session } from '../session';
import { PlayerProfile } from './PlayerProfile';

vi.mock('../api', async (original) => ({
  ...await original<typeof import('../api')>(),
  getPlayerProfile: vi.fn(),
  getMyStats: vi.fn(),
}));

const session: Session = {
  idToken: 'token',
  expiresAt: 0,
  user: { userId: 'me', email: 'me@example.com', displayName: 'Me', isAdmin: false },
};

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const renderProfile = (id: string) => render(
  <SessionContext.Provider value={{ session, logout: vi.fn() }}>
    <PlayerProfile target={{ id, kind: 'account' }} onBack={vi.fn()} />
  </SessionContext.Provider>,
);

describe('badges on a profile', () => {
  it('shows the badges on your own profile', async () => {
    vi.mocked(getPlayerProfile).mockResolvedValue({ displayName: 'Me', createdAt: '2025-01-01T12:00:00Z', lastSeenAt: null });
    vi.mocked(getMyStats).mockResolvedValue({ wins: 0, draws: 0, losses: 0, seconds: 0, games: [], streaks: { current: 0, longest: 0 } });
    renderProfile('me');
    expect(await screen.findByRole('heading', { name: 'Badges' }, { timeout: 5000 })).toBeVisible();
    // The stats request can start after the heading is shown, so wait for it rather than checking straight away.
    await waitFor(() => expect(getMyStats).toHaveBeenCalledWith('token'));
  });

  it('does not show your badges on someone else\'s profile', async () => {
    vi.mocked(getPlayerProfile).mockResolvedValue({ displayName: 'Ada', createdAt: '2025-01-01T12:00:00Z', lastSeenAt: null });
    renderProfile('ada');
    expect(await screen.findByRole('heading', { name: 'Ada' }, { timeout: 5000 })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Badges' })).toBeNull();
    expect(getMyStats).not.toHaveBeenCalled();
  });

  it('lists the badges another player has earned, and skips ids it does not know', async () => {
    vi.mocked(getPlayerProfile).mockResolvedValue({
      displayName: 'Ada',
      createdAt: '2025-01-01T12:00:00Z',
      lastSeenAt: null,
      badges: ['first-win', 'time-1h', 'from-the-future'],
    });
    renderProfile('ada');
    expect(await screen.findByRole('heading', { name: 'Badges' }, { timeout: 5000 })).toBeVisible();
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(2);
    expect(getMyStats).not.toHaveBeenCalled();
  });

  it('says so when another player has no badges yet', async () => {
    vi.mocked(getPlayerProfile).mockResolvedValue({ displayName: 'Ada', createdAt: '2025-01-01T12:00:00Z', lastSeenAt: null, badges: [] });
    renderProfile('ada');
    expect(await screen.findByText('No badges yet.', undefined, { timeout: 5000 })).toBeVisible();
  });
});
