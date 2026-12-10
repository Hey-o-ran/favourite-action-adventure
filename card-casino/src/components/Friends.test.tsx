// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, changeFriend, getFriends, getPlayerProfile } from '../api';
import { SessionContext, type Session } from '../session';
import { Friends } from './Friends';

vi.mock('../api', async (original) => ({
  ...await original<typeof import('../api')>(),
  getFriends: vi.fn(),
  changeFriend: vi.fn(),
  getPlayerProfile: vi.fn(),
}));

const ME = '00000000-0000-4000-8000-000000000001';
const ANN = '00000000-0000-4000-8000-00000000000a';
const BOB = '00000000-0000-4000-8000-00000000000b';
const CAT = '00000000-0000-4000-8000-00000000000c';
const NAMES: Record<string, string> = { [ANN]: 'Ann', [BOB]: 'Bob' };

const session: Session = {
  idToken: 'token',
  expiresAt: 0,
  user: { userId: ME, email: 'me@example.com', displayName: 'Me', isAdmin: false },
};
const logout = vi.fn();
const renderFriends = () => render(
  <SessionContext.Provider value={{ session, logout }}>
    <Friends />
  </SessionContext.Provider>,
);

beforeEach(() => {
  vi.mocked(getFriends).mockResolvedValue({ connections: [
    { userId: ANN, state: 'incoming' }, { userId: BOB, state: 'accepted' }, { userId: CAT, state: 'outgoing' },
  ] });
  vi.mocked(getPlayerProfile).mockImplementation(async (_token, id) => {
    if (!NAMES[id]) throw new ApiError(404, 'USER_NOT_FOUND', 'No such user');
    return { displayName: NAMES[id], createdAt: '2025-01-01T00:00:00Z', lastSeenAt: null };
  });
  vi.mocked(changeFriend).mockResolvedValue();
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('friends', () => {
  it('lists requests and friends by name, and a player with no profile as "A player"', async () => {
    renderFriends();
    expect(await screen.findByText('Ann')).toBeVisible();
    expect(await screen.findByText('Bob')).toBeVisible();
    expect(screen.getByText('A player')).toBeVisible();
    expect(screen.getByText('Waiting for a reply')).toBeVisible();
    expect(screen.getByText(ME)).toBeVisible();
  });

  it('accepts and declines a request, then loads the list again', async () => {
    renderFriends();
    await userEvent.click(await screen.findByRole('button', { name: 'Accept Ann' }));
    expect(changeFriend).toHaveBeenCalledWith('token', ANN, 'accept');
    await waitFor(() => expect(getFriends).toHaveBeenCalledTimes(2));
    await userEvent.click(screen.getByRole('button', { name: 'Decline Ann' }));
    expect(changeFriend).toHaveBeenCalledWith('token', ANN, 'decline');
    // Names already read are not asked for again.
    expect(vi.mocked(getPlayerProfile).mock.calls.filter(([, id]) => id === ANN)).toHaveLength(1);
  });

  it('removes a friend only after a second press', async () => {
    renderFriends();
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Bob' }));
    expect(changeFriend).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, remove Bob' }));
    expect(changeFriend).toHaveBeenCalledWith('token', BOB, 'remove');
  });

  it('sends a request to a pasted ID', async () => {
    renderFriends();
    await userEvent.type(screen.getByLabelText("Friend's player ID"), `  ${ANN.toUpperCase()} `);
    await userEvent.click(screen.getByRole('button', { name: 'Send request' }));
    expect(changeFriend).toHaveBeenCalledWith('token', ANN, 'send');
    expect(await screen.findByText('Request sent.')).toBeVisible();
  });

  it.each([
    ['not-an-id', 'That is not a player ID.'],
    [ME, 'That is your own ID.'],
  ])('does not send %s', async (value, text) => {
    renderFriends();
    await userEvent.type(screen.getByLabelText("Friend's player ID"), value);
    await userEvent.click(screen.getByRole('button', { name: 'Send request' }));
    expect(screen.getByRole('alert')).toHaveTextContent(text);
    expect(changeFriend).not.toHaveBeenCalled();
  });

  it('says why a request was refused', async () => {
    vi.mocked(changeFriend).mockRejectedValue(new ApiError(404, 'USER_NOT_FOUND', 'raw'));
    renderFriends();
    await userEvent.type(screen.getByLabelText("Friend's player ID"), ANN);
    await userEvent.click(screen.getByRole('button', { name: 'Send request' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No player has that ID.');
  });

  it('offers to try again when the list cannot load, and logs out when the session has ended', async () => {
    vi.mocked(getFriends).mockRejectedValueOnce(new ApiError(500, 'UNKNOWN', 'raw'));
    renderFriends();
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Bob')).toBeVisible();

    cleanup();
    vi.mocked(getFriends).mockRejectedValue(new ApiError(401, 'UNAUTHORIZED', 'raw'));
    renderFriends();
    await waitFor(() => expect(logout).toHaveBeenCalled());
  });
});
