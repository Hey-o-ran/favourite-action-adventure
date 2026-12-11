import { useEffect, useRef, useState } from 'react';
import { useWallet } from '../wallet';
import { BetPanel } from '../components/BetPanel';
import { useI18n } from '../i18n';
import { applyMove, botMove, canPlay, isOver, legalMoves, newGame, resolveStuck, type Card, type SpeedState } from './speedRules';
import './speed.css';

const rankNames = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const suitSymbols = ['♠', '♥', '♦', '♣'];

/** How long a wrong tap locks the player's cards. */
export const WRONG_MOVE_PENALTY_MS = 1000;

function label(card: Card): string {
  return `${rankNames[card.rank - 1]}${suitSymbols[card.suit]}`;
}

function isRed(card: Card): boolean {
  return card.suit === 1 || card.suit === 2;
}

type Phase = 'setup' | 'countdown' | 'playing' | 'over';

export function Speed() {
  const { t } = useI18n();
  const { balance, wager, settle } = useWallet();
  const [phase, setPhase] = useState<Phase>('setup');
  const [stake, setStake] = useState(50);
  const [countdown, setCountdown] = useState(3);
  const [state, setState] = useState<SpeedState>(() => newGame());
  const [message, setMessage] = useState('');
  const [penalised, setPenalised] = useState(false);
  // The stake still held by the wallet for this game. Zero once it has been settled.
  const heldStake = useRef(0);
  const winner = isOver(state);

  // A stake that is still held when the player leaves the game is lost. The ref keeps this to unmount only.
  const settleRef = useRef(settle);
  settleRef.current = settle;
  useEffect(() => () => {
    if (heldStake.current > 0) settleRef.current(0);
    heldStake.current = 0;
  }, []);

  // Settle the stake once, when the game ends.
  useEffect(() => {
    if (!winner || heldStake.current === 0) return;
    settle(winner === 'player' ? heldStake.current * 2 : 0);
    heldStake.current = 0;
    setPhase('over');
  }, [winner, settle]);

  // Count down to the start, 3, 2, 1, then play.
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (countdown === 0) {
      // Leave "Go!" on screen for a moment before the cards unlock.
      const timer = window.setTimeout(() => setPhase('playing'), 600);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => setCountdown(c => c - 1), 800);
    return () => window.clearTimeout(timer);
  }, [phase, countdown]);

  // Unlock the cards once the penalty has run.
  useEffect(() => {
    if (!penalised) return;
    const timer = window.setTimeout(() => setPenalised(false), WRONG_MOVE_PENALTY_MS);
    return () => window.clearTimeout(timer);
  }, [penalised]);

  useEffect(() => {
    if (phase !== 'playing' || winner) return;
    const playerCanMove = legalMoves(state, 'player').length > 0;
    const botCanMove = legalMoves(state, 'bot').length > 0;
    if (!playerCanMove && !botCanMove) {
      const timer = window.setTimeout(() => setState(s => resolveStuck(s)), 900);
      return () => window.clearTimeout(timer);
    }
    if (botCanMove) {
      const timer = window.setTimeout(() => {
        setState(s => {
          const move = botMove(s);
          return move ? applyMove(s, 'bot', move) : s;
        });
      }, 1400 + Math.random() * 1200);
      return () => window.clearTimeout(timer);
    }
  }, [state, winner, phase]);

  function start() {
    if (!wager(stake)) return;
    heldStake.current = stake;
    setState(newGame());
    setMessage('');
    setCountdown(3);
    setPhase('countdown');
  }

  function play(handIndex: number) {
    if (phase !== 'playing' || penalised) return;
    const card = state.playerHand[handIndex];
    const pileIndex = state.piles.findIndex(pile => canPlay(card, pile));
    if (pileIndex < 0) {
      setMessage(t('speed.noMove'));
      setPenalised(true);
      return;
    }
    setMessage('');
    setState(s => applyMove(s, 'player', { handIndex, pileIndex }));
  }

  const cardsLocked = phase !== 'playing' || winner !== null || penalised;
  const countdownText = countdown > 0 ? String(countdown) : t('speed.go');

  return <section className="table speed">
    <h2>{t('game.speed.name')}</h2>
    <p>{t('speed.instructions')}</p>

    {phase === 'setup' || phase === 'over' ? <div className="speed-start">
      <BetPanel value={stake} onChange={setStake} max={balance} disabled={false} />
      <button className="primary" type="button" onClick={start} disabled={balance < 1 || stake < 1 || stake > balance}>
        {t('speed.start')}
      </button>
    </div> : null}

    <p aria-live="polite">
      {phase === 'countdown' ? countdownText
        : winner ? (winner === 'player' ? t('speed.won') : t('speed.lost'))
        : message}
    </p>

    <div className="speed-area">
      <p className="speed-count">{t('speed.botStock', { count: state.botStock.length })}</p>
      <div className="speed-hand" aria-label={t('speed.botArea')}>
        {state.botHand.map(card => <span key={card.id} className="speed-card face-down" aria-label={t('speed.botCard')}>?</span>)}
      </div>
    </div>

    <div className="speed-piles" role="list" aria-label={t('speed.piles')}>
      {state.piles.map((pile, i) => {
        const top = pile[pile.length - 1];
        return <div key={i} role="listitem" className={`speed-card${isRed(top) ? ' red' : ''}`}>{label(top)}</div>;
      })}
    </div>
    <p className="speed-count">{t('speed.spare', { count: state.spare.length })}</p>

    <div className="speed-area">
      <p className="speed-count">{t('speed.yourStock', { count: state.playerStock.length })}</p>
      <div className="speed-hand">
        {state.playerHand.map((card, i) => <button
          key={card.id} type="button"
          className={`speed-card${isRed(card) ? ' red' : ''}`}
          disabled={cardsLocked}
          aria-label={t('speed.playCard', { card: label(card) })}
          onClick={() => play(i)}
        >{label(card)}</button>)}
      </div>
    </div>
  </section>;
}
