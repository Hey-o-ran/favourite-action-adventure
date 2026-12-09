import { useEffect, useState } from 'react';
import { botAction, challenge, isLegalBid, makeBid, newMatch, nextRound, type DiceMatch } from './liarsDiceRules';
import './liarsDice.css';

export type LiarsDiceLabels = {
  title: string;
  instructions: string;
  players: readonly [string, string, string];
  yourDice: string;
  diceRemaining: (count: number) => string;
  bidDescription: (player: string, quantity: number, face: number) => string;
  turnDescription: (player: string) => string;
  resultDescription: (player: string, count: number) => string;
  winnerDescription: (player: string) => string;
  handDescription: (player: string) => string;
  dieDescription: (face: number) => string;
  quantity: string;
  face: string;
  bid: string;
  challenge: string;
  next: string;
  newGame: string;
  reveal: string;
  eliminated: string;
};

const symbols = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

export function LiarsDice({ labels }: { labels: LiarsDiceLabels }) {
  const [game, setGame] = useState<DiceMatch>(newMatch);
  const [quantity, setQuantity] = useState(1);
  const [face, setFace] = useState(1);
  const total = game.dice.reduce((sum, hand) => sum + hand.length, 0);

  useEffect(() => {
    if (game.turn === 0 || game.reveal || game.winner !== null) return;
    const timer = window.setTimeout(() => {
      setGame(current => {
        const action = botAction(current);
        if (!action) return current;
        return (action.kind === 'challenge' ? challenge(current) : makeBid(current, action.quantity, action.face)) ?? current;
      });
    }, 650);
    return () => window.clearTimeout(timer);
  }, [game]);

  const playerTurn = game.turn === 0 && !game.reveal && game.winner === null;
  const apply = (next: DiceMatch | null) => { if (next) setGame(next); };

  return <section className="table liars-dice">
    <h2>{labels.title}</h2>
    <p>{labels.instructions}</p>
    <div className="liars-dice-players">
      {game.dice.map((hand, player) => <div key={player}>
        <strong>{labels.players[player]}</strong>{' '}
        <span>{hand.length ? labels.diceRemaining(hand.length) : labels.eliminated}</span>
      </div>)}
    </div>
    {!game.reveal && <div>
      <h3>{labels.yourDice}</h3>
      <div className="liars-dice-hand">{game.dice[0].map((die, i) =>
        <span className="liars-die" role="img" aria-label={labels.dieDescription(die)} key={i}>{symbols[die - 1]}</span>)}</div>
    </div>}
    <p aria-live="polite">
      {game.winner !== null ? labels.winnerDescription(labels.players[game.winner])
        : game.reveal ? labels.resultDescription(labels.players[game.reveal.loser], game.reveal.count)
        : labels.turnDescription(labels.players[game.turn])}
    </p>
    {game.bid && <p>{labels.bidDescription(labels.players[game.bid.player], game.bid.quantity, game.bid.face)}</p>}
    {game.reveal && <section>
      <h3>{labels.reveal}</h3>
      {game.reveal.hands.map((hand, player) => <div key={player} className="liars-dice-reveal">
        <strong>{labels.handDescription(labels.players[player])}</strong>
        <span className="liars-dice-hand">{hand.map((die, i) =>
          <span className="liars-die" role="img" aria-label={labels.dieDescription(die)} key={i}>{symbols[die - 1]}</span>)}</span>
      </div>)}
      {game.winner === null && <button type="button" onClick={() => { apply(nextRound(game)); setQuantity(1); setFace(1); }}>{labels.next}</button>}
    </section>}
    {!game.reveal && game.winner === null && <div className="liars-dice-controls">
      <label>{labels.quantity}
        <select value={quantity} onChange={event => setQuantity(Number(event.target.value))} disabled={!playerTurn}>
          {Array.from({ length: total }, (_, i) => <option value={i + 1} key={i}>{i + 1}</option>)}
        </select>
      </label>
      <label>{labels.face}
        <select value={face} onChange={event => setFace(Number(event.target.value))} disabled={!playerTurn}>
          {symbols.map((symbol, i) => <option value={i + 1} key={symbol}>{symbol} ({i + 1})</option>)}
        </select>
      </label>
      <button type="button" disabled={!playerTurn || !isLegalBid(game, quantity, face)} onClick={() => apply(makeBid(game, quantity, face))}>{labels.bid}</button>
      <button type="button" disabled={!playerTurn || !game.bid} onClick={() => apply(challenge(game))}>{labels.challenge}</button>
    </div>}
    <button type="button" onClick={() => { setGame(newMatch()); setQuantity(1); setFace(1); }}>{labels.newGame}</button>
  </section>;
}
