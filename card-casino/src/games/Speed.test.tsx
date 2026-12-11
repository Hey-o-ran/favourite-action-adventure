// @vitest-environment jsdom
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { WalletContext, useWallet, type WalletValue } from '../wallet';
import { Speed } from './Speed';

afterEach(cleanup);

/** A practice wallet without the server session, with the same wager and settle rules. */
function TestWallet({ children }: { children: ReactNode }) {
  const [balance, setBalance] = useState(1000);
  const current = useRef(1000);
  const wager = useCallback((amount: number) => {
    if (!Number.isInteger(amount) || amount <= 0 || amount > current.current) return false;
    current.current -= amount;
    setBalance(current.current);
    return true;
  }, []);
  const settle = useCallback((returned: number) => {
    current.current += Math.max(0, Math.floor(returned));
    setBalance(current.current);
  }, []);
  return <WalletContext.Provider value={{ balance, wager, settle } as WalletValue}>{children}</WalletContext.Provider>;
}

function Balance() {
  const { balance } = useWallet();
  return <p>Balance {balance}</p>;
}

function renderSpeed() {
  return render(<TestWallet><Balance /><Speed /></TestWallet>);
}

const playCards = () => screen.queryAllByRole('button', { name: /^Play / });

it('shows the stake and start controls, with the cards locked until the game starts', () => {
  renderSpeed();
  expect(screen.getByRole('heading', { name: 'Speed' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Start' })).toBeEnabled();
  expect(playCards()).toHaveLength(4);
  for (const card of playCards()) expect(card).toBeDisabled();
});

it('takes the stake when the game starts, counts down, then lets you play', async () => {
  const user = userEvent.setup();
  renderSpeed();
  expect(screen.getByText('Balance 1000')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Start' }));
  expect(screen.getByText('Balance 950')).toBeInTheDocument();
  expect(await screen.findByText('3')).toBeInTheDocument();
  for (const card of playCards()) expect(card).toBeDisabled();
  expect(await screen.findByText('Go!', {}, { timeout: 4000 })).toBeInTheDocument();
  await waitFor(() => { for (const card of playCards()) expect(card).toBeEnabled(); }, { timeout: 2000 });
});

it('locks your cards for one second after a wrong tap', async () => {
  const user = userEvent.setup();
  renderSpeed();
  await user.click(screen.getByRole('button', { name: 'Start' }));
  await screen.findByText('Go!', {}, { timeout: 4000 });
  await waitFor(() => { for (const card of playCards()) expect(card).toBeEnabled(); }, { timeout: 2000 });

  // Tap cards until one does not fit a pile. Every hand of four cards almost always has one that doesn't.
  let wrong = false;
  for (let attempt = 0; attempt < 4 && !wrong; attempt++) {
    const card = playCards().find(b => !b.hasAttribute('disabled'));
    if (!card) break;
    await user.click(card);
    wrong = screen.queryByText(/does not fit on any pile/) !== null;
  }
  expect(wrong).toBe(true);
  for (const card of playCards()) expect(card).toBeDisabled();
  await waitFor(() => { for (const card of playCards()) expect(card).toBeEnabled(); }, { timeout: 3000 });
});

it('does not start a game with a stake bigger than the balance', () => {
  const wallet = { balance: 10, wager: () => false, settle: () => {} } as unknown as WalletValue;
  render(<WalletContext.Provider value={wallet}><Speed /></WalletContext.Provider>);
  expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled();
});
