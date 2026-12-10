// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { WeeklyChallenges, challengeText } from './WeeklyChallenges';
import { useWallet, WalletProvider } from '../wallet';
import { SessionContext, type Session } from '../session';
import { translate } from '../i18n';
import * as api from '../api';
import { ApiError, type Challenge, type ChallengesResponse } from '../api';
import { fakeBalanceServer } from '../testBalanceServer';

vi.mock('../api', async (orig) => {
  const actual = await orig<typeof import('../api')>();
  return { ...actual, getBalance: vi.fn(), saveBalance: vi.fn(), getChallenges: vi.fn(), claimChallenge: vi.fn() };
});

const session: Session = {
  idToken: 'tok',
  expiresAt: Date.now() + 3_600_000,
  user: { userId: 'u1', email: 'ada@example.com', displayName: 'Ada', isAdmin: false },
};
const logout = vi.fn();
let server: ReturnType<typeof fakeBalanceServer>;

const play: Challenge = { id: 'play-30-minutes', title: 'Play for 30 minutes', measure: 'seconds', target: 1800, reward: 200, progress: 600, complete: false, claimed: false };
const winAny: Challenge = { id: 'win-10-any', title: 'Win 10', measure: 'wins', target: 10, reward: 250, progress: 10, complete: true, claimed: false };
const winLandlord: Challenge = { id: 'win-5-landlord', title: 'Win 5 Landlord', measure: 'wins', game: 'landlord', target: 5, reward: 300, progress: 9, complete: true, claimed: true };
const week = (over: Partial<ChallengesResponse> = {}): ChallengesResponse => ({
  week: '2026-12-07',
  endsAt: new Date(Date.now() + 3 * 86_400_000 + 4.5 * 3_600_000).toISOString(),
  challenges: [play, winAny, winLandlord],
  ...over,
});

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
        <WeeklyChallenges />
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
afterEach(cleanup);

describe('weekly challenges', () => {
  it('words each challenge in the player\'s language and shows progress, reward and time left', async () => {
    vi.mocked(api.getChallenges).mockResolvedValue(week());
    show();
    expect(await screen.findByRole('heading', { name: 'Weekly challenges' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText('Play for 30m')).toBeInTheDocument();
    expect(screen.getByText('Win 10 games of anything')).toBeInTheDocument();
    expect(screen.getByText('Win 5 games of Landlord (Dou Dizhu)')).toBeInTheDocument();
    expect(screen.getByText('10m of 30m')).toBeInTheDocument();
    expect(screen.getByText('Reward: 200 practice coins')).toBeInTheDocument();
    expect(screen.getByText(/New challenges start in 3d 4h/)).toBeInTheDocument();
  });

  it('offers Claim only on a finished challenge that is not claimed yet, and shows Claimed on the rest', async () => {
    vi.mocked(api.getChallenges).mockResolvedValue(week());
    show();
    await screen.findByRole('heading', { name: 'Weekly challenges' }, { timeout: 5000 });
    expect(screen.getAllByRole('button', { name: /claim/i })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Claim 250 coins' })).toBeInTheDocument();
    expect(screen.getByText('Claimed')).toBeInTheDocument();
  });

  it('claims after saving the play so far, keeps an unsaved bet, and adds the reward to the balance', async () => {
    vi.mocked(api.getChallenges).mockResolvedValue(week());
    vi.mocked(api.claimChallenge).mockImplementation(async () => {
      // The bet was saved before the claim.
      expect(server.state.balance).toBe(900);
      server.state.balance += 250;
      server.state.version += 1;
      return { challenge: { ...winAny, claimed: true }, amount: 250, balance: server.state.balance, version: server.state.version };
    });
    const user = show();
    await screen.findByRole('heading', { name: 'Weekly challenges' }, { timeout: 5000 });
    await user.click(screen.getByRole('button', { name: 'Bet' }));
    await user.click(screen.getByRole('button', { name: 'Claim 250 coins' }));
    expect(await screen.findByText('Balance 1150')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('250');
    expect(api.claimChallenge).toHaveBeenCalledWith('tok', 'win-10-any');
    expect(screen.queryByRole('button', { name: /claim/i })).not.toBeInTheDocument();
    expect(screen.getAllByText('Claimed')).toHaveLength(2);
  });

  it('explains a refused claim and then asks the server what the state is', async () => {
    vi.mocked(api.getChallenges).mockResolvedValue(week());
    vi.mocked(api.claimChallenge).mockRejectedValue(new ApiError(409, 'CHALLENGE_ALREADY_CLAIMED', 'no'));
    const user = show();
    await screen.findByRole('heading', { name: 'Weekly challenges' }, { timeout: 5000 });
    vi.mocked(api.getChallenges).mockResolvedValue(week({ challenges: [play, { ...winAny, claimed: true }, winLandlord] }));
    await user.click(screen.getByRole('button', { name: 'Claim 250 coins' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already claimed');
    expect(await screen.findAllByText('Claimed')).toHaveLength(2);
  });

  it('shows nothing on an older server, and signs out on a 401', async () => {
    vi.mocked(api.getChallenges).mockRejectedValue(new ApiError(404, 'NOT_FOUND', 'no'));
    const { container } = render(
      <SessionContext.Provider value={{ session, logout }}>
        <WalletProvider saveDelayMs={60_000}>
          <WeeklyChallenges />
        </WalletProvider>
      </SessionContext.Provider>,
    );
    await vi.waitFor(() => expect(api.getChallenges).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
    cleanup();
    vi.mocked(api.getChallenges).mockRejectedValue(new ApiError(401, 'UNAUTHORIZED', 'no'));
    show();
    await vi.waitFor(() => expect(logout).toHaveBeenCalled());
  });

  it('reads well in Chinese', () => {
    const t = (key: Parameters<typeof translate>[1], values?: Parameters<typeof translate>[2]) => translate('zh-CN', key, values);
    expect(challengeText(winLandlord, t)).toBe('在斗地主中赢 5 局');
    expect(challengeText(winAny, t)).toBe('任意游戏赢 10 局');
    expect(challengeText(play, t)).toContain('30');
  });

  it('uses the game id when it has no name of its own', () => {
    const t = (key: Parameters<typeof translate>[1], values?: Parameters<typeof translate>[2]) => translate('en-GB', key, values);
    expect(challengeText({ ...winLandlord, game: 'mystery' }, t)).toBe('Win 5 games of mystery');
  });
});
