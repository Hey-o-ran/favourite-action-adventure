// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as api from '../api';
import { useCosmetics } from '../cosmetics';
import { Shop } from './Shop';

const reply: api.Cosmetics = {
  current: { cardBack: 'arcazo' },
  level: 6,
  items: [
    { kind: 'cardBack', id: 'arcazo', level: 6, unlocked: true },
    { kind: 'cardFace', id: 'midnight', level: 4, unlocked: true },
    { kind: 'cardFace', id: 'gilded', level: 15, unlocked: false },
  ],
};

function Harness() {
  return <Shop cosmetics={useCosmetics('token')} />;
}

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('shows the saved choice, offers unlocked items and saves a new one', async () => {
  vi.spyOn(api, 'getCosmetics').mockResolvedValue(reply);
  const choose = vi.spyOn(api, 'chooseCosmetic').mockResolvedValue();
  render(<Harness />);
  await screen.findByText(/overall level: 6/);
  expect(document.documentElement.dataset.cardBack).toBe('arcazo');
  expect(screen.getByText('Unlocks at level 15')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Use Midnight' }));
  expect(document.documentElement.dataset.cardFace).toBe('midnight');
  await waitFor(() => expect(choose).toHaveBeenCalledWith('token', 'cardFace', 'midnight'));
});

it('drops an item left on the device that this account has not unlocked', async () => {
  localStorage.setItem('card-casino.card-appearance', JSON.stringify({ face: 'gilded', back: 'red' }));
  vi.spyOn(api, 'getCosmetics').mockResolvedValue({ ...reply, current: {} });
  render(<Harness />);
  await screen.findByText(/overall level: 6/);
  expect(document.documentElement.dataset.cardFace).toBe('classic');
  expect(document.documentElement.dataset.cardBack).toBe('red');
});

it('keeps the choice on the device when the account cannot be reached', async () => {
  vi.spyOn(api, 'getCosmetics').mockRejectedValue(new Error('offline'));
  vi.spyOn(api, 'chooseCosmetic').mockRejectedValue(new Error('offline'));
  render(<Harness />);
  await screen.findByText(/Couldn't load/);
  fireEvent.click(screen.getByRole('button', { name: 'Use Ivory' }));
  await screen.findByText(/Couldn't save/);
  expect(document.documentElement.dataset.cardFace).toBe('ivory');
});

it('puts the old choice back when the server says the item is locked', async () => {
  vi.spyOn(api, 'getCosmetics').mockResolvedValue({ ...reply, current: {} });
  const choose = vi.spyOn(api, 'chooseCosmetic').mockRejectedValue(new api.ApiError(409, 'COSMETIC_LOCKED', 'locked'));
  render(<Harness />);
  fireEvent.click(await screen.findByRole('button', { name: 'Use Midnight' }));
  await waitFor(() => expect(choose).toHaveBeenCalled());
  await waitFor(() => expect(document.documentElement.dataset.cardFace).toBe('classic'));
});

it('saves choices of one kind in order, and only reads the account once they are saved', async () => {
  const get = vi.spyOn(api, 'getCosmetics').mockResolvedValue({ ...reply, current: {} });
  let finish = () => {};
  const choose = vi.spyOn(api, 'chooseCosmetic')
    .mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve; }))
    .mockResolvedValue();
  let state!: ReturnType<typeof useCosmetics>;
  function Probe() { state = useCosmetics('token'); return null; }
  render(<Probe />);
  await waitFor(() => expect(state.catalogue).not.toBeNull());

  act(() => state.choose('cardBack', 'red'));
  await waitFor(() => expect(choose).toHaveBeenCalledTimes(1));
  act(() => { state.choose('cardBack', 'green'); state.reload(); });
  await act(async () => {});
  expect(choose).toHaveBeenCalledTimes(1);
  expect(get).toHaveBeenCalledTimes(1);

  await act(async () => finish());
  await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  expect(choose).toHaveBeenLastCalledWith('token', 'cardBack', 'green');
  expect(state.choices.cardBack).toBe('green');
});

it('keeps an unsaved choice when the account is read again', async () => {
  const get = vi.spyOn(api, 'getCosmetics').mockResolvedValue(reply);
  vi.spyOn(api, 'chooseCosmetic').mockRejectedValue(new Error('offline'));
  let state!: ReturnType<typeof useCosmetics>;
  function Probe() { state = useCosmetics('token'); return null; }
  render(<Probe />);
  await waitFor(() => expect(state.choices.cardBack).toBe('arcazo'));

  act(() => state.choose('cardBack', 'red'));
  await waitFor(() => expect(state.saveFailed).toBe(true));
  await act(async () => state.reload());
  await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  expect(state.choices.cardBack).toBe('red');
});
