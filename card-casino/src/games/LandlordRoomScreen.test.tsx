// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import * as api from '../api';
import { LanguageProvider, STORAGE_KEY, translate } from '../i18n';
import { LandlordModes } from './LandlordRoomScreen';
import { loadSavedRoom } from './landlordRoom';

vi.mock('../api', async (orig) => ({
  ...(await orig<typeof import('../api')>()),
  createLandlordRoom: vi.fn(),
  previewLandlordRoom: vi.fn(),
  joinLandlordRoom: vi.fn(),
  getLandlordRoom: vi.fn(),
  actInLandlordRoom: vi.fn(),
  leaveLandlordRoom: vi.fn(),
  claimLandlordForfeit: vi.fn(),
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

function game(over: Partial<api.LandlordGameView> = {}): api.LandlordGameView {
  return { phase: 'playing', hand: [], cardCounts: [17, 17, 17], turn: 0, bids: [null, null, null], bombs: 0, multiplier: 1, redeals: 0, ...over };
}
function room(over: Partial<api.LandlordRoomView> = {}): api.LandlordRoomView {
  return { code: CODE, host: 'u0', players: ['u0'], seat: 0, stake: 50, escrow: 1200, expiresAt: 4e12, version: 1, ...over };
}
const three = { players: ['u0', 'u1', 'u2'] };

/** Opens the "Play with friends" mode, as a player would. The server answers every poll with the latest room. */
function open(latest?: api.LandlordRoomView, over: Partial<typeof props> = {}) {
  if (latest) {
    vi.mocked(api.getLandlordRoom).mockImplementation(async () => latest);
    window.localStorage.setItem(`card-casino.landlord.room.${over.userId ?? 'u0'}`, latest.code);
  }
  const view = render(
    <LandlordModes {...props} {...over}>
      <p>solo game</p>
    </LandlordModes>,
  );
  if (!latest) fireEvent.click(screen.getByRole('button', { name: 'Play with friends' }));
  return view;
}

const text = (re: RegExp | string) => screen.findByText(re);
const button = (name: RegExp | string) => screen.getByRole('button', { name });
const card = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  vi.resetAllMocks();
  props.flushBalance.mockResolvedValue(undefined);
  props.reloadBalance.mockResolvedValue(undefined);
  window.localStorage.clear();
});
afterEach(() => cleanup());

describe('the mode switch', () => {
  it('starts on the bots game and keeps it mounted while a room is open', () => {
    open();
    expect(screen.getByText('solo game')).not.toBeVisible();
    fireEvent.click(button('Play vs bots'));
    expect(screen.getByText('solo game')).toBeVisible();
  });

  it('opens the saved room again after a refresh', async () => {
    open(room({ ...three, game: game() }));
    expect(await screen.findByRole('group', { name: 'Your hand' })).toBeInTheDocument();
    expect(screen.getByText('solo game')).not.toBeVisible();
  });
});

describe('the lobby', () => {
  it('offers Free and the stakes, and says what is held', () => {
    open();
    for (const name of ['Free', '10', '25', '50', '100', '200', '400']) expect(button(name)).toBeInTheDocument();
    expect(screen.getByText('Free room: no coins are held.')).toBeInTheDocument();
    fireEvent.click(button('100'));
    expect(button('100')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Stake 100 per point. 2,400 coins are held from each player until the game ends.')).toBeInTheDocument();
  });

  it('will not create a room the balance cannot cover', () => {
    open(undefined, { balance: 1000 });
    fireEvent.click(button('50'));
    expect(screen.getByRole('alert')).toHaveTextContent('You need 1,200 coins');
    expect(button('Create room')).toBeDisabled();
    fireEvent.click(button('10'));
    expect(button('Create room')).toBeEnabled();
  });

  it('creates a room with the chosen stake, shows the code and remembers it', async () => {
    vi.mocked(api.createLandlordRoom).mockResolvedValue(room());
    vi.mocked(api.getLandlordRoom).mockImplementation(async () => room());
    open();
    fireEvent.click(button('50'));
    fireEvent.click(button('Create room'));
    expect(await screen.findByLabelText('Room code', { selector: 'p' })).toHaveTextContent(CODE);
    expect(api.createLandlordRoom).toHaveBeenCalledWith('tok', 50);
    expect(props.flushBalance).toHaveBeenCalled();
    expect(props.reloadBalance).toHaveBeenCalled();
    expect(loadSavedRoom('u0')).toBe(CODE);
  });

  it('creates a free room with no stake and reloads no balance', async () => {
    vi.mocked(api.createLandlordRoom).mockResolvedValue(room({ stake: 0, escrow: 0 }));
    vi.mocked(api.getLandlordRoom).mockImplementation(async () => room({ stake: 0, escrow: 0 }));
    open();
    fireEvent.click(button('Create room'));
    await text('Room code');
    expect(api.createLandlordRoom).toHaveBeenCalledWith('tok', 0);
    expect(props.reloadBalance).not.toHaveBeenCalled();
  });

  it('cleans a pasted code, checks the room and joins it', async () => {
    vi.mocked(api.previewLandlordRoom).mockResolvedValue({ code: CODE, stake: 25, escrow: 600, seatsTaken: 1, expiresAt: 4e12, joined: false });
    vi.mocked(api.joinLandlordRoom).mockResolvedValue(room({ seat: 1, players: ['u9', 'u0'], host: 'u9' }));
    vi.mocked(api.getLandlordRoom).mockImplementation(async () => room({ seat: 1, players: ['u9', 'u0'], host: 'u9' }));
    open();
    const input = screen.getByLabelText('Room code');
    expect(button('Join room')).toBeDisabled();
    fireEvent.change(input, { target: { value: ` ${CODE.toUpperCase().slice(0, 10)}\n${CODE.slice(10)} ` } });
    fireEvent.click(button('Check the room'));
    expect(await text('Stake 25 per point. 600 coins will be held from you until the game ends. 1 of 3 players are in.')).toBeInTheDocument();
    expect(api.previewLandlordRoom).toHaveBeenCalledWith('tok', CODE);
    fireEvent.click(button('Join room'));
    await text('Room code');
    expect(api.joinLandlordRoom).toHaveBeenCalledWith('tok', CODE);
  });

  it('will not join a room the balance cannot cover', async () => {
    vi.mocked(api.previewLandlordRoom).mockResolvedValue({ code: CODE, stake: 400, escrow: 9600, seatsTaken: 2, expiresAt: 4e12, joined: false });
    open(undefined, { balance: 100 });
    fireEvent.change(screen.getByLabelText('Room code'), { target: { value: CODE } });
    fireEvent.click(button('Check the room'));
    expect(await screen.findByRole('alert')).toHaveTextContent('You need 9,600 coins');
    expect(button('Join room')).toBeDisabled();
  });

  it('says so when the code is not a room code, or the room is not there', async () => {
    vi.mocked(api.previewLandlordRoom).mockRejectedValue(new api.ApiError(404, 'NOT_FOUND', 'Room not found'));
    open();
    fireEvent.change(screen.getByLabelText('Room code'), { target: { value: 'nonsense' } });
    expect(screen.getByText('That does not look like a room code.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Room code'), { target: { value: CODE } });
    fireEvent.click(button('Check the room'));
    expect(await screen.findByRole('alert')).toHaveTextContent('That room is not available');
  });
});

describe('the waiting room', () => {
  it('shows the code, the seats and that three players are needed', async () => {
    open(room());
    expect(await screen.findByText('1 of 3 players are in. Wait for more, or start now and let bots take the empty seats.')).toBeInTheDocument();
    expect(screen.getByLabelText('Room code', { selector: 'p' })).toHaveTextContent(CODE);
    const seats = screen.getByRole('list', { name: 'Players' });
    expect(within(seats).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['You · Host', 'Empty seat', 'Empty seat']);
    expect(screen.getByText('Stake 50 per point. 1,200 coins are held from each player until the game ends.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start game' })).not.toBeInTheDocument();
  });

  it('lets the host start once three have joined, sending the room version', async () => {
    open(room({ ...three, version: 4 }));
    vi.mocked(api.actInLandlordRoom).mockResolvedValue(room({ ...three, version: 5, game: game({ phase: 'bidding' }) }));
    fireEvent.click(await screen.findByRole('button', { name: 'Start game' }));
    await waitFor(() => expect(api.actInLandlordRoom).toHaveBeenCalledWith('tok', CODE, 4, { action: 'start' }));
  });

  it('lets the host start with bots when seats are empty, and says the bots stake nothing', async () => {
    open(room({ players: ['u0', 'u1'], version: 3 }));
    vi.mocked(api.actInLandlordRoom).mockResolvedValue(room({ players: ['u0', 'u1', 'bot:1'], version: 4, game: game({ phase: 'bidding' }) }));
    fireEvent.click(await screen.findByRole('button', { name: 'Start with bots' }));
    expect(screen.getByText('Bots stake no coins: the house covers their side.')).toBeInTheDocument();
    await waitFor(() => expect(api.actInLandlordRoom).toHaveBeenCalledWith('tok', CODE, 3, { action: 'start', fillWithBots: true }));
    expect(screen.queryByRole('button', { name: 'Start game' })).not.toBeInTheDocument();
  });

  it('lets the host start with bots from an empty room, with no bot note in a free room', async () => {
    open(room({ stake: 0, escrow: 0 }));
    expect(await screen.findByRole('button', { name: 'Start with bots' })).toBeInTheDocument();
    expect(screen.queryByText('Bots stake no coins: the house covers their side.')).not.toBeInTheDocument();
  });

  it('offers only Start game when three people are in', async () => {
    open(room(three));
    expect(await screen.findByRole('button', { name: 'Start game' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start with bots' })).not.toBeInTheDocument();
  });

  it('does not offer a guest to start with bots, and tells them the host can', async () => {
    open(room({ players: ['u9', 'u0'], host: 'u9', seat: 1 }));
    expect(await screen.findByText('2 of 3 players are in. The host can start now with bots in the empty seats.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Start/ })).not.toBeInTheDocument();
  });

  it('tags a bot at the table', async () => {
    open(room({ players: ['u0', 'bot:1', 'bot:2'], awaiting: 'u0', game: game({ turn: 0, hand: ['3S'], landlord: 0, bottom: [] }) }));
    await screen.findByRole('group', { name: 'Your hand' });
    expect(screen.getAllByText(/· Bot/)).toHaveLength(2);
  });

  it('makes a guest wait for the host', async () => {
    open(room({ ...three, seat: 1, host: 'u0' }));
    expect(await screen.findByText('All 3 players are in. Waiting for the host to start.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start game' })).not.toBeInTheDocument();
    const seats = within(screen.getByRole('list', { name: 'Players' })).getAllByRole('listitem');
    expect(seats[0]).toHaveTextContent('The player on your right · Host');
    expect(seats[1]).toHaveTextContent('You');
    expect(seats[2]).toHaveTextContent('The player on your left');
  });
});

describe('player names', () => {
  const names = ['Ada', 'Bo', 'Cy'];

  it('lists the players by name in the waiting room, with where they sit', async () => {
    open(room({ ...three, seat: 1, host: 'u0', playerNames: names }));
    await screen.findByText('All 3 players are in. Waiting for the host to start.');
    const seats = within(screen.getByRole('list', { name: 'Players' })).getAllByRole('listitem');
    expect(seats[0]).toHaveTextContent('Ada · on your right · Host');
    expect(seats[1]).toHaveTextContent('You');
    expect(seats[2]).toHaveTextContent('Cy · on your left');
  });

  it('shows the names at the table and in who the game is waiting for', async () => {
    open(room({ ...three, awaiting: 'u1', claimableAt: 1, playerNames: names, game: game({ phase: 'playing', hand: ['3S'], landlord: 0, bottom: [], turn: 1 }) }));
    await screen.findByRole('group', { name: 'Your hand' });
    expect(screen.getByText('Bo')).toBeInTheDocument();
    expect(screen.getByText('Cy')).toBeInTheDocument();
    expect(screen.getByText('Waiting for Bo.')).toBeInTheDocument();
    expect(screen.queryByText('The player on your left')).not.toBeInTheDocument();
  });

  it('falls back to where a player sits when the server has no name, and for a bot', async () => {
    open(room({ players: ['u0', 'u1', 'bot:1'], playerNames: ['Ada', 'Player', 'Bot'], awaiting: 'u0', game: game({ turn: 0, hand: ['3S'], landlord: 0, bottom: [] }) }));
    await screen.findByRole('group', { name: 'Your hand' });
    expect(screen.getByText('The player on your left')).toBeInTheDocument();
    expect(screen.getByText('The player on your right')).toBeInTheDocument();
    expect(screen.queryByText('Player')).not.toBeInTheDocument();
    expect(screen.getAllByText(/· Bot/)).toHaveLength(1);
  });
});

describe('bidding', () => {
  const bidding = (over: Partial<api.LandlordGameView> = {}, roomOver: Partial<api.LandlordRoomView> = {}) =>
    room({ ...three, awaiting: 'u0', claimableAt: 1, game: game({ phase: 'bidding', hand: ['3S', '4S', '5S'], turn: 0, ...over }), ...roomOver });

  it('offers only bids that beat the current one, and passing', async () => {
    open(bidding({ bid: 1, bids: [null, 1, 'pass'] }, { awaiting: 'u0', claimableAt: undefined }));
    expect(await screen.findByRole('button', { name: 'Bid 2' })).toBeInTheDocument();
    expect(button('Bid 3')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Bid 1' })).not.toBeInTheDocument();
    expect(button('Pass')).toBeInTheDocument();
    expect(screen.getByText('The player on your left: 1 · The player on your right: passed')).toBeInTheDocument();
  });

  it('sends a bid and a pass', async () => {
    open(bidding({}, { claimableAt: undefined }));
    // Still our turn after the bid (the server moved on one version), so the next request carries version 2.
    vi.mocked(api.actInLandlordRoom).mockResolvedValue(bidding({}, { version: 2, claimableAt: undefined }));
    fireEvent.click(await screen.findByRole('button', { name: 'Bid 2' }));
    await waitFor(() => expect(api.actInLandlordRoom).toHaveBeenCalledWith('tok', CODE, 1, { action: 'bid', bid: 2 }));
    await waitFor(() => expect(button('Pass')).toBeEnabled());
    fireEvent.click(button('Pass'));
    await waitFor(() => expect(api.actInLandlordRoom).toHaveBeenLastCalledWith('tok', CODE, 2, { action: 'pass' }));
  });

  it('shows no bid buttons when it is another player\'s turn', async () => {
    open(bidding({ turn: 1 }, { awaiting: 'u1', claimableAt: 4e12 }));
    expect(await screen.findByText('Waiting for the player on your left.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Bid/ })).not.toBeInTheDocument();
  });
});

describe('playing', () => {
  const hand = ['3S', '3H', '4S', '5S', '6S', '7S', '8S', 'KS', 'SJ', 'BJ'];
  const playing = (over: Partial<api.LandlordGameView> = {}, roomOver: Partial<api.LandlordRoomView> = {}) =>
    room({ ...three, awaiting: 'u0', claimableAt: 4e12, game: game({ hand, turn: 0, landlord: 0, bid: 2, multiplier: 2, bottom: ['2S', 'AS', 'KH'], ...over }), ...roomOver });

  it('shows your hand, the landlord, the multiplier and the other players\' card counts', async () => {
    open(playing({ cardCounts: [20, 17, 17] }));
    expect(await screen.findByRole('group', { name: 'Your hand' })).toBeInTheDocument();
    expect(screen.getByText('You are the landlord.')).toBeInTheDocument();
    expect(screen.getByText('Multiplier ×2')).toBeInTheDocument();
    expect(screen.getByText('The player on your left')).toBeInTheDocument();
    expect(screen.getAllByText('17 cards')).toHaveLength(2);
    expect(screen.getByText('Your turn.')).toBeInTheDocument();
    const bottom = within(screen.getByRole('group', { name: "Landlord's three cards" }));
    for (const name of ['2 of spades', 'A of spades', 'K of hearts']) expect(bottom.getByLabelText(name)).toBeInTheDocument();
  });

  it('enables Play only for a valid combination, and says why not', async () => {
    open(playing());
    await screen.findByRole('group', { name: 'Your hand' });
    expect(button('Play')).toBeDisabled();
    fireEvent.click(card('3 of spades'));
    expect(button('Play')).toBeEnabled();
    fireEvent.click(card('4 of spades'));
    expect(button('Play')).toBeDisabled();
    expect(screen.getByText('Those cards are not a valid combination.')).toBeInTheDocument();
    fireEvent.click(card('4 of spades'));
    fireEvent.click(card('3 of hearts'));
    expect(button('Play')).toBeEnabled();
  });

  it('sends the chosen cards by their server names', async () => {
    open(playing());
    vi.mocked(api.actInLandlordRoom).mockResolvedValue(room({ ...three, version: 2 }));
    await screen.findByRole('group', { name: 'Your hand' });
    fireEvent.click(card('3 of spades'));
    fireEvent.click(card('3 of hearts'));
    fireEvent.click(button('Play'));
    await waitFor(() => expect(api.actInLandlordRoom).toHaveBeenCalledWith('tok', CODE, 1, { action: 'play', cards: expect.arrayContaining(['3S', '3H']) }));
    const sent = vi.mocked(api.actInLandlordRoom).mock.calls[0][3] as { cards: string[] };
    expect(sent.cards).toHaveLength(2);
  });

  it('must beat the play on the table, and can pass only when there is one', async () => {
    open(playing({ trick: { by: 1, cards: ['9S', '9H'], type: 'pair' } }));
    await screen.findByRole('group', { name: 'Your hand' });
    expect(screen.getByText('The player on your left played')).toBeInTheDocument();
    expect(button('Pass')).toBeEnabled();
    fireEvent.click(card('3 of spades'));
    fireEvent.click(card('3 of hearts'));
    expect(button('Play')).toBeDisabled();
    expect(screen.getByText('That does not beat the last play.')).toBeInTheDocument();
    fireEvent.click(button('Clear'));
    fireEvent.click(card('Small joker'));
    fireEvent.click(card('Big joker'));
    expect(button('Play')).toBeEnabled();
  });

  it('cannot pass when leading', async () => {
    open(playing());
    await screen.findByRole('group', { name: 'Your hand' });
    expect(button('Pass')).toBeDisabled();
    expect(screen.getByText('No play yet: lead anything.')).toBeInTheDocument();
  });

  it('cannot play out of turn', async () => {
    open(playing({ turn: 1 }, { awaiting: 'u1' }));
    await screen.findByRole('group', { name: 'Your hand' });
    fireEvent.click(card('3 of spades'));
    expect(button('Play')).toBeDisabled();
    expect(screen.getByText('Waiting for the player on your left.')).toBeInTheDocument();
  });

  it('shows the server\'s refusal in words, not its raw text', async () => {
    open(playing());
    vi.mocked(api.actInLandlordRoom).mockRejectedValue(new api.ApiError(409, 'ILLEGAL_MOVE', 'You do not hold those cards'));
    await screen.findByRole('group', { name: 'Your hand' });
    fireEvent.click(card('3 of spades'));
    fireEvent.click(button('Play'));
    expect(await screen.findByRole('alert')).toHaveTextContent('The server did not accept that play.');
  });

  it('says the room changed when the version was stale', async () => {
    open(playing());
    vi.mocked(api.actInLandlordRoom).mockRejectedValue(new api.ApiError(409, 'VERSION_CONFLICT', 'The room changed'));
    await screen.findByRole('group', { name: 'Your hand' });
    fireEvent.click(card('3 of spades'));
    fireEvent.click(button('Play'));
    expect(await screen.findByRole('alert')).toHaveTextContent('The room changed before your move went through.');
  });
});

describe('leaving', () => {
  it.each([
    ['a guest before the deal', room({ players: ['u9', 'u0'], host: 'u9', seat: 1 }), 'Leave this room? You will get your coins back.'],
    ['the host before the deal', room(), 'Leave this room? This closes it for everyone, and everyone gets their coins back.'],
    ['a player in a staked game', room({ ...three, game: game() }), 'Leave now? You will lose the 1,200 coins held for you.'],
    ['a player in a free game', room({ ...three, stake: 0, escrow: 0, game: game() }), 'Leave now? The game ends.'],
  ])('asks first, saying what happens: %s', async (_name, latest, warning) => {
    open(latest);
    fireEvent.click(await screen.findByRole('button', { name: 'Leave room' }));
    expect(screen.getByRole('alert')).toHaveTextContent(warning);
    expect(api.leaveLandlordRoom).not.toHaveBeenCalled();
    fireEvent.click(button('Stay'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('leaves once confirmed, goes back to the lobby and forgets the room', async () => {
    open(room({ ...three, game: game() }));
    vi.mocked(api.leaveLandlordRoom).mockResolvedValue(room({ ...three, settlement: { outcome: 'forfeit', forfeitedBy: 'u0' } }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave room' }));
    fireEvent.click(button('Yes, leave'));
    expect(await screen.findByRole('button', { name: 'Create room' })).toBeInTheDocument();
    expect(api.leaveLandlordRoom).toHaveBeenCalledWith('tok', CODE);
    expect(loadSavedRoom('u0')).toBeNull();
    expect(props.reloadBalance).toHaveBeenCalled();
  });

  it('goes back to the lobby when the room is gone', async () => {
    open(room());
    vi.mocked(api.leaveLandlordRoom).mockRejectedValue(new api.ApiError(404, 'NOT_FOUND', 'Room not found'));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave room' }));
    fireEvent.click(button('Yes, leave'));
    expect(await screen.findByRole('button', { name: 'Create room' })).toBeInTheDocument();
  });
});

describe('a player who stops moving', () => {
  const stalled = (claimableAt: number) =>
    room({ ...three, awaiting: 'u1', claimableAt, game: game({ hand: ['3S'], turn: 1, landlord: 1, bottom: [] }) });

  it('counts down, then lets the others claim the win', async () => {
    open(stalled(Date.now() + 90_000));
    const claimButton = await screen.findByRole('button', { name: /^Claim win in 1:[0-9]{2}$/ });
    expect(claimButton).toBeDisabled();
    expect(screen.getByText('The player on your left has not moved yet. If they are away, you can claim the win.')).toBeInTheDocument();
  });

  it('claims when the time has come', async () => {
    open(stalled(Date.now() - 1000));
    vi.mocked(api.claimLandlordForfeit).mockResolvedValue(room({ ...three, version: 2, settlement: { outcome: 'forfeit', forfeitedBy: 'u1' } }));
    fireEvent.click(await screen.findByRole('button', { name: 'Claim win' }));
    await waitFor(() => expect(api.claimLandlordForfeit).toHaveBeenCalledWith('tok', CODE));
    expect(await screen.findByText('A player left or ran out of time, so they forfeited the game. The others win.')).toBeInTheDocument();
  });

  it('shows no claim button when you are the one who must move', async () => {
    open(room({ ...three, awaiting: 'u0', claimableAt: 1, game: game({ hand: ['3S'], turn: 0, landlord: 0, bottom: [] }) }));
    await screen.findByRole('group', { name: 'Your hand' });
    expect(screen.queryByRole('button', { name: /Claim win/ })).not.toBeInTheDocument();
  });
});

describe('when the game is over', () => {
  const over = (me: number, winner: 'landlord' | 'farmers', spring = false, stake = 50) =>
    room({
      ...three,
      seat: me,
      stake,
      escrow: stake * 24,
      settlement: { outcome: 'played', winner, multiplier: 4 },
      game: game({
        phase: 'over',
        landlord: 0,
        bottom: ['2S'],
        hand: [],
        cardCounts: [0, 5, 6],
        hands: [[], ['3S', '3H'], ['KS']],
        multiplier: 4,
        result: { winner, spring, multiplier: 4 },
      }),
    });

  it('says who won and what that means for you, shows every hand, and reloads the balance once', async () => {
    open(over(0, 'landlord'));
    expect(await screen.findByText('You won as the landlord! Multiplier ×4.')).toBeInTheDocument();
    expect(screen.getByText('The coins have been settled in your practice wallet.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: "Everyone's cards" })).toBeInTheDocument();
    expect(screen.getByLabelText('3 of spades')).toBeInTheDocument();
    await waitFor(() => expect(props.reloadBalance).toHaveBeenCalledTimes(1));
    expect(loadSavedRoom('u0')).toBeNull();
  });

  it('tells a farmer that lost', async () => {
    open(over(2, 'landlord'));
    expect(await screen.findByText('You lost as a farmer. Multiplier ×4.')).toBeInTheDocument();
  });

  it('mentions the spring bonus', async () => {
    open(over(1, 'farmers', true));
    expect(await screen.findByText('You won as a farmer! Multiplier ×4. The spring bonus doubled the multiplier.')).toBeInTheDocument();
  });

  it('reloads no balance for a free room, and goes back to the lobby on request', async () => {
    open(over(0, 'landlord', false, 0));
    await screen.findByText('You won as the landlord! Multiplier ×4.');
    expect(props.reloadBalance).not.toHaveBeenCalled();
    expect(screen.queryByText('The coins have been settled in your practice wallet.')).not.toBeInTheDocument();
    fireEvent.click(button('Back to the lobby'));
    expect(await screen.findByRole('button', { name: 'Create room' })).toBeInTheDocument();
  });

  it('explains a room that closed with everyone refunded', async () => {
    open(room({ ...three, settlement: { outcome: 'refunded' } }));
    expect(await screen.findByText('The room closed. Everyone got their coins back.')).toBeInTheDocument();
  });
});

describe('connection trouble', () => {
  it('goes back to the lobby, saying why, when the saved room no longer exists', async () => {
    window.localStorage.setItem(`card-casino.landlord.room.u0`, CODE);
    vi.mocked(api.getLandlordRoom).mockRejectedValue(new api.ApiError(404, 'NOT_FOUND', 'Room not found'));
    render(
      <LandlordModes {...props}>
        <p>solo game</p>
      </LandlordModes>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('That room is not available');
    expect(await screen.findByRole('button', { name: 'Create room' })).toBeInTheDocument();
    expect(loadSavedRoom('u0')).toBeNull();
  });

  it('signs out on an expired session', async () => {
    window.localStorage.setItem(`card-casino.landlord.room.u0`, CODE);
    vi.mocked(api.getLandlordRoom).mockRejectedValue(new api.ApiError(401, 'UNAUTHORIZED', 'Sign in'));
    render(
      <LandlordModes {...props}>
        <p>solo game</p>
      </LandlordModes>,
    );
    await waitFor(() => expect(props.onUnauthorized).toHaveBeenCalled());
  });

  it('keeps the room and says so when the network drops', async () => {
    window.localStorage.setItem(`card-casino.landlord.room.u0`, CODE);
    vi.mocked(api.getLandlordRoom).mockRejectedValue(new api.ApiError(0, 'NETWORK_ERROR', 'offline'));
    render(
      <LandlordModes {...props}>
        <p>solo game</p>
      </LandlordModes>,
    );
    expect(await screen.findByText('Could not reach the room. Check your connection; trying again.')).toBeInTheDocument();
    expect(loadSavedRoom('u0')).toBe(CODE);
  });
});

describe('in Chinese', () => {
  const t = (key: Parameters<typeof translate>[1], values?: Record<string, string | number>) => translate('zh-CN', key, values);

  it('shows the table, the seats and the leave warning in Chinese', async () => {
    window.localStorage.setItem(STORAGE_KEY, 'zh-CN');
    window.localStorage.setItem('card-casino.landlord.room.u0', CODE);
    vi.mocked(api.getLandlordRoom).mockImplementation(async () => room({ ...three, game: game() }));
    render(
      <LanguageProvider>
        <LandlordModes {...props}>
          <p>solo game</p>
        </LandlordModes>
      </LanguageProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: t('landlordRoom.leave') }));
    expect(screen.getByRole('alert')).toHaveTextContent(t('landlordRoom.leave.afterDealStaked', { escrow: '1,200' }));
    fireEvent.click(screen.getByRole('button', { name: t('landlordRoom.stay') }));
    expect(screen.getByText(t('landlordRoom.seat.left'))).toBeInTheDocument();
  });

  it('shows the lobby texts in Chinese', () => {
    window.localStorage.setItem(STORAGE_KEY, 'zh-CN');
    render(
      <LanguageProvider>
        <LandlordModes {...props}>
          <p>solo game</p>
        </LandlordModes>
      </LanguageProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: t('landlordRoom.title') }));
    expect(screen.getByText(t('landlordRoom.needThree'))).toBeInTheDocument();
    expect(screen.getByText(t('landlordRoom.heldFree'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: t('landlordRoom.stake.free') })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: t('landlordRoom.create') })).toBeInTheDocument();
  });
});
