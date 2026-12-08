// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { Mahjong } from './Mahjong';

vi.mock('./mahjongRules', async (original) => ({
  ...(await original<typeof import('./mahjongRules')>()),
  newBoard: () => [
    { id: 1, row: 0, col: 0, layer: 0, face: 0 },
    { id: 2, row: 1, col: 0, layer: 0, face: 0 },
    { id: 3, row: 2, col: 0, layer: 0, face: 1 },
    { id: 4, row: 3, col: 0, layer: 0, face: 1 },
  ],
}));

afterEach(cleanup);

it('removes matching free tiles and reports a cleared board', async () => {
  const user = userEvent.setup();
  render(<Mahjong />);
  expect(screen.getByText('4 tiles remaining.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Tile 1, row 1, column 1, layer 1' }));
  await user.click(screen.getByRole('button', { name: 'Tile 1, row 2, column 1, layer 1' }));
  expect(screen.getByText('2 tiles remaining.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Tile 2, row 3, column 1, layer 1' }));
  await user.click(screen.getByRole('button', { name: 'Tile 2, row 4, column 1, layer 1' }));
  expect(screen.getByText('You cleared the board!')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Shuffle remaining tiles' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'New game' }));
  expect(screen.getByText('4 tiles remaining.')).toBeInTheDocument();
});
