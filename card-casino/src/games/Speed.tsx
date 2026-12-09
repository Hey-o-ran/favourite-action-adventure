import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { applyMove, botMove, canPlay, isOver, legalMoves, newGame, resolveStuck, type Card, type SpeedState } from './speedRules';
import './speed.css';

const rankNames = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const suitSymbols = ['♠', '♥', '♦', '♣'];

function label(card: Card): string {
  return `${rankNames[card.rank - 1]}${suitSymbols[card.suit]}`;
}

function isRed(card: Card): boolean {
  return card.suit === 1 || card.suit === 2;
}

export function Speed() {
  const { t } = useI18n();
  const [state, setState] = useState<SpeedState>(() => newGame());
  const [message, setMessage] = useState('');
  const winner = isOver(state);

  useEffect(() => {
    if (winner) return;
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
  }, [state, winner]);

  function play(handIndex: number) {
    const card = state.playerHand[handIndex];
    const pileIndex = state.piles.findIndex(pile => canPlay(card, pile));
    if (pileIndex < 0) {
      setMessage(t('speed.noMove'));
      return;
    }
    setMessage('');
    setState(s => applyMove(s, 'player', { handIndex, pileIndex }));
  }

  return <section className="table speed">
    <h2>{t('game.speed.name')}</h2>
    <p>{t('speed.instructions')}</p>
    <p aria-live="polite">{winner ? (winner === 'player' ? t('speed.won') : t('speed.lost')) : message}</p>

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
          disabled={winner !== null}
          aria-label={t('speed.playCard', { card: label(card) })}
          onClick={() => play(i)}
        >{label(card)}</button>)}
      </div>
    </div>

    <button type="button" onClick={() => { setState(newGame()); setMessage(''); }}>{t('speed.new')}</button>
  </section>;
}
