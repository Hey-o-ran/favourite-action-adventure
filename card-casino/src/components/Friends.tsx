import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, changeFriend, getFriends, getPlayerProfile, type FriendAction, type FriendConnection } from '../api';
import { useI18n, type MessageKey } from '../i18n';
import { useSession } from '../session';
import { PlayerName } from './PlayerProfile';

const PLAYER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const GROUPS = ['incoming', 'accepted', 'outgoing'] as const;

const failureKey = (err: ApiError): MessageKey =>
  err.code === 'USER_NOT_FOUND' ? 'friends.notFound'
    : err.code === 'VERSION_CONFLICT' ? 'friends.conflict'
      : 'friends.failed';

/**
 * Your friends and friend requests. The server keeps them and decides what is allowed. It lists players by ID only,
 * so each name is read from that player's profile, once.
 */
export function Friends() {
  const { session, logout } = useSession();
  const { t } = useI18n();
  const [connections, setConnections] = useState<FriendConnection[] | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [loadFailed, setLoadFailed] = useState(false);
  /** Bumped to load the list again, after a change or a failure. */
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ key: MessageKey; error: boolean }>();
  const [input, setInput] = useState('');
  /** The friend whose removal is waiting for a second press. */
  const [removing, setRemoving] = useState('');
  const [copied, setCopied] = useState(false);
  const me = session.user.userId;

  useEffect(() => {
    let current = true;
    getFriends(session.idToken)
      .then(({ connections }) => {
        if (!current) return;
        setConnections(connections);
        setLoadFailed(false);
      })
      .catch((err: unknown) => {
        if (!current) return;
        if (err instanceof ApiError && err.status === 401) logout();
        else setLoadFailed(true);
      });
    return () => { current = false; };
  }, [session.idToken, attempt, logout]);

  useEffect(() => {
    let current = true;
    for (const { userId } of connections ?? []) {
      if (userId in names) continue;
      getPlayerProfile(session.idToken, userId)
        .then(({ displayName }) => { if (current) setNames((n) => ({ ...n, [userId]: displayName })); })
        // A banned or closed account has no profile. It stays listed as "A player", so it can still be removed.
        .catch(() => {});
    }
    return () => { current = false; };
  }, [session.idToken, connections]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (userId: string, action: FriendAction) => {
    setBusy(true);
    setMessage(undefined);
    setRemoving('');
    try {
      await changeFriend(session.idToken, userId, action);
      if (action === 'send') {
        setInput('');
        setMessage({ key: 'friends.sent', error: false });
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        return;
      }
      setMessage({ key: err instanceof ApiError ? failureKey(err) : 'friends.failed', error: true });
    }
    // Reload even after a refusal: the other player may have changed things first.
    setAttempt((a) => a + 1);
    setBusy(false);
  };

  const add = (event: FormEvent) => {
    event.preventDefault();
    const id = input.trim().toLowerCase();
    if (!PLAYER_ID.test(id)) setMessage({ key: 'friends.badId', error: true });
    else if (id === me) setMessage({ key: 'friends.self', error: true });
    else void act(id, 'send');
  };

  const copy = () => {
    // Where copying is refused, the ID is still on screen to select by hand.
    navigator.clipboard?.writeText(me).then(() => setCopied(true), () => {});
  };

  const row = ({ userId, state }: FriendConnection) => {
    const name = names[userId] ?? t('friends.unknown');
    return (
      <li key={userId}>
        <PlayerName userId={names[userId] ? userId : undefined} name={name} />
        <span className="friend-actions">
          {state === 'incoming' && (
            <>
              <button type="button" className="primary" disabled={busy} aria-label={t('friends.acceptFrom', { name })} onClick={() => void act(userId, 'accept')}>{t('friends.accept')}</button>
              <button type="button" disabled={busy} aria-label={t('friends.declineFrom', { name })} onClick={() => void act(userId, 'decline')}>{t('friends.decline')}</button>
            </>
          )}
          {state === 'outgoing' && <span className="hint">{t('friends.waiting')}</span>}
          {state === 'accepted' && (removing === userId ? (
            <>
              <button type="button" autoFocus disabled={busy} onClick={() => void act(userId, 'remove')}>{t('friends.confirmRemove', { name })}</button>
              <button type="button" onClick={() => setRemoving('')}>{t('common.cancel')}</button>
            </>
          ) : (
            <button type="button" disabled={busy} aria-label={t('friends.removeName', { name })} onClick={() => setRemoving(userId)}>{t('friends.remove')}</button>
          ))}
        </span>
      </li>
    );
  };

  return (
    <section className="friends" aria-labelledby="friends-title">
      <h2 id="friends-title">{t('friends.title')}</h2>

      <p className="hint">{t('friends.yourId')}</p>
      <p className="friend-id">
        <code>{me}</code>
        <button type="button" onClick={copy}>{t(copied ? 'friends.copied' : 'friends.copy')}</button>
      </p>

      <form onSubmit={add}>
        <label htmlFor="friend-id">{t('friends.addLabel')}</label>
        <input id="friend-id" value={input} onChange={(e) => setInput(e.target.value)} autoComplete="off" spellCheck={false} />
        <button type="submit" disabled={busy || !input.trim()}>{t('friends.add')}</button>
      </form>
      {message && <p role={message.error ? 'alert' : 'status'} className={message.error ? 'login-error' : 'hint'}>{t(message.key)}</p>}

      {loadFailed && (
        <div role="alert" className="login-error">
          {t('friends.loadFailed')} <button type="button" onClick={() => setAttempt((a) => a + 1)}>{t('common.tryAgain')}</button>
        </div>
      )}
      {!connections && !loadFailed && <p role="status" className="hint">{t('common.loading')}</p>}
      {connections && GROUPS.map((state) => {
        const group = connections.filter((c) => c.state === state);
        // Requests only appear when there are some. The friends list always does, so an empty one says so.
        if (group.length === 0 && state !== 'accepted') return null;
        return (
          <div key={state}>
            <h3>{t(`friends.group.${state}`)}</h3>
            {group.length === 0 ? <p className="hint">{t('friends.empty')}</p> : <ul>{group.map(row)}</ul>}
          </div>
        );
      })}
    </section>
  );
}
