// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { LanguageProvider, STORAGE_KEY } from '../i18n';
import { CribbageGameScreen } from './CribbageGameScreen';

afterEach(() => { cleanup(); localStorage.removeItem(STORAGE_KEY); });

it.each([
  ['en-GB', 'Cribbage', 'Choose two cards for the crib.', 'Discard'],
  ['zh-CN', '克里比奇', '选择两张牌放入庄家底牌。', '确认弃牌'],
])('renders the Cribbage screen in %s', (language, title, help, discard) => {
  localStorage.setItem(STORAGE_KEY, language);
  render(<LanguageProvider><CribbageGameScreen /></LanguageProvider>);
  expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
  expect(screen.getByText(help)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: discard })).toBeDisabled();
  expect(screen.getAllByRole('progressbar', { name: /0/ })).toHaveLength(2);
});
