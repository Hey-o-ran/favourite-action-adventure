import { useState } from 'react';
import { ApiError, getFriends, getPlayerProfile, sendInvite, type InviteGame } from '../api';
import { useI18n, type MessageKey } from '../i18n';

type Friend = { userId: string; name: string };

const failureKey = (err: unknown): MessageKey => {
  const code = err instanceof ApiError ? err.code : '';
  return code === 'NOT_FRIENDS' ? 'invite.notFriends'
    : code === 'ROOM_NOT_JOINABLE' ? 'invite.notJoinable'
      : err instanceof ApiError && err.status === 404 ? 'invite.roomGone'
        : 'invite.failed';
};

/** Invites an accepted friend into the room you are waiting in. Friends are only read when you ask for the list. */
export function InviteFriend({ token, game, code, onUnauthorized }: { token: string; game: InviteGame; code: string; onUnauthorized: () => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<MessageKey>();

  const fail = (err: unknown, key: MessageKey) => {
    if (err instanceof ApiError && err.status === 401) onUnauthorized();
    else setError(key);
  };

  const load = async () => {
    setOpen(true);
    setError(undefined);
    setFriends(null);
    try {
      const { connections } = await getFriends(token);
      setFriends(await Promise.all(connections.filter((c) => c.state === 'accepted').map(async ({ userId }) => ({
        userId,
        // A banned or closed account has no profile.
        name: await getPlayerProfile(token, userId).then((p) => p.displayName, () => t('friends.unknown')),
      }))));
    } catch (err) {
      fail(err, 'friends.loadFailed');
    }
  };

  const invite = async (userId: string) => {
    setBusy(true);
    setError(undefined);
    try {
      await sendInvite(token, userId, game, code);
      setSent((s) => new Set(s).add(userId));
    } catch (err) {
      fail(err, failureKey(err));
    }
    setBusy(false);
  };

  return (
    <div className="invite-friend">
      <button type="button" aria-expanded={open} onClick={() => (open ? setOpen(false) : void load())}>{t('invite.open')}</button>
      {open && (
        <>
          {error && <p role="alert">{t(error)}</p>}
          {!friends && !error && <p role="status" className="hint">{t('common.loading')}</p>}
          {friends?.length === 0 && <p className="hint">{t('invite.noFriends')}</p>}
          {!!friends?.length && (
            <ul>
              {friends.map(({ userId, name }) => (
                <li key={userId}>
                  <span>{name}</span>
                  <button type="button" disabled={busy || sent.has(userId)} aria-label={t(sent.has(userId) ? 'invite.sentTo' : 'invite.sendTo', { name })} onClick={() => void invite(userId)}>
                    {t(sent.has(userId) ? 'invite.sent' : 'invite.send')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
