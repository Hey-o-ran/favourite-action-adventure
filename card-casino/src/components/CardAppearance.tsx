import { usableItems, type CosmeticsState, type ShopItemKey } from '../cosmetics';
import { useI18n } from '../i18n';
import { CardView } from './CardView';

export function CardAppearance({ visible, cosmetics }: { visible: boolean; cosmetics: CosmeticsState }) {
  const { t } = useI18n();
  const { choices, catalogue, saveFailed, choose } = cosmetics;
  return <section hidden={!visible} className="card-appearance">
    <h2>{t('appearance.title')}</h2>
    <p>{t('appearance.device')}</p>
    <div className="card-appearance-controls">
      {([['cardFace', 'appearance.face'], ['cardBack', 'appearance.back']] as const).map(([kind, label]) => (
        <label key={kind}>{t(label)} <select value={choices[kind]} onChange={e => choose(kind, e.target.value)}>
          {usableItems(kind, catalogue).map(id => <option key={id} value={id}>{t(`shop.item.${id}` as ShopItemKey)}</option>)}
        </select></label>
      ))}
    </div>
    {saveFailed && <p role="alert">{t('shop.saveFailed')}</p>}
    <div className="cards card-appearance-preview" aria-label={t('appearance.preview')}><CardView card={{ rank: 1, suit: 'hearts' }} /><CardView faceDown /></div>
  </section>;
}
