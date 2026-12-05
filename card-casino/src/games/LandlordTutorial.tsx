import { useState } from 'react';
import { LandlordCardView } from '../components/LandlordCardView';
import { useI18n } from '../i18n';
import { beats, classify, BIG_JOKER, DEFAULT_OPTIONS, type LCard } from './landlordRules';

const STARTING_HAND: LCard[] = [
  { id: 0, rank: 7, suit: 'spades' },
  { id: 1, rank: 7, suit: 'hearts' },
  { id: 2, rank: 4, suit: 'diamonds' },
  { id: 3, rank: 3, suit: 'clubs' },
];
const OPPONENT_PAIR: LCard[] = [
  { id: 4, rank: 6, suit: 'spades' },
  { id: 5, rank: 6, suit: 'clubs' },
];
const OPPONENT_HIGHEST_SINGLE: LCard[] = [{ id: 6, rank: BIG_JOKER }];

const PROMPTS = ['landlord.guide.single', 'landlord.guide.pair', 'landlord.guide.pass', 'landlord.guide.done'] as const;
const OPPONENT_PLAYS = [[], OPPONENT_PAIR, OPPONENT_HIGHEST_SINGLE, []];

export function LandlordTutorial({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const [step, setStep] = useState(0);
  const [hand, setHand] = useState(STARTING_HAND);
  const [selected, setSelected] = useState<number[]>([]);
  const opponentCards = OPPONENT_PLAYS[step];
  const opponentPlay = classify(opponentCards, DEFAULT_OPTIONS);
  const play = classify(hand.filter((card) => selected.includes(card.id)), DEFAULT_OPTIONS);
  const canPlay = (step === 0 && play?.kind === 'single' && play.rank <= 4) ||
    (step === 1 && play?.kind === 'pair' && opponentPlay !== null && beats(play, opponentPlay));
  const done = step === PROMPTS.length - 1;

  function playSelected() {
    if (!canPlay) return;
    setHand(hand.filter((card) => !selected.includes(card.id)));
    setSelected([]);
    setStep(step + 1);
  }

  return (
    <section className="blackjack-guide" aria-labelledby="landlord-guide-title">
      <h2 id="landlord-guide-title">{t('landlord.guide.title')}</h2>
      <p role="status">{t(PROMPTS[step])}</p>
      {!done && (
        <>
          {opponentCards.length > 0 && (
            <div className="last-play" role="region" aria-label={t('landlord.lastPlay')}>
              <div className="cards">
                {opponentCards.map((card) => <LandlordCardView key={card.id} card={card} />)}
              </div>
            </div>
          )}
          <h3>{t('landlord.yourHand')}</h3>
          <div className="cards landlord-hand" role="group" aria-label={t('landlord.yourHand')}>
            {hand.map((card) => (
              <LandlordCardView
                key={card.id}
                card={card}
                selected={selected.includes(card.id)}
                onClick={step < 2 ? () => setSelected((current) => current.includes(card.id)
                  ? current.filter((id) => id !== card.id) : [...current, card.id]) : undefined}
              />
            ))}
          </div>
        </>
      )}
      <div className="actions">
        {!done && (
          <>
            <button className="primary" onClick={playSelected} disabled={!canPlay}>{t('landlord.play')}</button>
            <button onClick={() => setStep(3)} disabled={step !== 2}>{t('landlord.pass')}</button>
          </>
        )}
        <button className={done ? 'primary' : undefined} onClick={onClose}>
          {t(done ? 'landlord.guide.finish' : 'landlord.guide.skip')}
        </button>
      </div>
    </section>
  );
}
