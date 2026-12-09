import { useEffect, useState } from 'react';
import {
  ApiError,
  getBlackjackMatches,
  getBlackjackOpponents,
  type BlackjackMatch,
  type BlackjackMatchPage,
  type BlackjackOpponent,
} from '../api';
import { formatNumber, useI18n, type MessageKey } from '../i18n';
import { useSession } from '../session';

/** A win shows a plus, so a loss stands out. */
const signed = (n: number) => (n > 0 ? `+${formatNumber(n)}` : formatNumber(n));

const resultKey = (m: BlackjackMatch): MessageKey =>
  m.outcome === 'forfeit'
    ? m.result === 'win' ? 'blackjackHistory.result.winForfeit' : 'blackjackHistory.result.lossForfeit'
    : (`blackjackHistory.result.${m.result}` as MessageKey);

/**
 * Your finished private blackjack matches, newest first, and your record against each opponent. The server keeps and
 * counts everything; this only shows it. Opponents appear by display name.
 */
export function BlackjackHistory() {
  const { session, logout } = useSession();
  const { t, lang } = useI18n();
  const [pages, setPages] = useState<BlackjackMatchPage[]>([]);
  const [opponents, setOpponents] = useState<BlackjackOpponent[] | null>(null);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  /** The cursor the next page is asked with; undefined asks for the first page. */
  const [request, setRequest] = useState<{ cursor?: string; attempt: number }>({ attempt: 0 });

  useEffect(() => {
    let cancelled = false;
    getBlackjackMatches(session.idToken, request.cursor)
      .then((page) => {
        if (cancelled) return;
        setPages((p) => (request.cursor === undefined ? [page] : [...p, page]));
        setStatus('loaded');
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) logout();
        else setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [session.idToken, request, logout]);

  // The record against each opponent is loaded once. If it fails the match list is still useful, so it just stays away.
  useEffect(() => {
    let cancelled = false;
    getBlackjackOpponents(session.idToken)
      .then((res) => {
        if (!cancelled && Array.isArray(res?.opponents)) setOpponents(res.opponents);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) logout();
      });
    return () => {
      cancelled = true;
    };
  }, [session.idToken, logout]);

  const matches = pages.flatMap((p) => p.matches);
  const last = pages[pages.length - 1];
  const date = new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' });
  const load = (cursor?: string) => {
    setStatus('loading');
    setRequest((r) => ({ cursor, attempt: r.attempt + 1 }));
  };

  return (
    <section className="blackjack-history" aria-labelledby="bj-history-title">
      <h2 id="bj-history-title">{t('blackjackHistory.title')}</h2>
      <p className="hint">{t('blackjackHistory.hint')}</p>

      <h3>{t('blackjackHistory.matches')}</h3>
      {status === 'loaded' && matches.length === 0 && <p className="hint">{t('blackjackHistory.empty')}</p>}
      {matches.length > 0 && (
        <ul className="bj-matches">
          {matches.map((m, i) => (
            <li key={`${m.endedAt}-${m.opponent}-${i}`} className={`bj-match ${m.result}`}>
              <p className="bj-match-head">
                <strong>{t(resultKey(m))}</strong> {t('blackjackHistory.against', { name: m.opponent })}
              </p>
              <p className="hint">
                <time dateTime={new Date(m.endedAt).toISOString()}>{date.format(m.endedAt)}</time>
                {' · '}
                {t('blackjackHistory.score', { you: m.scores.you, them: m.scores.opponent, rounds: m.rounds })}
                {' · '}
                {m.stake > 0 ? t('blackjackHistory.stake', { stake: m.stake }) : t('blackjackHistory.free')}
              </p>
              {m.stake > 0 && <p className="bj-match-coins">{t('blackjackHistory.coins', { amount: signed(m.coins) })}</p>}
            </li>
          ))}
        </ul>
      )}
      {status === 'loading' && <p role="status" className="hint">{t('common.loading')}</p>}
      {status === 'error' && (
        <div role="alert" className="login-error">
          {t('blackjackHistory.error')} <button type="button" onClick={() => load(request.cursor)}>{t('common.tryAgain')}</button>
        </div>
      )}
      {status === 'loaded' && last?.next && (
        <button type="button" onClick={() => load(last.next)}>{t('blackjackHistory.more')}</button>
      )}

      {opponents && opponents.length > 0 && (
        <>
          <h3>{t('blackjackHistory.opponents')}</h3>
          <ul className="bj-opponents">
            {opponents.map((o) => (
              <li key={o.opponent}>
                <p className="bj-match-head">
                  <strong>{o.opponent}</strong>
                </p>
                <p className="hint">
                  {t('blackjackHistory.record', { matches: o.matches, wins: o.wins, losses: o.losses, draws: o.draws })}
                  {o.coins !== 0 && <> {' · '}{t('blackjackHistory.coins', { amount: signed(o.coins) })}</>}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
