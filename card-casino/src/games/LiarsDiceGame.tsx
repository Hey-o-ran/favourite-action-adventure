import { useI18n } from '../i18n';
import { LiarsDice } from './LiarsDice';

export function LiarsDiceGame() {
  const { t } = useI18n();
  const you = t('liarsDice.you');
  return <LiarsDice labels={{
    title: t('game.liars-dice.name'),
    instructions: t('liarsDice.instructions'),
    players: [you, t('liarsDice.bot1'), t('liarsDice.bot2')],
    yourDice: t('liarsDice.yourDice'),
    diceRemaining: count => t(count === 1 ? 'liarsDice.remainingOne' : 'liarsDice.remaining', { count }),
    bidDescription: (player, quantity, face) => player === you ? t('liarsDice.yourBid', { quantity, face }) : t('liarsDice.bidDescription', { player, quantity, face }),
    turnDescription: player => player === you ? t('liarsDice.yourTurn') : t('liarsDice.turn', { player }),
    resultDescription: (player, count) => player === you ? t('liarsDice.yourResult', { count }) : t('liarsDice.result', { player, count }),
    winnerDescription: player => player === you ? t('liarsDice.yourWin') : t('liarsDice.winner', { player }),
    handDescription: player => player === you ? t('liarsDice.yourDice') : t('liarsDice.hand', { player }),
    dieDescription: face => t('liarsDice.die', { face }),
    quantity: t('liarsDice.quantity'),
    face: t('liarsDice.face'),
    bid: t('liarsDice.bid'),
    challenge: t('liarsDice.challenge'),
    next: t('liarsDice.next'),
    newGame: t('liarsDice.new'),
    reveal: t('liarsDice.reveal'),
    eliminated: t('liarsDice.eliminated'),
  }} />;
}
