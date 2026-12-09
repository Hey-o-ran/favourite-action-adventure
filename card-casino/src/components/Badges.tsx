import { useEffect, useState } from 'react';
import { getMyStats, type MyStats } from '../api';
import { badgeStates, newlyEarned, type BadgeDef, type BadgeState } from '../badges';
import { useI18n, type MessageKey, type Translate } from '../i18n';
import { formatDuration } from '../statsFormat';

/**
 * The badge ids each player has already seen on this browser, kept per player so that several accounts sharing a browser
 * do not affect each other's "New" marks. A convenience only: the badges come from the server.
 */
const seenKey = (userId: string) => `card-casino.badgesSeen.${userId}`;

/** The text for each badge. A test checks that every badge in `badges.ts` has an entry here. */
export const BADGE_TEXT: Record<string, { name: MessageKey; description: MessageKey }> = {
  'first-win': { name: 'badge.first-win.name', description: 'badge.first-win.description' },
  'wins-10': { name: 'badge.wins-10.name', description: 'badge.wins-10.description' },
  'wins-50': { name: 'badge.wins-50.name', description: 'badge.wins-50.description' },
  'one-game-10': { name: 'badge.one-game-10.name', description: 'badge.one-game-10.description' },
  'explore-5': { name: 'badge.explore-5.name', description: 'badge.explore-5.description' },
  'explore-all': { name: 'badge.explore-all.name', description: 'badge.explore-all.description' },
  'time-1h': { name: 'badge.time-1h.name', description: 'badge.time-1h.description' },
  'time-10h': { name: 'badge.time-10h.name', description: 'badge.time-10h.description' },
  'streak-7': { name: 'badge.streak-7.name', description: 'badge.streak-7.description' },
  'streak-30': { name: 'badge.streak-30.name', description: 'badge.streak-30.description' },
};

function readSeen(userId: string): string[] | null {
  try {
    const raw = window.localStorage.getItem(seenKey(userId));
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : null;
  } catch {
    return null;
  }
}

function writeSeen(userId: string, ids: string[]) {
  try {
    window.localStorage.setItem(seenKey(userId), JSON.stringify(ids));
  } catch {
    // Storage can be blocked or full. Then the "New" marks just come back next time.
  }
}

/** Time badges count in hours and minutes; the others are plain numbers. */
const amount = (def: BadgeDef, value: number, t: Translate) => (def.id.startsWith('time-') ? formatDuration(value, t) : String(value));

/** The player's badges, shown on their own profile. Earned ones are ticked, and new ones are marked "New" once. */
export function Badges({ token, userId }: { token: string; userId: string }) {
  const { t } = useI18n();
  const [stats, setStats] = useState<MyStats>();
  const [failed, setFailed] = useState(false);
  const [fresh, setFresh] = useState<string[]>([]);

  useEffect(() => {
    let current = true;
    getMyStats(token)
      .then((data) => {
        if (!current) return;
        const earned = badgeStates(data).filter((s) => s.earned).map((s) => s.def.id);
        const seen = readSeen(userId);
        setStats(data);
        setFresh(newlyEarned(earned, seen));
        // The first visit counts everything earned so far as seen, so an old player is not flooded with "New".
        writeSeen(userId, seen === null ? earned : [...new Set([...seen, ...earned])]);
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [token, userId]);

  return (
    <section className="badges" aria-labelledby="badges-title">
      <h2 id="badges-title">{t('badges.title')}</h2>
      {failed && <p role="alert">{t('badges.failed')}</p>}
      {!failed && !stats && <p role="status">{t('badges.loading')}</p>}
      {stats && (
        <ul className="badge-list">
          {badgeStates(stats).map((state) => (
            <BadgeItem key={state.def.id} state={state} isNew={fresh.includes(state.def.id)} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** The badges another player has earned, from their public profile. Only earned ones are listed, and badge ids this version does not know are skipped. */
export function EarnedBadges({ ids }: { ids: string[] }) {
  const { t } = useI18n();
  const known = ids.filter((id) => BADGE_TEXT[id]);
  return (
    <section className="badges" aria-labelledby="badges-title">
      <h2 id="badges-title">{t('badges.title')}</h2>
      {known.length === 0 ? (
        <p>{t('badges.noneYet')}</p>
      ) : (
        <ul className="badge-list">
          {known.map((id) => (
            <li key={id} className="badge earned">
              <h3>{t(BADGE_TEXT[id].name)}</h3>
              <p>{t(BADGE_TEXT[id].description)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function BadgeItem({ state: { def, progress, earned }, isNew }: { state: BadgeState; isNew: boolean }) {
  const { t } = useI18n();
  const text = BADGE_TEXT[def.id];
  return (
    <li className={earned ? 'badge earned' : 'badge'}>
      <h3>{t(text.name)}</h3>
      <p>{t(text.description)}</p>
      <progress max={def.target} value={progress} aria-hidden="true" />
      <p className="badge-progress">
        {t('badges.progress', { value: amount(def, progress, t), target: amount(def, def.target, t) })}
      </p>
      <p className="badge-status">
        {earned && <span className="badge-earned">{t('badges.earned')}</span>}
        {isNew && <span className="badge-new">{t('badges.new')}</span>}
      </p>
      <p className="badge-unlock">{t('badges.shopUnlock')}</p>
    </li>
  );
}
