// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { LiarsDice, type LiarsDiceLabels } from './LiarsDice';
import { newMatch, type DiceMatch } from './liarsDiceRules';

vi.mock('./liarsDiceRules', async original => ({
  ...(await original<typeof import('./liarsDiceRules')>()),
  newMatch: vi.fn(),
  botAction: vi.fn(() => null),
}));

const labels: LiarsDiceLabels = {
  title: 'Dice', instructions: 'No wild dice', players: ['You', 'Bot A', 'Bot B'],
  yourDice: 'Your dice', diceRemaining: count => `${count} dice`,
  bidDescription: (player, quantity, face) => `${player}: ${quantity} of ${face}`,
  turnDescription: player => `Turn: ${player}`,
  resultDescription: (player, count) => `${player} lost; ${count} matching`,
  winnerDescription: player => `Winner: ${player}`,
  handDescription: player => `${player} hand`,
  dieDescription: face => `Die ${face}`,
  quantity: 'Quantity', face: 'Face', bid: 'Bid', challenge: 'Challenge',
  next: 'Next round', newGame: 'New game', reveal: 'Reveal', eliminated: 'Eliminated',
};

const base: DiceMatch = { dice: [[1, 1], [2], [3]], turn: 0, bid: null, reveal: null, winner: null };
beforeEach(() => { vi.mocked(newMatch).mockReturnValue(base); });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('shows only the player dice before a challenge and makes a legal bid', async () => {
  const user = userEvent.setup();
  render(<LiarsDice labels={labels} />);
  expect(screen.getAllByRole('img', { name: 'Die 1' })).toHaveLength(2);
  expect(screen.queryByRole('img', { name: 'Die 2' })).not.toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Quantity'), '2');
  await user.click(screen.getByRole('button', { name: 'Bid' }));
  expect(screen.getByText('You: 2 of 1')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Bid' })).toBeDisabled();
});

it('reveals all dice after a challenge and starts a new round', async () => {
  const user = userEvent.setup();
  vi.mocked(newMatch).mockReturnValue({ ...base, bid: { player: 1, quantity: 2, face: 1 } });
  render(<LiarsDice labels={labels} />);
  await user.click(screen.getByRole('button', { name: 'Challenge' }));
  expect(screen.getByText('You lost; 2 matching')).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'Die 2' })).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'Die 3' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Next round' }));
  expect(screen.queryByText('Reveal')).not.toBeInTheDocument();
  expect(screen.getByText('Turn: You')).toBeInTheDocument();
});
