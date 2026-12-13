// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider, STORAGE_KEY } from '../i18n';
import { BOT_MS, FourMahjong } from './FourMahjong';
import type { Table } from './fourMahjongRules';

// Faces: 0-8 characters, 9-17 dots, 18-26 bamboo, 27-30 winds, 31-33 dragons.
const JUNK = [0, 3, 6, 10, 13, 16, 20, 23, 26, 27, 28, 29, 30];
const READY = [0, 1, 2, 12, 13, 14, 24, 25, 26, 27, 27, 27, 31]; // needs a red dragon
const table = (over: Partial<Table> = {}): Table => ({
  hands: [JUNK, JUNK, JUNK, JUNK], melds: [[], [], [], []], discards: [[], [], [], []],
  wall: [33, 33, 33, 32, 32, 32, 32], dealer: 0, turn: 0, phase: 'draw', ...over,
});
const play = (start: Table) => render(<LanguageProvider><FourMahjong deal={() => start} /></LanguageProvider>);
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const wait = (steps = 1) => { for (let i = 0; i < steps; i++) act(() => { vi.advanceTimersByTime(BOT_MS); }); };
const myTiles = () => within(screen.getByRole('group', { name: 'Your tiles' })).getAllByRole('button');

beforeEach(() => vi.useFakeTimers());
afterEach(() => { cleanup(); vi.useRealTimers(); window.localStorage.clear(); });

describe('Mahjong for four', () => {
  it('lets you draw, choose a tile and discard it, then the bots play until your turn', () => {
    play(table());
    expect(myTiles()).toHaveLength(13);
    click('Draw');
    expect(myTiles()).toHaveLength(14);
    expect(button('white dragon, just drawn')).toBeEnabled();
    expect(button('Discard')).toBeDisabled();
    click('North wind');
    click('Discard North wind');
    expect(myTiles()).toHaveLength(13);
    expect(within(screen.getByRole('list', { name: 'Your discards' })).getByText('North wind')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Draw' })).not.toBeInTheDocument();
    wait(10);
    expect(button('Draw')).toBeInTheDocument();
  });

  it('waits for your answer when you can take a discard', () => {
    const hand = [12, 12, ...JUNK.slice(0, 11)].sort((a, b) => a - b);
    play(table({ phase: 'claim', turn: 2, last: { by: 2, face: 12 }, discards: [[], [], [12], []], hands: [hand, JUNK, JUNK, JUNK] }));
    wait(5);
    expect(screen.getByText('Do you want the 4 of dots?')).toBeInTheDocument();
    click('Pung');
    expect(within(screen.getByRole('list', { name: 'Pung' })).getAllByText('4 of dots')).toHaveLength(3);
    expect(myTiles()).toHaveLength(11);
    expect(screen.getByText('Choose a tile, then press Discard.')).toBeInTheDocument();
  });

  it('carries on when you pass', () => {
    const hand = [12, 12, ...JUNK.slice(0, 11)].sort((a, b) => a - b);
    play(table({ phase: 'claim', turn: 2, last: { by: 2, face: 12 }, discards: [[], [], [12], []], hands: [hand, JUNK, JUNK, JUNK] }));
    click('Pass');
    expect(screen.queryByRole('button', { name: 'Pung' })).not.toBeInTheDocument();
    expect(myTiles()).toHaveLength(13);
  });

  it('wins with a drawn tile, shows every hand, then deals the next one', () => {
    play(table({ hands: [READY, JUNK, JUNK, JUNK], wall: [31, 33] }));
    expect(screen.queryByRole('list', { name: 'Tiles of Bot 1' })).not.toBeInTheDocument();
    click('Draw');
    click('Win!');
    expect(screen.getByText('Mahjong! You win with the tile you drew.')).toBeInTheDocument();
    expect(screen.getByText('Hands won: you 1, bots 0')).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Tiles of Bot 1' })).getAllByRole('listitem')).toHaveLength(13);
    click('Next hand');
    expect(button('Draw')).toBeInTheDocument();
  });

  it('wins with a discarded tile', () => {
    play(table({ phase: 'claim', turn: 3, last: { by: 3, face: 31 }, discards: [[], [], [], [31]], hands: [READY, JUNK, JUNK, JUNK] }));
    click('Win!');
    expect(screen.getByText('Mahjong! You win with the discarded tile.')).toBeInTheDocument();
  });

  it('says so when a bot wins or the tiles run out', () => {
    const bot = play(table({ turn: 1, hands: [JUNK, READY, JUNK, JUNK], wall: [31] }));
    wait(2);
    expect(screen.getByText('Bot 1 wins with the tile they drew.')).toBeInTheDocument();
    expect(screen.getByText('Hands won: you 0, bots 1')).toBeInTheDocument();
    bot.unmount();
    play(table({ wall: [] }));
    click('Draw');
    expect(screen.getByText('No tiles are left to draw, so nobody wins this hand.')).toBeInTheDocument();
  });

  it("hides a bot's hidden kong until the hand is over", () => {
    const melds: Table['melds'] = [[], [{ kind: 'kong', faces: [5, 5, 5, 5], concealed: true }], [], []];
    play(table({ melds, wall: [] }));
    expect(screen.getByText('Hidden kong')).toBeInTheDocument();
    expect(screen.queryByText('6 of characters')).not.toBeInTheDocument();
    click('Draw');
    expect(screen.getAllByText('6 of characters')).toHaveLength(4);
  });

  it('plays in Chinese', () => {
    window.localStorage.setItem(STORAGE_KEY, 'zh-CN');
    const { container } = play(table());
    click('摸牌');
    expect(container.textContent).not.toMatch(/[A-Za-z]{2,}/);
  });
});
