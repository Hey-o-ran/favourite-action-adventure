import { useCallback, useEffect, useState } from 'react';
import { ApiError, claimDailyBonus, getDailyBonus, type DailyBonusStatus } from '../api';
import { useI18n, type MessageKey } from '../i18n';
import { useSession } from '../session';
import { useWallet } from '../wallet';

const errors: Record<string, MessageKey> = {
  BONUS_ALREADY_CLAIMED: 'bonus.already',
  VERSION_CONFLICT: 'bonus.busyBalance',
  RATE_LIMITED: 'error.rateLimited',
  NETWORK_ERROR: 'error.network',
};

/** The soonest the status is asked for again, so a fast browser clock can't make it ask over and over. */
const MIN_RECHECK_MS = 60_000;

/**
 * The free practice coins a player can claim once a day. The server decides the amount, the streak and when the next
 * claim opens. Nothing is shown until it has answered, so an older server without the bonus leaves the page as it was.
 */
export function DailyBonus() {
  const { t, lang } = useI18n();
  const { session, logout } = useSession();
  const { flush, refresh } = useWallet();
  const [status, setStatus] = useState<DailyBonusStatus>();
  const [claimed, setClaimed] = useState<number>();
  const [error, setError] = useState<MessageKey>();
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await getDailyBonus(session.idToken);
      // Anything that isn't a bonus status is ignored.
      if (typeof next?.nextReward === 'number') setStatus(next);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) logout();
    }
  }, [session.idToken, logout]);

  useEffect(() => void load(), [load]);

  // When the next day's claim opens while the page is still up, ask again.
  useEffect(() => {
    if (!status?.claimedToday) return;
    const wait = Math.max(MIN_RECHECK_MS, Date.parse(status.nextClaimAt) - Date.now());
    const timer = window.setTimeout(() => {
      setClaimed(undefined);
      setError(undefined);
      void load();
    }, wait);
    return () => window.clearTimeout(timer);
  }, [status, load]);

  async function claim() {
    setBusy(true);
    setError(undefined);
    try {
      // Save the play so far first, so the bonus is added to an up-to-date balance.
      await flush();
      const result = await claimDailyBonus(session.idToken);
      setStatus(result);
      setClaimed(result.amount);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return logout();
      setError(err instanceof ApiError ? errors[err.code] ?? 'error.generic' : 'error.generic');
      // The claim may have gone through (on another device, or with the reply lost), so ask what happened.
      await load();
    } finally {
      setBusy(false);
    }
    await refresh();
  }

  if (!status) return null;
  return (
    <section className="daily-bonus" aria-label={t('bonus.title')}>
      <h2>{t('bonus.title')}</h2>
      <p>{t('bonus.streak', { days: status.streak })}</p>
      {status.claimedToday ? (
        <p>{t('bonus.next', { amount: status.nextReward, time: new Date(status.nextClaimAt).toLocaleString(lang) })}</p>
      ) : (
        <button type="button" className="primary" onClick={claim} disabled={busy}>
          {busy ? t('bonus.claiming') : t('bonus.claim', { amount: status.nextReward })}
        </button>
      )}
      {claimed !== undefined && <p role="status">{t('bonus.claimed', { amount: claimed })}</p>}
      {error && <p role="alert" className="login-error">{t(error)}</p>}
    </section>
  );
}
