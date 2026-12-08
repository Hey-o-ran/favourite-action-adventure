// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { newDeck } from '../cards';
import { Cribbage, type CribbageLabels } from './Cribbage';
import { newCribbageGame, type CribbageGame } from './cribbageGame';

vi.mock('./cribbageGame', async original => ({
  ...(await original<typeof import('./cribbageGame')>()),
  newCribbageGame: vi.fn(),
}));

const labels: CribbageLabels = {
  title: 'Cribbage', instructions: 'Count to 121', players: ['You', 'Bot'],
  score: (p, n) => `${p} score ${n}`, dealer: p => `Dealer ${p}`,
  turn: p => `Turn ${p}`, winner: p => `Winner ${p}`,
  starter: 'Starter', hand: 'Your hand', crib: 'Crib',
  discardHelp: 'Choose two cards', discard: 'Discard', nextDeal: 'Next deal', newGame: 'New game',
  botCards: n => `Bot cards ${n}`, peggingCount: n => `Count ${n}`,
  cardName: card => `${card.rank} ${card.suit}`,
  lastPlay: (p, card, points) => `${p} played ${card}: ${points}`,
  skipped: p => `${p} says go`, endGo: 'Go', endLast: 'Last card', endThirtyOne: 'Thirty-one',
  countEvent: (p, crib, points) => `${p} ${crib ? 'crib' : 'hand'} ${points}`,
  scoreDetails: event => `Fifteens ${event.score.fifteens}`, heels: p => `${p} scores heels`,
};

let initial: CribbageGame;
beforeEach(async () => {
  const actual = await vi.importActual<typeof import('./cribbageGame')>('./cribbageGame');
  initial = actual.newCribbageGame(newDeck());
  vi.mocked(newCribbageGame).mockReturnValue(initial);
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('allows keyboard selection of two discards and starts pegging', async () => {
  const user = userEvent.setup();
  render(<Cribbage labels={labels} />);
  const first = screen.getByRole('button', { name: '1 clubs' });
  expect(screen.getByRole('button', { name: 'Discard' })).toBeDisabled();
  first.focus();
  await user.keyboard('{Enter}');
  expect(first).toHaveAttribute('aria-pressed', 'true');
  await user.click(screen.getByRole('button', { name: '3 clubs' }));
  await user.click(screen.getByRole('button', { name: 'Discard' }));
  expect(screen.getByText('Turn You')).toBeInTheDocument();
  expect(screen.getByText('Bot cards 4')).toBeInTheDocument();
  expect(screen.getByText('Count 0')).toBeInTheDocument();
  expect(screen.queryByText('Choose two cards')).not.toBeInTheDocument();
});

it('shows scoring details and starts the next deal', async () => {
  const user = userEvent.setup();
  const hand = initial.hands[0].slice(0, 4);
  const score = { fifteens: 2, pairs: 0, runs: 0, flush: 0, nobs: 0, total: 2 };
  vi.mocked(newCribbageGame).mockReturnValue({
    ...initial, phase: 'show', hands: [hand, initial.hands[1].slice(0, 4)],
    crib: [initial.hands[0][4], initial.hands[0][5], initial.hands[1][4], initial.hands[1][5]],
    countEvents: [{ player: 0, kind: 'hand', score }],
  });
  render(<Cribbage labels={labels} />);
  expect(screen.getByText('You hand 2')).toBeInTheDocument();
  expect(screen.getByText('Fifteens 2')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Next deal' }));
  expect(screen.getByText('Choose two cards')).toBeInTheDocument();
});
