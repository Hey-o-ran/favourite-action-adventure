import { useEffect, useState } from 'react';
import type { Card } from '../cards';
import { CardView } from '../components/CardView';
import {
  botPeggingIndex, discardToCrib, newCribbageGame, nextCribbageDeal,
  playableIndices, playPeggingCard, type CountEvent, type CribbageGame, type PegEvent,
} from './cribbageGame';
import { cribValue } from './cribbageRules';
import './cribbage.css';

export type CribbageLabels = {
  title: string;
  instructions: string;
  players: readonly [string, string];
  score: (player: string, points: number) => string;
  dealer: (player: string) => string;
  turn: (player: string) => string;
  winner: (player: string) => string;
  starter: string;
  hand: string;
  crib: string;
  discardHelp: string;
  discard: string;
  nextDeal: string;
  newGame: string;
  botCards: (count: number) => string;
  peggingCount: (count: number) => string;
  cardName: (card: Card) => string;
  lastPlay: (player: string, card: string, points: number) => string;
  skipped: (player: string) => string;
  endGo: string;
  endLast: string;
  endThirtyOne: string;
  countEvent: (player: string, isCrib: boolean, points: number) => string;
  scoreDetails: (event: CountEvent) => string;
  heels: (player: string) => string;
};

function PlayedCard({ card, label }: { card: Card; label: string }) {
  return <span role="img" aria-label={label}><span aria-hidden="true"><CardView card={card} /></span></span>;
}

export function Cribbage({ labels }: { labels: CribbageLabels }) {
  const [game, setGame] = useState<CribbageGame>(newCribbageGame);
  const [selected, setSelected] = useState<number[]>([]);

  useEffect(() => {
    if (game.phase !== 'pegging' || game.turn !== 1 || game.winner !== null) return;
    const timer = window.setTimeout(() => {
      setGame(current => {
        const index = botPeggingIndex(current);
        return index === null ? current : playPeggingCard(current, 1, index) ?? current;
      });
    }, 650);
    return () => window.clearTimeout(timer);
  }, [game]);

  const pick = (index: number) => setSelected(current =>
    current.includes(index) ? current.filter(i => i !== index) : current.length < 2 ? [...current, index] : current);
  const apply = (next: CribbageGame | null) => { if (next) { setGame(next); setSelected([]); } };
  const hand = game.phase === 'discard' ? game.hands[0] : game.remaining[0];
  const legal = game.phase === 'pegging' && game.turn === 0 ? playableIndices(game, 0) : [];
  const count = game.sequence.reduce((sum, card) => sum + cribValue(card), 0);
  const endLabel = (event: PegEvent) => event.end === 'go' ? labels.endGo
    : event.end === 'last' ? labels.endLast : event.end === '31' ? labels.endThirtyOne : null;

  return <section className="table cribbage">
    <h2>{labels.title}</h2>
    <p>{labels.instructions}</p>
    <div className="cribbage-scores" aria-live="polite">
      {game.scores.map((points, player) => <div key={player}>
        <strong>{labels.score(labels.players[player], points)}</strong>
        <progress max={121} value={points} aria-label={labels.score(labels.players[player], points)} />
      </div>)}
    </div>
    <p>{labels.dealer(labels.players[game.dealer])}</p>
    {game.phase !== 'discard' && <div>
      <h3>{labels.starter}</h3>
      <PlayedCard card={game.starter} label={labels.cardName(game.starter)} />
      {game.starter.rank === 11 && <p>{labels.heels(labels.players[game.dealer])}</p>}
    </div>}
    <p aria-live="polite">{game.winner !== null ? labels.winner(labels.players[game.winner])
      : game.phase === 'pegging' ? labels.turn(labels.players[game.turn]) : ''}</p>
    {game.phase === 'pegging' && <>
      <p>{labels.botCards(game.remaining[1].length)}</p>
      <p>{labels.peggingCount(count)}</p>
      {game.lastPlay && <div aria-live="polite">
        <p>{labels.lastPlay(labels.players[game.lastPlay.player], labels.cardName(game.lastPlay.card), game.lastPlay.points)}</p>
        {game.lastPlay.skipped !== null && <p>{labels.skipped(labels.players[game.lastPlay.skipped])}</p>}
        {endLabel(game.lastPlay) && <p>{endLabel(game.lastPlay)}</p>}
      </div>}
    </>}
    {(game.phase === 'discard' || game.phase === 'pegging') && <>
      <h3>{labels.hand}</h3>
      {game.phase === 'discard' && <p>{labels.discardHelp}</p>}
      <div className="cribbage-cards">
        {hand.map((card, i) => <button type="button" className="cribbage-card" key={`${card.rank}-${card.suit}`}
          aria-label={labels.cardName(card)}
          aria-pressed={game.phase === 'discard' ? selected.includes(i) : undefined}
          disabled={game.phase === 'discard' ? selected.length === 2 && !selected.includes(i) : !legal.includes(i)}
          onClick={() => game.phase === 'discard' ? pick(i) : apply(playPeggingCard(game, 0, i))}>
          <span aria-hidden="true"><CardView card={card} /></span>
        </button>)}
      </div>
      {game.phase === 'discard' && <button type="button" disabled={selected.length !== 2}
        onClick={() => apply(discardToCrib(game, selected))}>{labels.discard}</button>}
    </>}
    {game.phase === 'show' && <div className="cribbage-show">
      {game.hands.map((cards, player) => <section key={player}>
        <h3>{labels.players[player]}</h3>
        <div className="cribbage-cards">{cards.map(card => <PlayedCard key={`${card.rank}-${card.suit}`} card={card} label={labels.cardName(card)} />)}</div>
      </section>)}
      <section><h3>{labels.crib}</h3><div className="cribbage-cards">
        {game.crib.map(card => <PlayedCard key={`${card.rank}-${card.suit}`} card={card} label={labels.cardName(card)} />)}
      </div></section>
      {game.countEvents.map((event, i) => <div key={i}>
        <p>{labels.countEvent(labels.players[event.player], event.kind === 'crib', event.score.total)}</p>
        <p>{labels.scoreDetails(event)}</p>
      </div>)}
      {game.winner === null && <button type="button" onClick={() => apply(nextCribbageDeal(game))}>{labels.nextDeal}</button>}
    </div>}
    <button type="button" onClick={() => { setGame(newCribbageGame()); setSelected([]); }}>{labels.newGame}</button>
  </section>;
}
