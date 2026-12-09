// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { BlackjackHistory } from './BlackjackHistory';
import { SessionContext, type Session } from '../session';
import * as api from '../api';
import { ApiError, type BlackjackMatch } from '../api';

vi.mock('../api', async (orig) => {
  const actual = await orig<typeof import('../api')>();
  return { ...actual, getBlackjackMatches: vi.fn(), getBlackjackOpponents: vi.fn() };
});

const session: Session = {
  idToken: 'tok',
  expiresAt: Date.now() + 3_600_000,
  user: { userId: 'u1', email: 'ada@example.com', displayName: 'ada', isAdmin: false },
};
const logout = vi.fn();

const match = (over: Partial<BlackjackMatch> = {}): BlackjackMatch => ({
  endedAt: Date.UTC(2026, 11, 8, 12, 30),
  mode: 'competitive',
  stake: 50,
  opponent: 'Bo',
  result: 'win',
  outcome: 'won',
  scores: { you: 6, opponent: 4 },
  rounds: 10,
  coins: 50,
  ...over,
});

const show = () =>
  render(
    <SessionContext.Provider value={{ session, logout }}>
      <BlackjackHistory />
    </SessionContext.Provider>,
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.getBlackjackOpponents).mockResolvedValue({ opponents: [] });
});
afterEach(cleanup);

describe('blackjack history', () => {
  it('lists your matches with the result, opponent, score, stake and coins', async () => {
    vi.mocked(api.getBlackjackMatches).mockResolvedValue({
      matches: [match(), match({ result: 'loss', outcome: 'won', opponent: 'Cy', coins: -50, scores: { you: 3, opponent: 7 } }), match({ result: 'draw', outcome: 'split', stake: 0, coins: 0, opponent: 'Di', scores: { you: 5, opponent: 5 } })],
    });
    show();
    expect(await screen.findByRole('heading', { name: 'Blackjack history' }, { timeout: 5000 })).toBeInTheDocument();
    const items = (await screen.findAllByRole('listitem')).map((li) => li.textContent);
    expect(items[0]).toContain('Won against Bo');
    expect(items[0]).toContain('6 to 4 over 10 round(s)');
    expect(items[0]).toContain('50 coins each');
    expect(items[0]).toContain('+50 coins');
    expect(items[1]).toContain('Lost against Cy');
    expect(items[1]).toContain('-50 coins');
    expect(items[2]).toContain('Draw against Di');
    expect(items[2]).toContain('Free play');
    expect(items[2]).not.toContain('coins');
  });

  it('says when someone left, whichever way round', async () => {
    vi.mocked(api.getBlackjackMatches).mockResolvedValue({
      matches: [match({ outcome: 'forfeit' }), match({ result: 'loss', outcome: 'forfeit', coins: -50 })],
    });
    show();
    expect(await screen.findByText('Won (they left)')).toBeInTheDocument();
    expect(screen.getByText('Lost (you left)')).toBeInTheDocument();
  });

  it('shows an empty message when there are no matches yet', async () => {
    vi.mocked(api.getBlackjackMatches).mockResolvedValue({ matches: [] });
    show();
    expect(await screen.findByText('No finished private matches yet.', undefined, { timeout: 5000 })).toBeInTheDocument();
  });

  it('asks for the next page with the cursor and adds older matches below', async () => {
    vi.mocked(api.getBlackjackMatches)
      .mockResolvedValueOnce({ matches: [match({ opponent: 'Bo' })], next: 'cur1' })
      .mockResolvedValueOnce({ matches: [match({ opponent: 'Old' })] });
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'Show older matches' }, { timeout: 5000 }));
    expect(await screen.findByText(/against Old/)).toBeInTheDocument();
    expect(api.getBlackjackMatches).toHaveBeenLastCalledWith('tok', 'cur1');
    expect(screen.getByText(/against Bo/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show older matches' })).not.toBeInTheDocument();
  });

  it('shows your record against each opponent', async () => {
    vi.mocked(api.getBlackjackMatches).mockResolvedValue({ matches: [match()] });
    vi.mocked(api.getBlackjackOpponents).mockResolvedValue({
      opponents: [{ opponent: 'Bo', matches: 5, wins: 3, losses: 1, draws: 1, coins: 120, lastPlayedAt: 1 }],
    });
    show();
    const heading = await screen.findByRole('heading', { name: 'Against each player' }, { timeout: 5000 });
    const list = heading.nextElementSibling as HTMLElement;
    expect(within(list).getByText('Bo')).toBeInTheDocument();
    expect(list).toHaveTextContent('5 match(es): 3 won, 1 lost, 1 drawn');
    expect(list).toHaveTextContent('+120 coins');
  });

  it('keeps the match list when the opponent record fails to load', async () => {
    vi.mocked(api.getBlackjackMatches).mockResolvedValue({ matches: [match()] });
    vi.mocked(api.getBlackjackOpponents).mockRejectedValue(new Error('down'));
    show();
    expect(await screen.findByText(/against Bo/, undefined, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Against each player' })).not.toBeInTheDocument();
  });

  it('offers to try again after an error, and signs out on a 401', async () => {
    vi.mocked(api.getBlackjackMatches).mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce({ matches: [match()] });
    const user = userEvent.setup();
    show();
    expect(await screen.findByRole('alert', undefined, { timeout: 5000 })).toHaveTextContent('Could not load your matches.');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/against Bo/)).toBeInTheDocument();
    cleanup();
    vi.mocked(api.getBlackjackMatches).mockRejectedValue(new ApiError(401, 'UNAUTHORIZED', 'no'));
    show();
    await vi.waitFor(() => expect(logout).toHaveBeenCalled());
  });
});
