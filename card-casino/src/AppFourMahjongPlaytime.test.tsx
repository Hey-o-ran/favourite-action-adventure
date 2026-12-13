// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { App } from './App';
import { WalletProvider } from './wallet';
import { SessionContext, type Session } from './session';
import { usePlaytime } from './statsRecorder';
import * as api from './api';

vi.mock('./statsRecorder', async (original) => ({
  ...(await original<typeof import('./statsRecorder')>()),
  usePlaytime: vi.fn(),
}));
vi.mock('./api', async (original) => ({
  ...(await original<typeof import('./api')>()),
  getBalance: vi.fn(),
  saveBalance: vi.fn(),
  listActiveEvents: vi.fn(),
  getLeaderboard: vi.fn(),
  claimEvent: vi.fn(),
}));

const session: Session = {
  idToken: 'tok',
  expiresAt: Date.now() + 60_000,
  user: { userId: 'u1', email: 'x@example.com', displayName: 'Ada', isAdmin: false },
};

beforeEach(() => {
  vi.resetAllMocks();
  window.localStorage.clear();
  vi.mocked(api.getBalance).mockResolvedValue({ balance: 1000, version: 0 });
  vi.mocked(api.saveBalance).mockImplementation(async (_token, req) => ({ balance: req.balance, version: req.version + 1 }));
});
afterEach(cleanup);

it('does not report four-player Mahjong playtime but keeps supported games enabled', async () => {
  const user = userEvent.setup();
  render(<SessionContext.Provider value={{ session, logout: vi.fn() }}><WalletProvider><App /></WalletProvider></SessionContext.Provider>);
  await screen.findByRole('button', { name: /menu/i });
  expect(usePlaytime).toHaveBeenLastCalledWith('blackjack', true);
  await user.click(screen.getByRole('button', { name: 'Mahjong' }));
  expect(usePlaytime).toHaveBeenLastCalledWith('mahjong-four', false);
  await user.click(screen.getByRole('button', { name: 'Blackjack' }));
  expect(usePlaytime).toHaveBeenLastCalledWith('blackjack', true);
});
