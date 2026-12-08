// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { ROOM_POLL_MS, useRoomPolling } from './useRoomPolling';

const setVisibility = (state: 'visible' | 'hidden') => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  document.dispatchEvent(new Event('visibilitychange'));
};
const advance = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  setVisibility('visible');
  vi.useRealTimers();
});

function mount(opts: { enabled?: boolean; load?: () => Promise<number> } = {}) {
  const load = vi.fn(opts.load ?? (async () => 1));
  const onRoom = vi.fn();
  const onError = vi.fn();
  const hook = renderHook((p: { enabled: boolean }) => useRoomPolling({ load, onRoom, onError, enabled: p.enabled }), {
    initialProps: { enabled: opts.enabled ?? true },
  });
  return { load, onRoom, onError, ...hook };
}

describe('polling a room', () => {
  it('asks straight away, then again every interval', async () => {
    const { load, onRoom } = mount();
    await advance(0);
    expect(load).toHaveBeenCalledTimes(1);
    expect(onRoom).toHaveBeenCalledWith(1);
    await advance(ROOM_POLL_MS - 1);
    expect(load).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(load).toHaveBeenCalledTimes(2);
    await advance(ROOM_POLL_MS);
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('asks nothing while the page is hidden, and once straight away when it returns', async () => {
    const { load } = mount();
    await advance(0);
    setVisibility('hidden');
    await advance(ROOM_POLL_MS * 10);
    expect(load).toHaveBeenCalledTimes(1);
    setVisibility('visible');
    await advance(0);
    expect(load).toHaveBeenCalledTimes(2);
    await advance(ROOM_POLL_MS);
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('does not start when it is switched off, and stops when it is switched off', async () => {
    const off = mount({ enabled: false });
    await advance(ROOM_POLL_MS * 3);
    expect(off.load).not.toHaveBeenCalled();
    cleanup();

    const { load, rerender } = mount();
    await advance(0);
    rerender({ enabled: false });
    await advance(ROOM_POLL_MS * 5);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('keeps going after a failure and reports it', async () => {
    let calls = 0;
    const { load, onRoom, onError } = mount({
      load: async () => {
        if (++calls === 1) throw new Error('network');
        return 7;
      },
    });
    await advance(0);
    expect(onError).toHaveBeenCalledTimes(1);
    await advance(ROOM_POLL_MS);
    expect(load).toHaveBeenCalledTimes(2);
    expect(onRoom).toHaveBeenCalledWith(7);
  });

  it('never has two requests running at once', async () => {
    let release: (n: number) => void = () => {};
    const { load } = mount({ load: () => new Promise<number>((resolve) => (release = resolve)) });
    await advance(ROOM_POLL_MS * 4);
    expect(load).toHaveBeenCalledTimes(1);
    release(1);
    await advance(ROOM_POLL_MS);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('refreshes on demand, and ignores an answer that arrives after it stopped', async () => {
    const { load, result, onRoom, unmount } = mount();
    await advance(0);
    act(() => result.current.refresh());
    await advance(0);
    expect(load).toHaveBeenCalledTimes(2);

    let release: (n: number) => void = () => {};
    const slow = mount({ load: () => new Promise<number>((resolve) => (release = resolve)) });
    await advance(0);
    slow.unmount();
    release(9);
    await advance(0);
    expect(slow.onRoom).not.toHaveBeenCalled();
    unmount();
    expect(onRoom).toHaveBeenCalled();
  });
});
