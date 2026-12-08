import { rankLabel } from '../cards';
import { useI18n } from '../i18n';
import { Cribbage, type CribbageLabels } from './Cribbage';

export function CribbageGameScreen() {
  const { t } = useI18n();
  const labels: CribbageLabels = {
    title: t('game.cribbage.name'),
    instructions: t('cribbage.instructions'),
    players: [t('cribbage.you'), t('cribbage.bot')],
    score: (player, points) => t('cribbage.score', { player, points }),
    dealer: player => t('cribbage.dealer', { player }),
    turn: player => t('cribbage.turn', { player }),
    winner: player => t('cribbage.winner', { player }),
    starter: t('cribbage.starter'), hand: t('cribbage.hand'), crib: t('cribbage.crib'),
    discardHelp: t('cribbage.discardHelp'), discard: t('cribbage.discard'),
    nextDeal: t('cribbage.nextDeal'), newGame: t('cribbage.newGame'),
    botCards: count => t('cribbage.botCards', { count }),
    peggingCount: count => t('cribbage.peggingCount', { count }),
    cardName: card => t('card.of', { rank: rankLabel(card.rank), suit: t(`suit.${card.suit}`) }),
    lastPlay: (player, card, points) => t('cribbage.lastPlay', { player, card, points }),
    skipped: player => t('cribbage.skipped', { player }),
    endGo: t('cribbage.endGo'), endLast: t('cribbage.endLast'), endThirtyOne: t('cribbage.endThirtyOne'),
    countEvent: (player, crib, points) => t(crib ? 'cribbage.cribScore' : 'cribbage.handScore', { player, points }),
    scoreDetails: ({ score }) => t('cribbage.scoreDetails', score),
    heels: player => t('cribbage.heels', { player }),
  };
  return <Cribbage labels={labels} />;
}
