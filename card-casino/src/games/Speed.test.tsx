// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { Speed } from './Speed';

afterEach(cleanup);

it('deals a hand of four cards and starts a new game on request', async () => {
  const user = userEvent.setup();
  render(<Speed />);
  expect(screen.getByRole('heading', { name: 'Speed' })).toBeInTheDocument();
  const cards = screen.getAllByRole('button', { name: /^Play / });
  expect(cards).toHaveLength(4);
  await user.click(screen.getByRole('button', { name: 'New game' }));
  expect(screen.getAllByRole('button', { name: /^Play / })).toHaveLength(4);
});
