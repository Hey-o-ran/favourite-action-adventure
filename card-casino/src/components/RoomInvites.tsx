import { useEffect, useState } from 'react';
import { ApiError, dismissInvite, getInvites, type InviteGame, type RoomInvite } from '../api';
import { useI18n } from '../i18n';

/** How often the lobby looks for new invites. Slow on purpose: every look is a database read. */
const POLL_MS = 15_000;

type Props = {
  token: string;
  game: InviteGame;
  /** Whether this game is the one on screen. Invites are only looked for while it is. */
  active: boolean;
  busy: boolean;
  /** Whether the practice balance covers a room with this stake. */
  canAfford: (stake: number) => boolean;
  /** For games that hold more than the stake on joining (Landlord): the coins that will be held. */
  holdFor?: (stake: number) => number;
  onJoin: (code: string) => void;
  onUnauthorized: () => void;
};

/** Invites to rooms of this game, shown in its lobby with Join and Decline. */
export function RoomInvites({ token, game, active, busy, canAfford, holdFor, onJoin, onUnauthorized }: Props) {
  const { t } = useI18n();
  const [invites, setInvites] = useState<RoomInvite[]>([]);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let timeout: number | undefined;
    async function poll() {
      if (document.visibilityState !== 'hidden') {
        try {
          const res = await getInvites(token);
          if (!cancelled && Array.isArray(res?.invites)) setInvites(res.invites.filter((i) => i.game === game));
        } catch (err) {
          // Anything else is left for the next look: the lobby works without the list.
          if (!cancelled && err instanceof ApiError && err.status === 401) onUnauthorized();
        }
      }
      if (!cancelled) timeout = window.setTimeout(() => void poll(), POLL_MS);
    }
    void poll();
    return () => { cancelled = true; window.clearTimeout(timeout); };
  }, [token, game, active, onUnauthorized]);

  const decline = (code: string) => {
    setInvites((list) => list.filter((i) => i.code !== code));
    // If this fails the invite comes back at the next look.
    dismissInvite(token, game, code).catch((err: unknown) => {
      if (err instanceof ApiError && err.status === 401) onUnauthorized();
    });
  };

  if (invites.length === 0) return null;
  return (
    <div className="room-invites">
      <h3>{t('invite.title')}</h3>
      <ul>
        {invites.map(({ code, fromName, stake }) => (
          <li key={code}>
            <span>
              {t('invite.from', { name: fromName })}
              {' · '}
              {stake <= 0 ? t('invite.free') : holdFor ? t('invite.held', { stake, escrow: holdFor(stake) }) : t('invite.stake', { stake })}
              {!canAfford(stake) && <> {' · '}{t('invite.notEnough')}</>}
            </span>
            <span className="invite-actions">
              <button type="button" className="primary" disabled={busy || !canAfford(stake)} aria-label={t('invite.joinFrom', { name: fromName })} onClick={() => onJoin(code)}>{t('invite.join')}</button>
              <button type="button" disabled={busy} aria-label={t('invite.declineFrom', { name: fromName })} onClick={() => decline(code)}>{t('invite.decline')}</button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
