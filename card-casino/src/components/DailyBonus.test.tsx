// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { DailyBonus } from './DailyBonus';
import { useWallet, WalletProvider } from '../wallet';
import { SessionContext, type Session } from '../session';
import * as api from '../api';
import { ApiError } from '../api';
import { fakeBalanceServer } from '../testBalanceServer';

vi.mock('../api', async (orig) => {
  const actual = await orig<typeof import('../api')>();
  return { ...actual, getBalance: vi.fn(), saveBalance: vi.fn(), getDailyBonus: vi.fn(), claimDailyBonus: vi.fn() };
});

const session: Session = {
  idToken: 'tok',
  expiresAt: Date.now() + 3_600_000,
  user: { userId: 'u1', email: 'ada@example.com', displayName: 'Ada', isAdmin: false },
};
const logout = vi.fn();
let server: ReturnType<typeof fakeBalanceServer>;

const open: api.DailyBonusStatus = { claimedToday: false, streak: 2, nextReward: 200, nextClaimAt: new Date().toISOString() };
const done: api.DailyBonusStatus = {
  claimedToday: true,
  streak: 3,
  nextReward: 250,
  nextClaimAt: new Date(Date.now() + 3_600_000).toISOString(),
};

function Balance() {
  const { balance, wager } = useWallet();
  return (
    <>
      <p>Balance {balance}</p>
      <button onClick={() => wager(100)}>Bet</button>
    </>
  );
}

function show() {
  render(
    <SessionContext.Provider value={{ session, logout }}>
      <WalletProvider saveDelayMs={60_000}>
        <Balance />
        <DailyBonus />
      </WalletProvider>
    </SessionContext.Provider>,
  );
  return userEvent.setup();
}

beforeEach(() => {
  vi.resetAllMocks();
  server = fakeBalanceServer(1000);
  vi.mocked(api.getBalance).mockImplementation(server.get);
  vi.mocked(api.saveBalance).mockImplementation(server.save);
});
afterEach(() => cleanup());

describe('daily bonus', () => {
  it('shows the streak and reward, and claiming adds the coins without losing an unsaved bet', async () => {
    vi.mocked(api.getDailyBonus).mockResolvedValue(open);
    vi.mocked(api.claimDailyBonus).mockImplementation(async () => {
      // The bet was saved before the claim.
      expect(server.state.balance).toBe(900);
      server.state.balance += 200;
      server.state.version += 1;
      return { ...done, amount: 200, balance: server.state.balance, version: server.state.version };
    });
    const user = show();
    expect(await screen.findByText(/streak: 2/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Bet' }));
    await user.click(screen.getByRole('button', { name: /claim 200 coins/i }));
    expect(await screen.findByText('Balance 1100')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('200');
    expect(screen.getByText(/streak: 3/i)).toBeInTheDocument();
    expect(screen.getByText(/next bonus: 250 coins/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /claim/i })).not.toBeInTheDocument();
  });

  it('shows no button once claimed today', async () => {
    vi.mocked(api.getDailyBonus).mockResolvedValue(done);
    show();
    expect(await screen.findByText(/next bonus: 250 coins/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /claim/i })).not.toBeInTheDocument();
  });

  it('shows nothing when the server has no daily bonus', async () => {
    vi.mocked(api.getDailyBonus).mockRejectedValue(new ApiError(404, 'UNKNOWN', 'Not Found'));
    show();
    await screen.findByText('Balance 1000');
    expect(screen.queryByText(/daily bonus/i)).not.toBeInTheDocument();
  });

  it('catches up when the bonus was already claimed somewhere else', async () => {
    vi.mocked(api.getDailyBonus).mockResolvedValueOnce(open).mockResolvedValue(done);
    vi.mocked(api.claimDailyBonus).mockImplementation(async () => {
      server.state.balance = 1200;
      server.state.version = 1;
      throw new ApiError(409, 'BONUS_ALREADY_CLAIMED', 'x');
    });
    const user = show();
    await user.click(await screen.findByRole('button', { name: /claim 200/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/already claimed/i);
    expect(await screen.findByText('Balance 1200')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /claim/i })).not.toBeInTheDocument();
  });

  it('keeps the button after a failure, so the player can try again', async () => {
    vi.mocked(api.getDailyBonus).mockResolvedValue(open);
    vi.mocked(api.claimDailyBonus).mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'x'));
    const user = show();
    await user.click(await screen.findByRole('button', { name: /claim 200/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not reach the server/i);
    expect(screen.getByRole('button', { name: /claim 200/i })).toBeEnabled();
  });

  it('logs out when the session has expired', async () => {
    vi.mocked(api.getDailyBonus).mockRejectedValue(new ApiError(401, 'UNAUTHORIZED', 'x'));
    show();
    await screen.findByText('Balance 1000');
    expect(logout).toHaveBeenCalled();
  });
});
