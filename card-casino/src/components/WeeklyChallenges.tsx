import { useCallback, useEffect, useState } from 'react';
import { ApiError, claimChallenge, getChallenges, type Challenge, type ChallengesResponse } from '../api';
import { formatNumber, useI18n, type MessageKey, type Translate } from '../i18n';
import { enGB } from '../i18n/en-GB';
import { useSession } from '../session';
import { formatDuration } from '../statsFormat';
import { useWallet } from '../wallet';

const errors: Record<string, MessageKey> = {
  CHALLENGE_NOT_COMPLETE: 'challenges.notComplete',
  CHALLENGE_ALREADY_CLAIMED: 'challenges.alreadyClaimed',
  VERSION_CONFLICT: 'bonus.busyBalance',
  RATE_LIMITED: 'error.rateLimited',
  NETWORK_ERROR: 'error.network',
};

/** How often the countdown is redrawn. */
const TICK_MS = 60_000;

/**
 * What a challenge asks for, in the player's language. The server's own `title` is English only, so the words are built
 * here from what is being counted, the game and the target.
 */
export function challengeText(c: Challenge, t: Translate): string {
  if (c.measure === 'seconds') return t('challenges.play', { time: formatDuration(c.target, t) });
  if (!c.game) return t('challenges.win.any', { count: c.target });
  const nameKey = `game.${c.game}.name`;
  const game = nameKey in enGB ? t(nameKey as MessageKey) : c.game;
  return t('challenges.win.game', { count: c.target, game });
}

/**
 * This week's three challenges, with progress, the reward and the time left, and a Claim button for each one that is
 * done. The server picks them, counts the progress and pays the coins. Nothing shows until it has answered, so an
 * older server without challenges leaves the page as it was.
 */
export function WeeklyChallenges() {
  const { t } = useI18n();
  const { session, logout } = useSession();
  const { flush, refresh } = useWallet();
  const [data, setData] = useState<ChallengesResponse>();
  const [now, setNow] = useState(() => Date.now());
  const [busyId, setBusyId] = useState<string>();
  const [gotCoins, setGotCoins] = useState<number>();
  const [error, setError] = useState<MessageKey>();

  const load = useCallback(async () => {
    try {
      const next = await getChallenges(session.idToken);
      // Anything that is not a list of challenges is ignored.
      if (Array.isArray(next?.challenges)) setData(next);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) logout();
    }
  }, [session.idToken, logout]);

  useEffect(() => void load(), [load]);

  const endsAt = data ? Date.parse(data.endsAt) : NaN;
  const over = Number.isFinite(endsAt) && endsAt <= now;

  // Redraw the countdown, and ask again once the week is over so the new challenges show.
  useEffect(() => {
    if (!data) return;
    const timer = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(timer);
  }, [data]);
  useEffect(() => {
    if (over) void load();
  }, [over, load]);

  async function claim(id: string) {
    setBusyId(id);
    setError(undefined);
    setGotCoins(undefined);
    try {
      // Save the play so far first, so the reward is added to an up-to-date balance.
      await flush();
      const result = await claimChallenge(session.idToken, id);
      setData((d) => d && { ...d, challenges: d.challenges.map((c) => (c.id === id ? result.challenge : c)) });
      setGotCoins(result.amount);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return logout();
      setError(err instanceof ApiError ? errors[err.code] ?? 'error.generic' : 'error.generic');
      // The claim may have gone through (on another device, or with the reply lost), so ask what happened.
      await load();
    } finally {
      setBusyId(undefined);
    }
    await refresh();
  }

  if (!data || data.challenges.length === 0) return null;
  const left = Math.max(0, Math.floor((endsAt - now) / 1000));
  const amount = (c: Challenge, n: number) => (c.measure === 'seconds' ? formatDuration(n, t) : formatNumber(n));

  return (
    <section className="weekly-challenges" aria-labelledby="challenges-title">
      <h2 id="challenges-title">{t('challenges.title')}</h2>
      {Number.isFinite(endsAt) && <p className="hint">{t('challenges.endsIn', { time: formatDuration(left, t) })}</p>}
      <ul>
        {data.challenges.map((c) => {
          const shown = Math.min(c.progress, c.target);
          return (
            <li key={c.id} className={c.claimed ? 'claimed' : c.complete ? 'complete' : undefined}>
              <p className="challenge-name">{challengeText(c, t)}</p>
              <progress max={c.target} value={shown} aria-hidden="true" />
              <p className="hint">{t('challenges.progress', { value: amount(c, shown), target: amount(c, c.target) })}</p>
              <p className="challenge-reward">
                {c.claimed ? (
                  <span className="challenge-claimed">{t('challenges.claimed')}</span>
                ) : c.complete ? (
                  <button type="button" className="primary" onClick={() => claim(c.id)} disabled={busyId !== undefined}>
                    {busyId === c.id ? t('bonus.claiming') : t('challenges.claim', { amount: c.reward })}
                  </button>
                ) : (
                  t('challenges.reward', { amount: c.reward })
                )}
              </p>
            </li>
          );
        })}
      </ul>
      {gotCoins !== undefined && <p role="status">{t('bonus.claimed', { amount: gotCoins })}</p>}
      {error && <p role="alert" className="login-error">{t(error)}</p>}
    </section>
  );
}
