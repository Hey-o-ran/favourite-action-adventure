import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  actInLandlordRoom,
  changeDisplayName,
  claimLandlordForfeit,
  claimableAtOf,
  createLandlordRoom,
  dismissPlayerUpdate,
  getBalance,
  getDisplayName,
  getLandlordRoom,
  getPlayerUpdate,
  joinLandlordRoom,
  leaveLandlordRoom,
  previewLandlordRoom,
} from './api';

afterEach(() => vi.unstubAllGlobals());

it('reports a response body interrupted after headers as a network error', async () => {
  const body = new ReadableStream({
    start(controller) {
      controller.error(new TypeError('connection closed'));
    },
  });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body)));

  await expect(getBalance('test-token')).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
});

it('reads settings and submits a display name using the account API', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ displayName: 'Ada', cost: 1000, nextChangeAt: null })))
    .mockResolvedValueOnce(new Response(JSON.stringify({ displayName: 'Grace', cost: 1000, nextChangeAt: null, balance: 500, version: 3 })));
  vi.stubGlobal('fetch', fetchMock);

  expect(await getDisplayName('test-token')).toMatchObject({ displayName: 'Ada', cost: 1000 });
  expect(await changeDisplayName('test-token', 'Grace')).toMatchObject({ displayName: 'Grace', balance: 500, version: 3 });
  expect(fetchMock.mock.calls[0][0]).toMatch(/\/v1\/me\/display-name$/);
  expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'GET', headers: { authorization: 'Bearer test-token' } });
  expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: 'PUT', body: JSON.stringify({ displayName: 'Grace' }) });
});

it('fetches the player update and dismisses the encoded version with authentication', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ update: { version: 'v/1', message: 'Hello' } })))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);
  expect(await getPlayerUpdate('test-token')).toEqual({ update: { version: 'v/1', message: 'Hello' } });
  await dismissPlayerUpdate('test-token', 'v/1');
  expect(fetchMock.mock.calls[0][0]).toMatch(/\/v1\/me\/update$/);
  expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'GET', headers: { authorization: 'Bearer test-token' } });
  expect(fetchMock.mock.calls[1][0]).toMatch(/\/v1\/me\/update\/v%2F1\/dismiss$/);
  expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: 'POST', headers: { authorization: 'Bearer test-token' } });
});

describe('Landlord rooms', () => {
  const room = { code: 'a'.repeat(32), host: 'u1', players: ['u1'], seat: 0, stake: 50, escrow: 1200, expiresAt: 1, version: 0 };
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  it('creates a free room with no stake and a staked room with one', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => reply(room, 201));
    vi.stubGlobal('fetch', fetchMock);
    await createLandlordRoom('tok');
    await createLandlordRoom('tok', 50);
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/v1\/landlord\/rooms$/);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST', body: '{}', headers: { authorization: 'Bearer tok' } });
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: 'POST', body: JSON.stringify({ stake: 50 }) });
  });

  it('previews, joins and reads a room by its encoded code', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(reply({ code: 'a b', stake: 10, escrow: 240, seatsTaken: 1, expiresAt: 1, joined: false }))
      .mockResolvedValueOnce(reply(room))
      .mockResolvedValueOnce(reply(room));
    vi.stubGlobal('fetch', fetchMock);
    expect(await previewLandlordRoom('tok', 'a b')).toMatchObject({ escrow: 240, seatsTaken: 1 });
    await joinLandlordRoom('tok', 'a b');
    await getLandlordRoom('tok', 'a b');
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/v1\/landlord\/rooms\/a%20b\/preview$/);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'GET' });
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/rooms\/a%20b\/join$/);
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: 'POST' });
    expect(fetchMock.mock.calls[2][0]).toMatch(/\/rooms\/a%20b$/);
    expect(fetchMock.mock.calls[2][1]).toMatchObject({ method: 'GET' });
  });

  it('sends each action with the room version', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => reply(room));
    vi.stubGlobal('fetch', fetchMock);
    await actInLandlordRoom('tok', 'c', 4, { action: 'start' });
    await actInLandlordRoom('tok', 'c', 5, { action: 'bid', bid: 2 });
    await actInLandlordRoom('tok', 'c', 6, { action: 'play', cards: ['3S', '3H'] });
    await actInLandlordRoom('tok', 'c', 7, { action: 'start', fillWithBots: true });
    const bodies = fetchMock.mock.calls.map((call) => JSON.parse(call[1].body as string));
    expect(bodies).toEqual([
      { version: 4, action: 'start' },
      { version: 5, action: 'bid', bid: 2 },
      { version: 6, action: 'play', cards: ['3S', '3H'] },
      { version: 7, action: 'start', fillWithBots: true },
    ]);
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/rooms\/c\/actions$/);
  });

  it('leaves and claims a forfeit', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => reply(room));
    vi.stubGlobal('fetch', fetchMock);
    await leaveLandlordRoom('tok', 'c');
    await claimLandlordForfeit('tok', 'c');
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/rooms\/c\/leave$/);
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/rooms\/c\/claim-forfeit$/);
  });

  it('passes the server error code through so the screen can react to it', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply({ error: { code: 'ILLEGAL_MOVE', message: 'Those cards are not a valid combination' } }, 409)));
    const error = await actInLandlordRoom('tok', 'c', 1, { action: 'play', cards: ['3S'] }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: 'ILLEGAL_MOVE', message: 'Those cards are not a valid combination' });
  });

  it('reads when a TOO_EARLY claim could be made', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply({ error: { code: 'TOO_EARLY', message: 'They still have time to move.', details: { claimableAt: 1234 } } }, 409)));
    const error = await claimLandlordForfeit('tok', 'c').catch((e: unknown) => e);
    expect(claimableAtOf(error)).toBe(1234);
  });
});
