// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { Leaderboard } from './Leaderboard';
import { SessionContext, type Session } from '../session';
import { WalletContext, type WalletValue } from '../wallet';
import * as api from '../api';
import { ApiError, type WinningsBoardResponse } from '../api';

vi.mock('../api', async (orig) => {
  const actual = await orig<typeof import('../api')>();
  return { ...actual, getLeaderboard: vi.fn(), getWinningsBoard: vi.fn(), getLandlordBoard: vi.fn() };
});

const session: Session = {
  idToken: 'tok',
  expiresAt: Date.now() + 3_600_000,
  user: { userId: 'u1', email: 'ada@example.com', displayName: 'ada', isAdmin: false },
};
const logout = vi.fn();
const flush = vi.fn<() => Promise<void>>();
const wallet: WalletValue = {
  balance: 1000,
  wager: () => true,
  settle: () => {},
  flush: () => flush(),
  refresh: async () => {},
  status: 'saved',
  dismissNotice: () => {},
};

const renderBoards = () =>
  render(
    <SessionContext.Provider value={{ session, logout }}>
      <WalletContext.Provider value={wallet}>
        <Leaderboard />
      </WalletContext.Provider>
    </SessionContext.Provider>,
  );

const board = (over: Partial<WinningsBoardResponse> = {}): WinningsBoardResponse => ({
  period: 'week',
  wallet: 'practice',
  weekOf: '2026-12-07',
  entries: [
    { rank: 1, displayName: 'bob', won: 1200 },
    { rank: 2, displayName: 'ada', won: 300 },
    { rank: 3, displayName: 'cleo', won: -50 },
  ],
  you: { rank: 2, displayName: 'ada', won: 300 },
  total: 3,
  ...over,
});
const rows = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((r) => within(r).getAllByRole('cell').map((c) => c.textContent));

beforeEach(() => {
  vi.mocked(api.getLeaderboard).mockResolvedValue({ entries: [], total: 0 });
  vi.mocked(api.getWinningsBoard).mockResolvedValue(board());
  vi.mocked(api.getLandlordBoard).mockResolvedValue(board({ wallet: 'landlord' }));
  flush.mockReset();
  flush.mockResolvedValue(undefined);
  logout.mockReset();
});
afterEach(cleanup);

describe('the winnings board', () => {
  it('is a tab next to the coins board, and shows coins won this week with a plus for wins', async () => {
    renderBoards();
    await userEvent.click(screen.getByRole('button', { name: 'Winnings' }));
    expect(await screen.findByRole('heading', { name: 'Winnings board' })).toBeInTheDocument();
    expect(rows()).toEqual([
      ['1', 'bob', '+1,200'],
      ['2', 'ada (you)', '+300'],
      ['3', 'cleo', '-50'],
    ]);
    expect(api.getWinningsBoard).toHaveBeenLastCalledWith('tok', 'week', 'practice');
    expect(screen.getByText('Week starting 7 December 2026 (UTC).')).toBeInTheDocument();
  });

  it('saves your balance first on the practice board, and asks again for ranked and all time', async () => {
    renderBoards();
    await userEvent.click(screen.getByRole('button', { name: 'Winnings' }));
    await screen.findByRole('table');
    expect(flush).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Ranked coins' }));
    await userEvent.click(screen.getByRole('button', { name: 'All time' }));
    await screen.findByRole('table');
    expect(api.getWinningsBoard).toHaveBeenLastCalledWith('tok', 'all', 'ranked');
  });

  it('shows your own place below the table when you are outside the top', async () => {
    vi.mocked(api.getWinningsBoard).mockResolvedValue(board({ you: { rank: 14, displayName: 'ada', won: -20 }, entries: [{ rank: 1, displayName: 'bob', won: 5 }], total: 20 }));
    renderBoards();
    await userEvent.click(screen.getByRole('button', { name: 'Winnings' }));
    expect(await screen.findByText(/You're #/)).toHaveTextContent("You're #14 with -20.");
  });

  it('says when nobody is on the board, and offers to try again after an error', async () => {
    vi.mocked(api.getWinningsBoard).mockResolvedValueOnce(board({ entries: [], you: undefined, total: 0 }));
    renderBoards();
    await userEvent.click(screen.getByRole('button', { name: 'Winnings' }));
    expect(await screen.findByText('Nobody is on this board yet.')).toBeInTheDocument();
    vi.mocked(api.getWinningsBoard).mockRejectedValueOnce(new Error('down'));
    await userEvent.click(screen.getByRole('button', { name: 'Ranked coins' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the leaderboard');
  });

  it('signs out on a 401', async () => {
    vi.mocked(api.getWinningsBoard).mockRejectedValue(new ApiError(401, 'UNAUTHORIZED', 'no'));
    renderBoards();
    await userEvent.click(screen.getByRole('button', { name: 'Winnings' }));
    await vi.waitFor(() => expect(logout).toHaveBeenCalled());
  });
});

describe('the Landlord board', () => {
  it('ranks by coins won by default and can switch to hands won, with no plus sign on hands', async () => {
    renderBoards();
    await userEvent.click(screen.getByRole('button', { name: 'Landlord' }));
    expect(await screen.findByRole('heading', { name: 'Landlord board' })).toBeInTheDocument();
    expect(api.getLandlordBoard).toHaveBeenLastCalledWith('tok', 'week', 'coins');
    expect(rows()[0]).toEqual(['1', 'bob', '+1,200']);
    vi.mocked(api.getLandlordBoard).mockResolvedValue(board({ wallet: 'landlord', entries: [{ rank: 1, displayName: 'bob', won: 12 }], total: 1 }));
    await userEvent.click(screen.getByRole('button', { name: 'Hands won' }));
    expect(await screen.findByRole('columnheader', { name: 'Hands won' })).toBeInTheDocument();
    expect(api.getLandlordBoard).toHaveBeenLastCalledWith('tok', 'week', 'wins');
    expect(rows()[0]).toEqual(['1', 'bob', '12']);
  });

  it('does not save your balance first, since the server settles Landlord hands', async () => {
    renderBoards();
    // The coins board, which is showing first, saves your balance when it opens. Landlord should not add to that.
    await vi.waitFor(() => expect(flush).toHaveBeenCalled());
    flush.mockClear();
    await userEvent.click(screen.getByRole('button', { name: 'Landlord' }));
    await screen.findByRole('table');
    expect(flush).not.toHaveBeenCalled();
  });

  it('goes back to the coins board', async () => {
    renderBoards();
    await userEvent.click(screen.getByRole('button', { name: 'Landlord' }));
    await userEvent.click(screen.getByRole('button', { name: 'Coins' }));
    expect(await screen.findByRole('heading', { name: 'Leaderboard' })).toBeInTheDocument();
  });
});
