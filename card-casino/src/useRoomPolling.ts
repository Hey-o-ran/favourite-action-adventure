import { useCallback, useEffect, useRef } from 'react';

/** Milliseconds between refreshes of a room while its tab is in view. */
export const ROOM_POLL_MS = 2500;

/**
 * Keeps a room up to date by asking the server for it again and again, one request at a time (the next wait starts when
 * the last answer arrives). While the page is hidden nothing is asked, so a forgotten tab costs the server no requests;
 * when it comes back into view the room is refreshed once straight away.
 *
 * `load` fetches the room, `onRoom` takes what came back and `onError` hears about a failure (polling carries on after
 * one, so a short network drop heals itself). Pass `enabled: false` to stop, for example when the room is over.
 * The returned `refresh` asks once, now, for a screen that has just acted and wants the latest state.
 */
export function useRoomPolling<T>(options: {
  load: () => Promise<T>;
  onRoom: (room: T) => void;
  onError?: (error: unknown) => void;
  enabled: boolean;
  intervalMs?: number;
}): { refresh: () => void } {
  const { enabled, intervalMs = ROOM_POLL_MS } = options;
  // The latest callbacks, so a new function each render does not restart the polling.
  const latest = useRef(options);
  latest.current = options;
  const poll = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let timer: number | undefined;
    let inFlight = false;

    const schedule = () => {
      window.clearTimeout(timer);
      if (!cancelled && document.visibilityState === 'visible') timer = window.setTimeout(run, intervalMs);
    };

    const run = async () => {
      window.clearTimeout(timer);
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        const room = await latest.current.load();
        if (!cancelled) latest.current.onRoom(room);
      } catch (error) {
        if (!cancelled) latest.current.onError?.(error);
      } finally {
        inFlight = false;
        schedule();
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void run();
      else window.clearTimeout(timer);
    };

    poll.current = () => void run();
    document.addEventListener('visibilitychange', onVisibility);
    if (document.visibilityState === 'visible') void run();

    return () => {
      cancelled = true;
      poll.current = null;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled, intervalMs]);

  const refresh = useCallback(() => poll.current?.(), []);
  return { refresh };
}
