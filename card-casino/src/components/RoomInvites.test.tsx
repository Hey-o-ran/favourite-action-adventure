// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, dismissInvite, getFriends, getInvites, getPlayerProfile, sendInvite } from '../api';
import { InviteFriend } from './InviteFriend';
import { RoomInvites } from './RoomInvites';

vi.mock('../api', async (original) => ({
  ...await original<typeof import('../api')>(),
  getInvites: vi.fn(),
  dismissInvite: vi.fn(),
  sendInvite: vi.fn(),
  getFriends: vi.fn(),
  getPlayerProfile: vi.fn(),
}));

const invite = { code: 'a'.repeat(32), from: 'u1', fromName: 'Ann', createdAt: '2026-12-10T00:00:00Z', expiresAt: 2e9 };

beforeEach(() => {
  vi.mocked(getInvites).mockResolvedValue({ invites: [
    { ...invite, game: 'landlord', stake: 50 },
    { ...invite, code: 'b'.repeat(32), fromName: 'Bob', game: 'blackjack', stake: 0 },
  ] });
  vi.mocked(dismissInvite).mockResolvedValue();
  vi.mocked(getFriends).mockResolvedValue({ connections: [{ userId: 'f1', state: 'accepted' }, { userId: 'f2', state: 'incoming' }] });
  vi.mocked(getPlayerProfile).mockResolvedValue({ displayName: 'Cat', createdAt: '2025-01-01T00:00:00Z', lastSeenAt: null });
  vi.mocked(sendInvite).mockResolvedValue();
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const lobby = (canAfford = true, onJoin = vi.fn()) => render(
  <RoomInvites token="token" game="landlord" active busy={false} canAfford={() => canAfford} onJoin={onJoin} onUnauthorized={vi.fn()} />,
);

describe('room invites', () => {
  it('lists only this game\'s invites, joins one and declines one', async () => {
    const onJoin = vi.fn();
    lobby(true, onJoin);
    await userEvent.click(await screen.findByRole('button', { name: "Join Ann's room" }));
    expect(onJoin).toHaveBeenCalledWith(invite.code);
    expect(screen.queryByText(/Bob/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: "Decline Ann's invite" }));
    expect(dismissInvite).toHaveBeenCalledWith('token', 'landlord', invite.code);
    expect(screen.queryByText(/Ann/)).not.toBeInTheDocument();
  });

  it('says how many coins joining will hold, when that is more than the stake', async () => {
    render(<RoomInvites token="token" game="landlord" active busy={false} canAfford={() => true} holdFor={(stake) => stake * 24} onJoin={vi.fn()} onUnauthorized={vi.fn()} />);
    expect(await screen.findByText(/Stake 50 per point. 1,200 coins are held if you join/)).toBeInTheDocument();
  });

  it('does not offer to join a room the balance cannot cover', async () => {
    lobby(false);
    expect(await screen.findByRole('button', { name: "Join Ann's room" })).toBeDisabled();
  });
});

describe('inviting a friend', () => {
  const open = async () => {
    render(<InviteFriend token="token" game="blackjack" code={invite.code} onUnauthorized={vi.fn()} />);
    expect(getFriends).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Invite friend' }));
    return screen.findByRole('button', { name: 'Invite Cat' });
  };

  it('lists accepted friends only and sends the invite', async () => {
    await userEvent.click(await open());
    expect(sendInvite).toHaveBeenCalledWith('token', 'f1', 'blackjack', invite.code);
    expect(await screen.findByRole('button', { name: 'Invite sent to Cat' })).toBeDisabled();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('says why an invite was refused', async () => {
    vi.mocked(sendInvite).mockRejectedValue(new ApiError(409, 'ROOM_NOT_JOINABLE', 'raw'));
    await userEvent.click(await open());
    expect(await screen.findByRole('alert')).toHaveTextContent('Your friend cannot join this room right now.');
  });
});
