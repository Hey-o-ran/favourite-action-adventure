import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ApiError,
  actInLandlordRoom,
  claimLandlordForfeit,
  claimableAtOf,
  createLandlordRoom,
  dismissInvite,
  getLandlordRoom,
  joinLandlordRoom,
  leaveLandlordRoom,
  previewLandlordRoom,
  type LandlordAction,
  type LandlordPreview,
  type LandlordRoomView,
} from '../api';
import { InviteFriend } from '../components/InviteFriend';
import { LandlordCardView } from '../components/LandlordCardView';
import { RoomInvites } from '../components/RoomInvites';
import { useI18n, type MessageKey } from '../i18n';
import { useRoomPolling } from '../useRoomPolling';
import {
  LANDLORD_STAKES,
  SEATS,
  bidChoices,
  canStart,
  canStartWithBots,
  cardsFromServer,
  checkPlay,
  claimState,
  clearSavedRoom,
  escrowOf,
  isBotSeat,
  isMyTurn,
  isRoomCode,
  leaveCase,
  loadSavedRoom,
  myId,
  myOutcome,
  normalizeRoomCode,
  roomStage,
  saveRoom,
  seatLabel,
  seatName,
  serverIdsOf,
} from './landlordRoom';
import { sortHand } from './landlordRules';

type Props = {
  userId: string;
  token: string;
  /** Whether the Landlord game is the one on screen. A room is only refreshed while it is. */
  active: boolean;
  onUnauthorized: () => void;
  /** The practice balance. A room holds coins from it, so only a room it can cover can be created or joined. */
  balance: number;
  /** Saves any pending balance change, so coins are held from the balance the server already has. */
  flushBalance: () => Promise<void>;
  /** Loads the practice balance again, after coins were held or a game settled. */
  reloadBalance: () => Promise<void>;
};

/** A wait in seconds, written as minutes and seconds (m:ss) for the claim countdown. */
const countdown = (seconds: number) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');

/** The switch between playing the bots and playing a room with friends. The solo game stays mounted while a room is open. */
export function LandlordModes({ children, ...props }: Props & { children: ReactNode }) {
  const { t } = useI18n();
  // A room the player was in before a refresh or a closed tab is opened again.
  const [roomMode, setRoomMode] = useState(() => loadSavedRoom(props.userId) !== null);
  return (
    <>
      <div className="actions landlord-room-modes">
        <button type="button" aria-pressed={!roomMode} onClick={() => setRoomMode(false)}>
          {t('landlordRoom.practice')}
        </button>
        <button type="button" aria-pressed={roomMode} onClick={() => setRoomMode(true)}>
          {t('landlordRoom.title')}
        </button>
      </div>
      <div hidden={roomMode}>{children}</div>
      {roomMode && <LandlordRoomScreen {...props} />}
    </>
  );
}

function LandlordRoomScreen({ userId, token, active, onUnauthorized, balance, flushBalance, reloadBalance }: Props) {
  const { t } = useI18n();
  const [code, setCode] = useState(() => loadSavedRoom(userId) ?? '');
  const [room, setRoom] = useState<LandlordRoomView>();
  const [invite, setInvite] = useState('');
  // What the invite typed in the join box shows, once checked. It only counts while the typed code is still that one.
  const [preview, setPreview] = useState<LandlordPreview>();
  const [stake, setStake] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<MessageKey>();
  // Leaving can cost coins, so the first press only asks.
  const [confirmingLeave, setConfirmingLeave] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [copied, setCopied] = useState(false);
  // When the server will accept a claim, learned from a claim that came too early. Only a fallback for `claimableAt`.
  const [claimableAt, setClaimableAt] = useState<number>();
  const [now, setNow] = useState(() => Date.now());
  const inFlight = useRef(false);
  // Leaving invalidates an answer still on its way, even if the same room is joined again.
  const generation = useRef(0);
  const codeRef = useRef(code);
  codeRef.current = code;
  const settledSeen = useRef('');

  const stage = room ? roomStage(room) : undefined;

  const forget = useCallback(() => {
    generation.current++;
    clearSavedRoom(userId);
    setCode('');
    setRoom(undefined);
    setConfirmingLeave(false);
    setSelected([]);
    setClaimableAt(undefined);
  }, [userId]);

  // Keep the room up to date, unless it is over or this is not the game on screen.
  useRoomPolling({
    load: () => getLandlordRoom(token, codeRef.current),
    onRoom: (latest) => {
      if (latest.code !== codeRef.current) return;
      setRoom((previous) => (previous?.code === latest.code && previous.version > latest.version ? previous : latest));
      setMessage((m) => (m === 'landlordRoom.msg.connection' ? undefined : m));
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 401) onUnauthorized();
      else if (error instanceof ApiError && error.status === 404) {
        forget();
        setMessage('landlordRoom.msg.unavailable');
      } else setMessage('landlordRoom.msg.connection');
    },
    enabled: active && code !== '' && stage !== 'over',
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

  // A cards selection only means something for the hand it was made on: drop cards that are gone.
  const handCards = room?.game ? sortHand(cardsFromServer(room.game.hand)) : [];
  useEffect(() => {
    setSelected((s) => {
      const keep = s.filter((id) => handCards.some((c) => c.id === id));
      return keep.length === s.length ? s : keep;
    });
  }, [room?.version]);

  // A claim that came too early only holds for the move it was made on.
  useEffect(() => {
    setClaimableAt(undefined);
    setConfirmingLeave(false);
  }, [code, room?.version]);

  const claim = room ? claimState(room, now) : { waitingOnOther: false, secondsLeft: 0 };
  const claimDeadline = room && claim.waitingOnOther ? (room.claimableAt ?? claimableAt) : undefined;
  useEffect(() => {
    if (claimDeadline === undefined || claimDeadline <= Date.now()) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [claimDeadline]);
  const secondsToClaim = claimDeadline === undefined ? 0 : Math.max(0, Math.ceil((claimDeadline - now) / 1000));

  async function checkRoom(invitation: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setMessage(undefined);
    setPreview(undefined);
    try {
      setPreview(await previewLandlordRoom(token, invitation));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onUnauthorized();
      else setMessage(error instanceof ApiError && error.status === 404 ? 'landlordRoom.msg.unavailable' : 'landlordRoom.msg.connection');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  /**
   * Sends one request about the room. `coins` is for requests that hold coins or give them back: any pending balance change
   * is saved first and the balance is loaded again afterwards. `closes` is for leaving: success goes back to the lobby.
   */
  async function submit(request: () => Promise<LandlordRoomView>, options: { coins?: boolean; closes?: boolean } = {}) {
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
      setSelected([]);
      setRoom((previous) => (previous?.code === next.code && previous.version > next.version ? previous : next));
    } catch (error) {
      if (generation.current !== current) return;
      const tooEarly = claimableAtOf(error);
      if (error instanceof ApiError && error.status === 401) onUnauthorized();
      else if (tooEarly !== undefined) {
        setClaimableAt(tooEarly);
        setNow(Date.now());
      } else if (options.closes && error instanceof ApiError && error.status === 404) forget();
      else if (error instanceof ApiError && error.code === 'NOT_ENOUGH_COINS') setMessage('landlordRoom.msg.notEnough');
      else if (error instanceof ApiError && error.code === 'ILLEGAL_MOVE') setMessage('landlordRoom.msg.illegal');
      else if (error instanceof ApiError && error.status === 409) setMessage('landlordRoom.msg.conflict');
      else if (error instanceof ApiError && error.status === 404) setMessage('landlordRoom.msg.unavailable');
      else setMessage('landlordRoom.msg.connection');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const act = (action: LandlordAction) => {
    if (room) void submit(() => actInLandlordRoom(token, code, room.version, action));
  };

  function leave() {
    if (!room || stage === 'over') return forget();
    // Leaving can end the room or cost the held coins, so say what will happen first.
    if (!confirmingLeave) return setConfirmingLeave(true);
    void submit(() => leaveLandlordRoom(token, code), { coins: true, closes: true });
  }

  const toggle = (id: number) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  // ---- Lobby: no room yet
  if (!room) {
    const normalized = normalizeRoomCode(invite);
    const invitePreview = preview?.code === normalized ? preview : undefined;
    const createCost = escrowOf(stake);
    const cannotCreate = createCost > balance;
    const cannotJoin = !!invitePreview && invitePreview.escrow > balance;
    // A saved room is being loaded: nothing to choose yet.
    if (code) {
      return (
        <section className="table landlord-room" aria-label={t('landlordRoom.title')}>
          <p role="status">{t(message ?? 'landlordRoom.loading')}</p>
          <div className="actions">
            <button type="button" onClick={forget}>
              {t('landlordRoom.backToLobby')}
            </button>
          </div>
        </section>
      );
    }
    return (
      <section className="table landlord-room" aria-label={t('landlordRoom.title')}>
        {message && <p role="alert" className="landlord-room-message">{t(message)}</p>}

        <RoomInvites holdFor={escrowOf} token={token} game="landlord" active={active} busy={busy} canAfford={(s) => escrowOf(s) <= balance} onUnauthorized={onUnauthorized}
          onJoin={(invited) => void submit(async () => {
            const joined = await joinLandlordRoom(token, invited);
            dismissInvite(token, 'landlord', invited).catch(() => {});
            return joined;
          }, { coins: true })} />

        <div className="landlord-room-panel">
          <h3>{t('landlordRoom.create.title')}</h3>
          <p className="hint">{t('landlordRoom.needThree')}</p>
          <div className="actions" role="group" aria-label={t('landlordRoom.stake')}>
            {LANDLORD_STAKES.map((s) => (
              <button key={s} type="button" aria-pressed={stake === s} disabled={busy} onClick={() => setStake(s)}>
                {s === 0 ? t('landlordRoom.stake.free') : s}
              </button>
            ))}
          </div>
          <p className="hint">
            {stake === 0 ? t('landlordRoom.heldFree') : t('landlordRoom.held', { stake, escrow: createCost.toLocaleString() })}
          </p>
          {cannotCreate && <p role="alert" className="landlord-room-message">{t('landlordRoom.needCoins', { escrow: createCost.toLocaleString() })}</p>}
          <div className="actions">
            <button type="button" className="primary" disabled={busy || cannotCreate} onClick={() => void submit(() => createLandlordRoom(token, stake), { coins: true })}>
              {t('landlordRoom.create')}
            </button>
          </div>
        </div>

        <div className="landlord-room-panel">
          <h3>{t('landlordRoom.join.title')}</h3>
          <label className="landlord-room-code-input">
            <span>{t('landlordRoom.join.label')}</span>
            <input
              value={invite}
              onChange={(e) => {
                setInvite(e.target.value);
                setPreview(undefined);
                setMessage(undefined);
              }}
              placeholder={t('landlordRoom.join.placeholder')}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
            />
          </label>
          {invite.trim() !== '' && !isRoomCode(normalized) && <p className="hint">{t('landlordRoom.msg.badCode')}</p>}
          {invitePreview && (
            <p role="status" className="landlord-room-preview">
              {invitePreview.stake === 0
                ? t('landlordRoom.previewFree', { taken: invitePreview.seatsTaken })
                : t('landlordRoom.previewStaked', {
                    stake: invitePreview.stake,
                    escrow: invitePreview.escrow.toLocaleString(),
                    taken: invitePreview.seatsTaken,
                  })}
            </p>
          )}
          {cannotJoin && <p role="alert" className="landlord-room-message">{t('landlordRoom.needCoins', { escrow: invitePreview!.escrow.toLocaleString() })}</p>}
          <div className="actions">
            <button type="button" disabled={busy || !isRoomCode(normalized)} onClick={() => void checkRoom(normalized)}>
              {t('landlordRoom.check')}
            </button>
            <button
              type="button"
              className="primary"
              disabled={busy || !isRoomCode(normalized) || cannotJoin}
              onClick={() => void submit(() => joinLandlordRoom(token, normalized), { coins: true })}
            >
              {t('landlordRoom.joinButton')}
            </button>
          </div>
        </div>
      </section>
    );
  }

  // ---- In a room
  const game = room.game;
  const me = room.seat;
  // A player is shown by name. A bot, or a name the server does not have, is shown by where they sit.
  const seatText = (seat: number, midSentence = false) => {
    const name = seat === me ? undefined : seatName(room, seat);
    if (name) return name;
    const label = t(`landlordRoom.seat.${seatLabel(seat, me)}` as MessageKey);
    return midSentence && seat !== me ? label.toLowerCase() : label;
  };
  /** Where a named player sits, so that two people are told apart from the bots and from each other. */
  const sideTag = (seat: number) =>
    seat !== me && seatName(room, seat) ? <span className="landlord-room-tag"> · {t(`landlordRoom.side.${seatLabel(seat, me)}` as MessageKey)}</span> : null;
  const turnText = (seat: number) => (seat === me ? t('landlordRoom.turn.you') : t('landlordRoom.waitingFor', { who: seatText(seat, true) }));
  const myTurn = isMyTurn(room);
  const awaitingSeat = room.awaiting === undefined ? -1 : room.players.indexOf(room.awaiting);
  const selectedCards = handCards.filter((c) => selected.includes(c.id));
  const check = game ? checkPlay(selectedCards, game.trick) : 'none';
  const canPlay = myTurn && stage === 'playing' && check === 'ok' && !busy;
  const others = [(me + 1) % SEATS, (me + 2) % SEATS];
  const leaving = leaveCase(room);
  const outcome = myOutcome(room);
  const settlement = room.settlement;
  const result = game?.result ?? (settlement?.outcome === 'played' ? { ...settlement, spring: false } : undefined);

  const resultText: string | undefined = (() => {
    if (stage !== 'over') return undefined;
    if (settlement?.outcome === 'refunded') return t('landlordRoom.settle.refunded');
    if (settlement?.outcome === 'forfeit') {
      return settlement.forfeitedBy === myId(room) ? t('landlordRoom.settle.forfeitSelf') : t('landlordRoom.settle.forfeitOther');
    }
    if (outcome && result) {
      const role = t(outcome.side === 'landlord' ? 'landlordRoom.role.landlord' : 'landlordRoom.role.farmer');
      const text = t(outcome.won ? 'landlordRoom.result.won' : 'landlordRoom.result.lost', { role, multiplier: result.multiplier });
      return result.spring ? `${text} ${t('landlordRoom.result.spring')}` : text;
    }
    return undefined;
  })();

  const cardRow = (ids: readonly string[]) =>
    sortHand(cardsFromServer(ids)).map((c) => <LandlordCardView key={c.id} card={c} />);

  return (
    <section className="table landlord-room" aria-label={t('landlordRoom.title')}>
      {message && <p role="alert" className="landlord-room-message">{t(message)}</p>}

      {stage === 'waiting' && (
        <div className="landlord-room-panel">
          <h3>{t('landlordRoom.code')}</h3>
          <p className="landlord-room-code" aria-label={t('landlordRoom.code')}>{room.code}</p>
          <div className="actions">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(room.code).then(() => setCopied(true), () => undefined);
              }}
            >
              {t(copied ? 'landlordRoom.copied' : 'landlordRoom.copy')}
            </button>
          </div>
          <p className="hint">
            {room.stake === 0 ? t('landlordRoom.heldFree') : t('landlordRoom.held', { stake: room.stake, escrow: room.escrow.toLocaleString() })}
          </p>
          {room.players.length < SEATS && <InviteFriend token={token} game="landlord" code={room.code} onUnauthorized={onUnauthorized} />}
          <ul className="landlord-room-seats" aria-label={t('landlordRoom.players')}>
            {Array.from({ length: SEATS }, (_, seat) => (
              <li key={seat}>
                {seat < room.players.length ? seatText(seat) : t('landlordRoom.empty')}
                {seat < room.players.length && sideTag(seat)}
                {seat === 0 && <span className="landlord-room-tag"> · {t('landlordRoom.host')}</span>}
              </li>
            ))}
          </ul>
          <p role="status">
            {room.players.length < SEATS
              ? t(me === 0 ? 'landlordRoom.waiting' : 'landlordRoom.waitingGuest', { n: room.players.length })
              : me === 0
                ? t('landlordRoom.readyToStart')
                : t('landlordRoom.waitHost')}
          </p>
          {canStart(room) && (
            <div className="actions">
              <button type="button" className="primary" disabled={busy} onClick={() => act({ action: 'start' })}>
                {t('landlordRoom.start')}
              </button>
            </div>
          )}
          {canStartWithBots(room) && (
            <>
              <div className="actions">
                <button type="button" className="primary" disabled={busy} onClick={() => act({ action: 'start', fillWithBots: true })}>
                  {t('landlordRoom.startBots')}
                </button>
              </div>
              {room.stake > 0 && <p className="hint">{t('landlordRoom.botsNote')}</p>}
            </>
          )}
        </div>
      )}

      {game && (
        <>
          <div className="landlord-room-opponents">
            {others.map((seat) => (
              <div key={seat} className="landlord-room-opponent" aria-current={stage !== 'over' && game.turn === seat ? 'true' : undefined}>
                <strong>{seatText(seat)}</strong>
                {sideTag(seat)}
                {seat === 0 && <span className="landlord-room-tag"> · {t('landlordRoom.host')}</span>}
                {isBotSeat(room, seat) && <span className="landlord-room-tag"> · {t('landlordRoom.bot')}</span>}
                {game.landlord === seat && stage !== 'bidding' &&<span className="landlord-room-tag"> · {t('landlordRoom.landlord')}</span>}
                <div>{t('landlordRoom.cardCount', { n: game.cardCounts[seat] ?? 0 })}</div>
              </div>
            ))}
          </div>

          {stage === 'bidding' && (
            <>
              <p className="hint">{t('landlord.bidPrompt')}</p>
              {game.bids.some((b) => b !== null) && (
                <p className="hint">
                  {game.bids
                    .map((b, seat) => (b === null ? undefined : t('landlord.bidLine', { who: seatText(seat), bid: b === 'pass' ? t('landlord.passed') : String(b) })))
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </>
          )}

          {stage !== 'bidding' && game.landlord !== undefined && (
            <>
              <p className="hint">
                {game.landlord === me ? t('landlordRoom.youLandlord') : t('landlordRoom.otherLandlord', { who: seatText(game.landlord) })}
              </p>
              <p className="hint">{t('landlord.multiplier', { value: game.multiplier })}</p>
              <div role="group" aria-label={t('landlord.bottom')} className="cards landlord-bottom">
                {cardRow(game.bottom ?? [])}
              </div>
              <div role="region" aria-label={t('landlord.lastPlay')} className="last-play">
                {game.trick ? (
                  <>
                    <span>{t('landlord.played', { who: seatText(game.trick.by) })}</span>
                    <div className="cards">{cardRow(game.trick.cards)}</div>
                  </>
                ) : (
                  <span>{t('landlord.noPlay')}</span>
                )}
              </div>
            </>
          )}

          {stage !== 'over' && (
            <p className="result" role="status">
              {awaitingSeat >= 0 ? turnText(awaitingSeat) : turnText(game.turn)}
            </p>
          )}

          {stage !== 'over' && (
            <div className="hand">
              <h3>{t('landlord.yourHand')}</h3>
              <div className="cards landlord-hand" role="group" aria-label={t('landlord.yourHand')}>
                {handCards.map((c) => (
                  <LandlordCardView key={c.id} card={c} selected={selected.includes(c.id)} onClick={() => toggle(c.id)} />
                ))}
              </div>
              {stage === 'playing' && myTurn && (check === 'invalid' || check === 'cannotBeat') && (
                <p className="hint" role="status">{t(check === 'invalid' ? 'landlordRoom.check.invalid' : 'landlordRoom.check.cannotBeat')}</p>
              )}
            </div>
          )}

          <div className="actions">
            {stage === 'bidding' && myTurn && (
              <>
                {bidChoices(game).map((bid) => (
                  <button key={bid} type="button" className="primary" disabled={busy} onClick={() => act({ action: 'bid', bid })}>
                    {t('landlord.bid', { amount: bid })}
                  </button>
                ))}
                <button type="button" disabled={busy} onClick={() => act({ action: 'pass' })}>
                  {t('landlord.passBid')}
                </button>
              </>
            )}
            {stage === 'playing' && (
              <>
                <button type="button" className="primary" disabled={!canPlay} onClick={() => act({ action: 'play', cards: serverIdsOf(selectedCards) })}>
                  {t('landlord.play')}
                </button>
                <button type="button" disabled={!myTurn || busy || !game.trick} onClick={() => act({ action: 'pass' })}>
                  {t('landlord.pass')}
                </button>
                <button type="button" disabled={selected.length === 0} onClick={() => setSelected([])}>
                  {t('landlordRoom.clear')}
                </button>
              </>
            )}
          </div>
        </>
      )}

      {/* How it ended. A room closed before the deal has no game, so this does not depend on one. */}
      {stage === 'over' && (
        <div className="landlord-room-over">
          {resultText && <p className="result" role="status">{resultText}</p>}
          {room.stake > 0 && settlement && <p className="hint">{t('landlordRoom.coinsSettled')}</p>}
          {game?.hands && (
            <div className="landlord-room-hands">
              <h3>{t('landlordRoom.allHands')}</h3>
              {game.hands.map((hand, seat) => (
                <div key={seat} className="hand">
                  <strong>{seatText(seat)}</strong>
                  <div className="cards">{cardRow(hand)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {claim.waitingOnOther && stage !== 'over' && (
        <div className="landlord-room-claim">
          <p className="hint">{t('landlordRoom.claimNote', { who: awaitingSeat >= 0 ? seatText(awaitingSeat) : '' })}</p>
          <div className="actions">
            <button type="button" disabled={busy || secondsToClaim > 0} onClick={() => void submit(() => claimLandlordForfeit(token, code), { coins: true })}>
              {secondsToClaim > 0 ? t('landlordRoom.claimIn', { time: countdown(secondsToClaim) }) : t('landlordRoom.claim')}
            </button>
          </div>
        </div>
      )}

      {confirmingLeave && stage !== 'over' ? (
        <div className="landlord-room-warning" role="alert">
          <p>{t(`landlordRoom.leave.${leaving}` as MessageKey, { escrow: room.escrow.toLocaleString() })}</p>
          <div className="actions">
            <button type="button" disabled={busy} onClick={leave}>
              {t('landlordRoom.leaveYes')}
            </button>
            <button type="button" className="primary" disabled={busy} onClick={() => setConfirmingLeave(false)}>
              {t('landlordRoom.stay')}
            </button>
          </div>
        </div>
      ) : (
        <div className="actions">
          <button type="button" disabled={busy} onClick={leave}>
            {stage === 'over' ? t('landlordRoom.backToLobby') : t('landlordRoom.leave')}
          </button>
        </div>
      )}
    </section>
  );
}
