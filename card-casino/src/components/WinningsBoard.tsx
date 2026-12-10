import { useEffect, useState } from 'react';
import {
  ApiError,
  getLandlordBoard,
  getWinningsBoard,
  type LandlordBoardBy,
  type WinningsBoardResponse,
  type WinningsPeriod,
  type WinningsWallet,
} from '../api';
import { formatNumber, useI18n, type MessageKey } from '../i18n';
import { useSession } from '../session';
import { useWallet } from '../wallet';
import { PlayerName } from './PlayerProfile';
import { VerifiedBadge } from './VerifiedBadge';

const PERIODS: WinningsPeriod[] = ['week', 'all'];
const WALLETS: WinningsWallet[] = ['practice', 'ranked'];
const BYS: LandlordBoardBy[] = ['coins', 'wins'];

/** A win shows a plus, so a loss (a negative total is possible) stands out. */
const signed = (n: number) => (n > 0 ? `+${formatNumber(n)}` : formatNumber(n));

/**
 * Two boards with the same shape: the coins players have won from games (not their balance), and the Landlord board of
 * coins or hands won in rooms with friends. The server counts both, so nothing here works out a rank.
 */
export function WinningsBoard({ kind }: { kind: 'winnings' | 'landlord' }) {
  const { session, logout } = useSession();
  const { flush } = useWallet();
  const { t, tx, lang } = useI18n();
  const [period, setPeriod] = useState<WinningsPeriod>('week');
  const [wallet, setWallet] = useState<WinningsWallet>('practice');
  const [by, setBy] = useState<LandlordBoardBy>('coins');
  const [board, setBoard] = useState<WinningsBoardResponse | null>(null);
  const [failed, setFailed] = useState(false);
  /** Bumped by "Try again" and "Refresh" to load the board once more. */
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    setBoard(null);
    // The practice board counts saved balances, so save the latest one first. The other boards are settled by the server.
    const ready = kind === 'winnings' && wallet === 'practice' ? flush().catch(() => undefined) : Promise.resolve();
    ready
      .then(() =>
        kind === 'winnings'
          ? getWinningsBoard(session.idToken, period, wallet)
          : getLandlordBoard(session.idToken, period, by),
      )
      .then((res) => {
        if (!cancelled) setBoard(res);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) logout();
        else setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [kind, session.idToken, period, wallet, by, attempt, flush, logout]);

  const me = board?.you;
  const youInTop = !!me && !!board?.entries.some((e) => e.displayName === me.displayName);
  const handsBoard = kind === 'landlord' && by === 'wins';
  const wonLabel = t(handsBoard ? 'winnings.handsWon' : 'winnings.coinsWon');
  const value = (n: number) => (handsBoard ? formatNumber(n) : signed(n));
  const weekStart =
    board?.weekOf && period === 'week'
      ? new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone: 'UTC' }).format(Date.parse(board.weekOf))
      : null;

  return (
    <section className="leaderboard winnings-board" aria-labelledby="winnings-title">
      <h2 id="winnings-title">{t(kind === 'winnings' ? 'winnings.title' : 'winnings.landlordTitle')}</h2>
      <p className="hint">{t(kind === 'winnings' ? 'winnings.hint' : 'winnings.landlordHint')}</p>

      <div className="period-buttons" role="group" aria-label={t('winnings.period')}>
        {PERIODS.map((p) => (
          <button key={p} className={period === p ? 'primary' : undefined} aria-pressed={period === p} onClick={() => setPeriod(p)}>
            {t(`winnings.period.${p}` as MessageKey)}
          </button>
        ))}
      </div>
      {kind === 'winnings' ? (
        <div className="period-buttons" role="group" aria-label={t('winnings.wallet')}>
          {WALLETS.map((w) => (
            <button key={w} className={wallet === w ? 'primary' : undefined} aria-pressed={wallet === w} onClick={() => setWallet(w)}>
              {t(`winnings.wallet.${w}` as MessageKey)}
            </button>
          ))}
        </div>
      ) : (
        <div className="period-buttons" role="group" aria-label={t('winnings.by')}>
          {BYS.map((b) => (
            <button key={b} className={by === b ? 'primary' : undefined} aria-pressed={by === b} onClick={() => setBy(b)}>
              {t(`winnings.by.${b}` as MessageKey)}
            </button>
          ))}
        </div>
      )}
      {weekStart && <p className="hint">{t('winnings.weekOf', { date: weekStart })}</p>}

      {failed && (
        <div role="alert" className="login-error">
          {t('leaderboard.loadError')} <button onClick={() => setAttempt((n) => n + 1)}>{t('common.tryAgain')}</button>
        </div>
      )}
      {!board && !failed && <p className="hint">{t('common.loading')}</p>}
      {board && board.entries.length === 0 && <p className="hint">{t('winnings.empty')}</p>}

      {board && board.entries.length > 0 && (
        <table className="leaderboard-table">
          <caption className="visually-hidden">{t(kind === 'winnings' ? 'winnings.caption' : 'winnings.landlordCaption')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('leaderboard.rank')}</th>
              <th scope="col">{t('leaderboard.player')}</th>
              <th scope="col" className="coins">
                {wonLabel}
              </th>
            </tr>
          </thead>
          <tbody>
            {board.entries.map((e) => {
              const mine = e.displayName === me?.displayName;
              return (
                <tr key={`${e.rank}-${e.displayName}`} className={[`rank-${e.rank}`, mine && 'me'].filter(Boolean).join(' ')}>
                  <td>{e.rank}</td>
                  <td>
                    <PlayerName userId={mine ? session.user.userId : undefined} name={e.displayName} />
                    {e.verified && <VerifiedBadge />}
                    {mine && <span className="you-tag"> {t('leaderboard.you')}</span>}
                  </td>
                  <td className="coins">{value(e.won)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {me && !youInTop && (
        <p className="leaderboard-you">
          {tx('winnings.youAre', { rank: <b>{me.rank}</b>, won: <b>{value(me.won)}</b> })}
        </p>
      )}

      {board && (
        <p className="hint leaderboard-foot">
          {t(board.total === 1 ? 'leaderboard.totalOne' : 'leaderboard.totalMany', { count: board.total })}{' '}
          <button onClick={() => setAttempt((n) => n + 1)}>{t('leaderboard.refresh')}</button>
        </p>
      )}
    </section>
  );
}
