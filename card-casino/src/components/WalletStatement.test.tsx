// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { getWalletStatement } from '../api';
import { WalletBalance, WalletStatement } from './WalletStatement';

vi.mock('../i18n', () => ({ useI18n: () => ({ lang: 'en-GB' }) }));
vi.mock('../api', () => ({ getWalletStatement: vi.fn() }));

test('switches between supplied balances in both directions', () => {
  render(<WalletBalance practice={15000} ranked={1004} />);
  fireEvent.click(screen.getByRole('button', { name: '15,000 Practice coins' }));
  fireEvent.click(screen.getByRole('button', { name: '1,004 Ranked coins' }));
  expect(screen.getByRole('button', { name: '15,000 Practice coins' })).toBeInTheDocument();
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
