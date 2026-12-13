// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import * as api from '../api';
import { SpeedModes } from './SpeedRoomScreen';
import { loadSavedRoom, pileFor, speedStage, cardLabel } from './speedRoom';

vi.mock('../api', async (orig) => ({
  ...(await orig<typeof import('../api')>()),
  createSpeedRoom: vi.fn(),
  previewSpeedRoom: vi.fn(),
  joinSpeedRoom: vi.fn(),
  getSpeedRoom: vi.fn(),
  playSpeedCard: vi.fn(),
  leaveSpeedRoom: vi.fn(),
  getInvites: vi.fn(async () => ({ invites: [] })),
  getFriends: vi.fn(async () => ({ friends: [] })),
  dismissInvite: vi.fn(async () => {}),
}));

const CODE = 'ab12'.repeat(8);
const props = {
  userId: 'u0',
  token: 'tok',
  active: true,
  onUnauthorized: vi.fn(),
  balance: 5000,
  flushBalance: vi.fn(async () => {}),
  reloadBalance: vi.fn(async () => {}),
};

const card = (id: number, rank: number, suit = 0): api.SpeedCard => ({ id, rank, suit });

/** The host (seat 0) holds a 6 that fits the 5 on pile 0; the table has a 9 on pile 1. */
function race(over: Partial<api.SpeedMatchView> = {}): api.SpeedMatchView {
  return {
    version: 1,
    yourStock: 14,
    yourHand: [card(1, 6), card(2, 2)],
    theirStock: 13,
    theirHand: 4,
    piles: [[card(10, 5)], [card(11, 9)]],
    spare: 10,
    ...over,
  };
}
function roomView(over: Partial<api.SpeedRoomView> = {}): api.SpeedRoomView {
  return {
    code: CODE, host: 'u0', guest: 'u1', playerNames: ['Hana', 'Gus'], stake: 50, expiresAt: 4e12,
    seat: 0, started: true, match: race(), ...over,
  };
}

/** Opens "Play with a friend" as a player would, with the server answering every refresh with `latest`. */
function open(latest?: api.SpeedRoomView) {
  if (latest) {
    vi.mocked(api.getSpeedRoom).mockImplementation(async () => latest);
    window.localStorage.setItem(`card-casino.speed.room.${props.userId}`, latest.code);
  }
  const view = render(
    <SpeedModes {...props}>
      <p>solo game</p>
    </SpeedModes>,
  );
  if (!latest) fireEvent.click(screen.getByRole('button', { name: 'Play with a friend' }));
  return view;
}

beforeEach(() => {
  vi.resetAllMocks();
  props.flushBalance.mockResolvedValue(undefined);
  props.reloadBalance.mockResolvedValue(undefined);
  vi.mocked(api.getInvites).mockResolvedValue({ invites: [] });
  vi.mocked(api.getFriends).mockResolvedValue({ friends: [] } as never);
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('the lobby', () => {
  it('creates a free room and shows its code while the host waits', async () => {
    vi.mocked(api.createSpeedRoom).mockResolvedValue(roomView({ guest: undefined, playerNames: ['Hana'], started: false, match: undefined, stake: 0, seat: 0 }));
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Create room' }));
    await waitFor(() => expect(api.createSpeedRoom).toHaveBeenCalledWith('tok', 0));
    expect(await screen.findByText(CODE)).toBeInTheDocument();
    expect(screen.getByText('Waiting for a friend to join with this code.')).toBeInTheDocument();
    expect(loadSavedRoom('u0')).toBe(CODE);
  });

  it('sends the chosen stake and holds the balance first', async () => {
    vi.mocked(api.createSpeedRoom).mockResolvedValue(roomView({ stake: 50 }));
    open();
    fireEvent.click(screen.getByRole('button', { name: '50' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create room' }));
    await waitFor(() => expect(api.createSpeedRoom).toHaveBeenCalledWith('tok', 50));
    expect(props.flushBalance).toHaveBeenCalled();
    expect(props.reloadBalance).toHaveBeenCalled();
  });

  it('will not create a room the balance cannot cover', () => {
    render(<SpeedModes {...props} balance={20}><p>solo</p></SpeedModes>);
    fireEvent.click(screen.getByRole('button', { name: 'Play with a friend' }));
    fireEvent.click(screen.getByRole('button', { name: '100' }));
    expect(screen.getByRole('button', { name: 'Create room' })).toBeDisabled();
  });
});

describe('the race', () => {
  it('plays a card on the pile that takes it', async () => {
    vi.mocked(api.playSpeedCard).mockResolvedValue(roomView({ match: race({ version: 2 }) }));
    open(roomView());
    fireEvent.click(await screen.findByRole('button', { name: 'Play 6♠' }));
    await waitFor(() => expect(api.playSpeedCard).toHaveBeenCalledWith('tok', CODE, 1, 0));
  });

  it('does not send a card that fits no pile, and locks the hand for a moment', async () => {
    open(roomView());
    fireEvent.click(await screen.findByRole('button', { name: 'Play 2♠' }));
    expect(api.playSpeedCard).not.toHaveBeenCalled();
    expect(await screen.findByText('That card does not fit on any pile right now. Wait a second before you try again.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Play 6♠' })).toBeDisabled();
  });

  it('shows that the opponent got there first when the server refuses the move', async () => {
    vi.mocked(api.playSpeedCard).mockRejectedValue(new api.ApiError(409, 'ILLEGAL_MOVE', 'refused'));
    open(roomView());
    fireEvent.click(await screen.findByRole('button', { name: 'Play 6♠' }));
    expect(await screen.findByText('Your opponent got there first, so that card no longer fits. Check the table.')).toBeInTheDocument();
  });

  it('shows the opponent\'s stock and hand size, and never their cards', async () => {
    open(roomView());
    expect(await screen.findByText('Gus: 13 cards left in stock.')).toBeInTheDocument();
    expect(screen.getAllByText('?')).toHaveLength(4);
  });
});

describe('the end of a race', () => {
  it('says the winner won and asks for the coins to be reloaded', async () => {
    open(roomView({ settlement: { outcome: 'won', winner: 'u0' }, match: race({ yourStock: 0, yourHand: [] }) }));
    expect(await screen.findByText('You win! You emptied your stock first.')).toBeInTheDocument();
    await waitFor(() => expect(props.reloadBalance).toHaveBeenCalled());
    expect(loadSavedRoom('u0')).toBeNull();
  });

  it('says the opponent won when the other player emptied their stock first', async () => {
    open(roomView({ settlement: { outcome: 'won', winner: 'u1' } }));
    expect(await screen.findByText('Your opponent emptied their stock first.')).toBeInTheDocument();
  });
});

describe('small helpers', () => {
  it('names the card and finds the first pile that takes it', () => {
    expect(cardLabel(card(1, 1, 0))).toBe('A♠');
    expect(cardLabel(card(2, 13, 2))).toBe('K♦');
    expect(pileFor(card(1, 6), [[card(10, 5)], [card(11, 9)]])).toBe(0);
    expect(pileFor(card(1, 2), [[card(10, 5)], [card(11, 9)]])).toBe(-1);
  });

  it('reads the stage from what the server has said', () => {
    expect(speedStage(roomView({ started: false, match: undefined }))).toBe('waiting');
    expect(speedStage(roomView())).toBe('playing');
    expect(speedStage(roomView({ settlement: { outcome: 'refunded' } }))).toBe('over');
  });
});
