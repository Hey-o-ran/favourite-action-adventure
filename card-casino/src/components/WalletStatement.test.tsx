// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { getRankedBalance, getWalletStatement } from '../api';
import { WalletBalance, WalletStatement } from './WalletStatement';

vi.mock('../api', () => ({ getWalletStatement: vi.fn(), getRankedBalance: vi.fn() }));

test('switches between practice and ranked balances in both directions', async () => {
  vi.mocked(getRankedBalance).mockResolvedValue({ balance: 1004, version: 1 });
  render(<WalletBalance practice={15000} token="t" />);
  fireEvent.click(screen.getByRole('button', { name: /15,000 coins/ }));
  fireEvent.click(await screen.findByRole('button', { name: /1,004 coins/ }));
  expect(screen.getByRole('button', { name: /15,000 coins/ })).toBeInTheDocument();
});

test('can advance an empty page and resets pagination when the wallet changes', async () => {
  vi.mocked(getWalletStatement)
    .mockResolvedValueOnce({ wallet: 'practice', entries: [], next: 'cursor', retentionDays: 90, historyComplete: false })
    .mockResolvedValueOnce({ wallet: 'practice', entries: [{ id: '1', at: '2026-12-01T00:00:00Z', before: 1000, after: 1010, change: 10 }], retentionDays: 90, historyComplete: false })
    .mockResolvedValueOnce({ wallet: 'ranked', entries: [], retentionDays: 90, historyComplete: false });
  render(<WalletStatement token="test-token" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
  expect(await screen.findByText('+10')).toBeInTheDocument();
  expect(getWalletStatement).toHaveBeenLastCalledWith('test-token', 'practice', 'cursor');
  fireEvent.click(screen.getByRole('button', { name: 'Ranked coins' }));
  expect(await screen.findByText('No entries on this page.')).toBeInTheDocument();
  expect(getWalletStatement).toHaveBeenLastCalledWith('test-token', 'ranked', undefined);
  expect(screen.queryByText('+10')).not.toBeInTheDocument();
});

afterEach(cleanup);
