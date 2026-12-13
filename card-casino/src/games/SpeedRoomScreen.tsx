import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ApiError,
  dismissInvite,
  getSpeedRoom,
  joinSpeedRoom,
  createSpeedRoom,
  leaveSpeedRoom,
  playSpeedCard,
  previewSpeedRoom,
  type SpeedCard,
  type SpeedPreview,
  type SpeedRoomView,
} from '../api';
import { InviteFriend } from '../components/InviteFriend';
import { RoomInvites } from '../components/RoomInvites';
import { useI18n, type MessageKey } from '../i18n';
import { ROOM_POLL_MS, useRoomPolling } from '../useRoomPolling';
import { WRONG_MOVE_PENALTY_MS } from './Speed';
import { isRoomCode, normalizeRoomCode } from './landlordRoom';
import { SPEED_STAKES, cardLabel, clearSavedRoom, isRedCard, loadSavedRoom, pileFor, potOf, saveRoom, speedStage } from './speedRoom';
import './speed.css';
import './speedRoom.css';

type Props = {
  userId: string;
  token: string;
  /** Whether the Speed game is the one on screen. A room is only refreshed while it is. */
  active: boolean;
  onUnauthorized: () => void;
  /** The practice balance. A room holds coins from it, so only a room it can cover can be created or joined. */
  balance: number;
  /** Saves any pending balance change, so coins are held from the balance the server already has. */
  flushBalance: () => Promise<void>;
  /** Loads the practice balance again, after coins were held or a game settled. */
  reloadBalance: () => Promise<void>;
};

/** While both players are racing, the table is refreshed this often. Waiting rooms use the slower room interval. */
const RACE_POLL_MS = 1000;

/**
 * What leaving costs, as the server settles it: a host closing an empty room is refunded; a guest who leaves before the
 * first move gets the stake back; anyone leaving once the race is on forfeits the pot to the other player.
 */
function leaveWarning(stage: 'waiting' | 'playing' | 'over' | undefined, seat: 0 | 1, version: number | undefined): MessageKey {
  if (stage === 'waiting') return 'speedRoom.leave.waiting';
  if (seat === 1 && version === 0) return 'speedRoom.leave.beforePlay';
  return 'speedRoom.leave.playing';
}

/** The switch between the solo game and a room with a friend. The solo game stays mounted while a room is open. */
export function SpeedModes({ children, ...props }: Props & { children: ReactNode }) {
  const { t } = useI18n();
  // A room the player was in before a refresh or a closed tab is opened again.
  const [roomMode, setRoomMode] = useState(() => loadSavedRoom(props.userId) !== null);
  return (
    <>
      <div className="actions speed-room-modes">
        <button type="button" aria-pressed={!roomMode} onClick={() => setRoomMode(false)}>
          {t('speedRoom.practice')}
        </button>
        <button type="button" aria-pressed={roomMode} onClick={() => setRoomMode(true)}>
          {t('speedRoom.title')}
        </button>
      </div>
      <div hidden={roomMode}>{children}</div>
      {roomMode && <SpeedRoomScreen {...props} />}
    </>
  );
}

function SpeedRoomScreen({ userId, token, active, onUnauthorized, balance, flushBalance, reloadBalance }: Props) {
  const { t } = useI18n();
  const [code, setCode] = useState(() => loadSavedRoom(userId) ?? '');
  const [room, setRoom] = useState<SpeedRoomView>();
  const [invite, setInvite] = useState('');
  // What the invite typed in the join box shows, once checked. It only counts while the typed code is still that one.
  const [preview, setPreview] = useState<SpeedPreview>();
  const [stake, setStake] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<MessageKey>();
  // Leaving can cost coins, so the first press only asks.
  const [confirmingLeave, setConfirmingLeave] = useState(false);
  const [copied, setCopied] = useState(false);
  // A card that fits no pile locks the hand for a moment, as in the solo game.
  const [penalised, setPenalised] = useState(false);
  const inFlight = useRef(false);
  const playing = useRef(false);
  // Leaving invalidates an answer still on its way, even if the same room is joined again.
  const generation = useRef(0);
  const codeRef = useRef(code);
  codeRef.current = code;
  const settledSeen = useRef('');

  const stage = room ? speedStage(room) : undefined;

  const forget = useCallback(() => {
    generation.current++;
    clearSavedRoom(userId);
    setCode('');
    setRoom(undefined);
    setConfirmingLeave(false);
  }, [userId]);

  // Keep the room up to date, unless it is over or this is not the game on screen.
  const { refresh } = useRoomPolling({
    load: () => getSpeedRoom(token, codeRef.current),
    onRoom: (latest) => {
      if (latest.code !== codeRef.current) return;
      // Never show an older table over a newer one (a refresh can land after a move).
      setRoom((previous) => (
        previous?.code === latest.code && previous.match && latest.match && previous.match.version > latest.match.version
          ? previous
          : latest
      ));
      setMessage((m) => (m === 'speedRoom.msg.connection' ? undefined : m));
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 401) onUnauthorized();
      else if (error instanceof ApiError && error.status === 404) {
        forget();
        setMessage('speedRoom.msg.unavailable');
      } else setMessage('speedRoom.msg.connection');
    },
    enabled: active && code !== '' && stage !== 'over',
    intervalMs: stage === 'playing' ? RACE_POLL_MS : ROOM_POLL_MS,
  });

  // The server pays out or refunds the held coins when a game settles, so load the balance again, once. A finished game
  // is also no longer a room to come back to.
  useEffect(() => {
    if (!room || stage !== 'over') return;
    clearSavedRoom(userId);
    if (settledSeen.current === room.code) return;
    settledSeen.current = room.code;
    if (room.stake > 0) void reloadBalance();
  }, [room, stage, userId, reloadBalance]);

  useEffect(() => {
    if (!penalised) return;
    const timer = window.setTimeout(() => setPenalised(false), WRONG_MOVE_PENALTY_MS);
    return () => window.clearTimeout(timer);
  }, [penalised]);

  async function checkRoom(invitation: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setMessage(undefined);
    setPreview(undefined);
    try {
      setPreview(await previewSpeedRoom(token, invitation));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onUnauthorized();
      else setMessage(error instanceof ApiError && error.status === 404 ? 'speedRoom.msg.unavailable' : 'speedRoom.msg.connection');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  /**
   * Sends one request about the room. `coins` is for requests that hold coins or give them back: any pending balance
   * change is saved first and the balance is loaded again afterwards. `closes` is for leaving: success goes back to the lobby.
   */
  async function submit(request: () => Promise<SpeedRoomView>, options: { coins?: boolean; closes?: boolean } = {}) {
    if (inFlight.current) return;
    inFlight.current = true;
    const current = ++generation.current;
    setBusy(true);
    setMessage(undefined);
    try {
      if (options.coins) await flushBalance().catch(() => undefined);
      const next = await request();
      if (generation.current !== current) return;
      if (options.coins && next.stake > 0) void reloadBalance();
      if (options.closes) return forget();
      saveRoom(userId, next.code);
      setCode(next.code);
      setRoom(next);
    } catch (error) {
      if (generation.current !== current) return;
      if (error instanceof ApiError && error.status === 401) onUnauthorized();
      else if (options.closes && error instanceof ApiError && error.status === 404) forget();
      else if (error instanceof ApiError && error.code === 'NOT_ENOUGH_COINS') setMessage('speedRoom.msg.notEnough');
      else if (error instanceof ApiError && error.status === 409) setMessage('speedRoom.msg.conflict');
      else if (error instanceof ApiError && error.status === 404) setMessage('speedRoom.msg.unavailable');
      else setMessage('speedRoom.msg.connection');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  /** Plays a card on the first pile that takes it. The server decides whether it still fits when it arrives. */
  async function play(card: SpeedCard) {
    if (!room?.match || stage !== 'playing' || penalised || playing.current) return;
    const pile = pileFor(card, room.match.piles);
    if (pile < 0) {
      setMessage('speedRoom.msg.noPile');
      setPenalised(true);
      return;
    }
    playing.current = true;
    setMessage(undefined);
    const sentTo = codeRef.current;
    try {
      const next = await playSpeedCard(token, sentTo, card.id, pile);
      if (codeRef.current === sentTo) setRoom(next);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onUnauthorized();
      else if (error instanceof ApiError && error.code === 'ILLEGAL_MOVE') setMessage('speedRoom.msg.illegal');
      else if (error instanceof ApiError && error.status === 409) setMessage('speedRoom.msg.conflict');
      else setMessage('speedRoom.msg.connection');
      // Whatever happened, show the table as the server has it now.
      refresh();
    } finally {
      playing.current = false;
    }
  }

  function leave() {
    if (!room || stage === 'over') return forget();
    // Leaving can end the room or cost the stake, so say what will happen first.
    if (!confirmingLeave) return setConfirmingLeave(true);
    void submit(() => leaveSpeedRoom(token, codeRef.current), { coins: true, closes: true });
  }

  // ---- Lobby: no room yet
  if (!room) {
    const normalized = normalizeRoomCode(invite);
    const invitePreview = preview?.code === normalized ? preview : undefined;
    const cannotCreate = stake > balance;
    const cannotJoin = !!invitePreview && invitePreview.stake > balance;
    // A saved room is being loaded: nothing to choose yet.
    if (code) {
      return (
        <section className="table speed-room" aria-label={t('speedRoom.title')}>
          <p role="status">{t(message ?? 'speedRoom.loading')}</p>
          <div className="actions">
            <button type="button" onClick={forget}>
              {t('speedRoom.backToLobby')}
            </button>
          </div>
        </section>
      );
    }
    return (
      <section className="table speed-room" aria-label={t('speedRoom.title')}>
        {message && <p role="alert" className="speed-room-message">{t(message)}</p>}

        <RoomInvites
          holdFor={(s) => s}
          token={token}
          game="speed"
          active={active}
          busy={busy}
          canAfford={(s) => s <= balance}
          onUnauthorized={onUnauthorized}
          onJoin={(invited) => void submit(async () => {
            const joined = await joinSpeedRoom(token, invited);
            dismissInvite(token, 'speed', invited).catch(() => {});
            return joined;
          }, { coins: true })}
        />

        <div className="speed-room-panel">
          <h3>{t('speedRoom.create.title')}</h3>
          <p className="hint">{t('speedRoom.intro')}</p>
          <div className="actions" role="group" aria-label={t('speedRoom.stake')}>
            {SPEED_STAKES.map((s) => (
              <button key={s} type="button" aria-pressed={stake === s} disabled={busy} onClick={() => setStake(s)}>
                {s === 0 ? t('speedRoom.stake.free') : s}
              </button>
            ))}
          </div>
          <p className="hint">
            {stake === 0 ? t('speedRoom.heldFree') : t('speedRoom.held', { stake, pot: potOf(stake).toLocaleString() })}
          </p>
          {cannotCreate && <p role="alert" className="speed-room-message">{t('speedRoom.needCoins', { stake })}</p>}
          <div className="actions">
            <button type="button" className="primary" disabled={busy || cannotCreate} onClick={() => void submit(() => createSpeedRoom(token, stake), { coins: true })}>
              {t('speedRoom.create')}
            </button>
          </div>
        </div>

        <div className="speed-room-panel">
          <h3>{t('speedRoom.join.title')}</h3>
          <label className="speed-room-code-input">
            <span>{t('speedRoom.join.label')}</span>
            <input
              value={invite}
              onChange={(e) => {
                setInvite(e.target.value);
                setPreview(undefined);
                setMessage(undefined);
              }}
              placeholder={t('speedRoom.join.placeholder')}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
            />
          </label>
          {invite.trim() !== '' && !isRoomCode(normalized) && <p className="hint">{t('speedRoom.msg.badCode')}</p>}
          {invitePreview && (
            <p role="status" className="speed-room-preview">
              {invitePreview.stake === 0
                ? t('speedRoom.previewFree')
                : t('speedRoom.previewStaked', { stake: invitePreview.stake, pot: potOf(invitePreview.stake).toLocaleString() })}
            </p>
          )}
          {cannotJoin && <p role="alert" className="speed-room-message">{t('speedRoom.needCoins', { stake: invitePreview!.stake })}</p>}
          <div className="actions">
            <button type="button" disabled={busy || !isRoomCode(normalized)} onClick={() => void checkRoom(normalized)}>
              {t('speedRoom.check')}
            </button>
            <button
              type="button"
              className="primary"
              disabled={busy || !isRoomCode(normalized) || cannotJoin}
              onClick={() => void submit(() => joinSpeedRoom(token, normalized), { coins: true })}
            >
              {t('speedRoom.joinButton')}
            </button>
          </div>
        </div>
      </section>
    );
  }

  // ---- In a room
  const me = room.seat;
  const opponentName = room.playerNames[me === 0 ? 1 : 0];
  const opponent = opponentName ?? t('speedRoom.opponent');
  const match = room.match;
  const settlement = room.settlement;
  const winnerIsMe = settlement?.outcome === 'won' || settlement?.outcome === 'forfeit'
    ? settlement.winner === userId
    : undefined;
  const resultText: string | undefined = (() => {
    if (stage !== 'over' || !settlement) return undefined;
    if (settlement.outcome === 'refunded') return t('speedRoom.result.refunded');
    if (settlement.outcome === 'forfeit') return t(winnerIsMe ? 'speedRoom.result.forfeitOther' : 'speedRoom.result.forfeitSelf');
    return t(winnerIsMe ? 'speedRoom.result.won' : 'speedRoom.result.lost');
  })();

  return (
    <section className="table speed-room" aria-label={t('speedRoom.title')}>
      {message && <p role="alert" className="speed-room-message">{t(message)}</p>}

      {stage === 'waiting' && (
        <div className="speed-room-panel">
          <h3>{t('speedRoom.code')}</h3>
          <p className="speed-room-code" aria-label={t('speedRoom.code')}>{room.code}</p>
          <div className="actions">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(room.code).then(() => setCopied(true), () => undefined);
              }}
            >
              {t(copied ? 'speedRoom.copied' : 'speedRoom.copy')}
            </button>
          </div>
          <p className="hint">
            {room.stake === 0 ? t('speedRoom.heldFree') : t('speedRoom.held', { stake: room.stake, pot: potOf(room.stake).toLocaleString() })}
          </p>
          <InviteFriend token={token} game="speed" code={room.code} onUnauthorized={onUnauthorized} />
          <p role="status">{t('speedRoom.waiting')}</p>
        </div>
      )}

      {stage === 'playing' && match && (
        <>
          <p className="hint">{t('speedRoom.race.instructions')}</p>
          <div className="speed-area">
            <p className="speed-count">{t('speedRoom.race.theirStock', { name: opponent, count: match.theirStock })}</p>
            <div className="speed-hand" aria-label={t('speedRoom.race.theirHand', { name: opponent })}>
              {Array.from({ length: match.theirHand }, (_, i) => (
                <span key={i} className="speed-card face-down" aria-hidden="true">?</span>
              ))}
            </div>
          </div>

          <div className="speed-piles" role="list" aria-label={t('speedRoom.race.piles')}>
            {match.piles.map((pile, i) => {
              const top = pile[pile.length - 1];
              return <div key={i} role="listitem" className={`speed-card${isRedCard(top) ? ' red' : ''}`}>{cardLabel(top)}</div>;
            })}
          </div>
          <p className="speed-count">{t('speedRoom.race.spare', { count: match.spare })}</p>

          <div className="speed-area">
            <p className="speed-count">{t('speedRoom.race.yourStock', { count: match.yourStock })}</p>
            <div className="speed-hand">
              {match.yourHand.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  className={`speed-card${isRedCard(card) ? ' red' : ''}`}
                  disabled={penalised}
                  aria-label={t('speedRoom.race.play', { card: cardLabel(card) })}
                  onClick={() => void play(card)}
                >
                  {cardLabel(card)}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {stage === 'over' && (
        <div className="speed-room-over">
          {resultText && <p className="result" role="status">{resultText}</p>}
          {room.stake > 0 && settlement?.outcome !== 'refunded' && <p className="hint">{t('speedRoom.coinsSettled')}</p>}
          <div className="actions">
            <button type="button" className="primary" onClick={forget}>{t('speedRoom.backToLobby')}</button>
          </div>
        </div>
      )}

      {stage !== 'over' && (
        confirmingLeave ? (
          <div className="speed-room-warning" role="alert">
            <p>{t(leaveWarning(stage, me, match?.version), { stake: room.stake })}</p>
            <div className="actions">
              <button type="button" disabled={busy} onClick={leave}>{t('speedRoom.leaveYes')}</button>
              <button type="button" className="primary" disabled={busy} onClick={() => setConfirmingLeave(false)}>{t('speedRoom.stay')}</button>
            </div>
          </div>
        ) : (
          <div className="actions">
            <button type="button" disabled={busy} onClick={leave}>{t('speedRoom.leave')}</button>
          </div>
        )
      )}
    </section>
  );
}
