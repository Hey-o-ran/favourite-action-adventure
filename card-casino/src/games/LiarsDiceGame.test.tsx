// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { LanguageProvider, STORAGE_KEY } from '../i18n';
import { LiarsDiceGame } from './LiarsDiceGame';
import type { LiarsDiceLabels } from './LiarsDice';

vi.mock('./LiarsDice', () => ({
  LiarsDice: ({ labels }: { labels: LiarsDiceLabels }) => <div>
    <p>{labels.diceRemaining(1)}</p>
    <p>{labels.bidDescription(labels.players[0], 2, 3)}</p>
    <p>{labels.turnDescription(labels.players[0])}</p>
    <p>{labels.resultDescription(labels.players[0], 2)}</p>
    <p>{labels.winnerDescription(labels.players[0])}</p>
  </div>,
}));

afterEach(() => { cleanup(); localStorage.clear(); });

it('uses natural player-specific English messages', () => {
  render(<LiarsDiceGame />);
  expect(screen.getByText('1 die remaining')).toBeInTheDocument();
  expect(screen.getByText('You bid 2 dice showing 3.')).toBeInTheDocument();
  expect(screen.getByText("It's your turn.")).toBeInTheDocument();
  expect(screen.getByText('You lose a die. Matching dice: 2.')).toBeInTheDocument();
  expect(screen.getByText('You win!')).toBeInTheDocument();
});

it('uses Chinese player-specific messages when Chinese is selected', () => {
  localStorage.setItem(STORAGE_KEY, 'zh-CN');
  render(<LanguageProvider><LiarsDiceGame /></LanguageProvider>);
  expect(screen.getByText('剩余 1 颗骰子')).toBeInTheDocument();
  expect(screen.getByText('你叫了 2 颗 3 点。')).toBeInTheDocument();
  expect(screen.getByText('轮到你。')).toBeInTheDocument();
  expect(screen.getByText('你失去一颗骰子。符合叫法的有 2 颗。')).toBeInTheDocument();
  expect(screen.getByText('你获胜！')).toBeInTheDocument();
});
