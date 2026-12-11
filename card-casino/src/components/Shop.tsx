import { useEffect } from 'react';
import { FREE, ITEMS, KINDS, usableItems, type CosmeticsState, type ShopItemKey } from '../cosmetics';
import { useI18n } from '../i18n';

/** The shop: every card style and table theme, what is unlocked and which is in use. There are no prices. */
export function Shop({ cosmetics }: { cosmetics: CosmeticsState }) {
  const { t } = useI18n();
  const { choices, catalogue, loadFailed, saveFailed, choose, reload } = cosmetics;
  // The level may have gone up since the app opened.
  useEffect(reload, [reload]);

  return <section className="shop">
    <h2>{t('shop.title')}</h2>
    <p>{catalogue ? t('shop.level', { level: catalogue.level }) : !loadFailed && t('shop.loading')}</p>
    {loadFailed && <p role="alert">{t('shop.loadFailed')} <button onClick={reload}>{t('shop.retry')}</button></p>}
    {saveFailed && <p role="alert">{t('shop.saveFailed')}</p>}
    {KINDS.map((kind) => {
      const usable = usableItems(kind, catalogue);
      return <div key={kind}>
        <h3>{t(`shop.${kind}`)}</h3>
        <ul>
          {ITEMS[kind].map((id) => {
            const level = catalogue?.items.find((item) => item.kind === kind && item.id === id)?.level;
            const name = t(`shop.item.${id}` as ShopItemKey);
            const inUse = choices[kind] === id;
            return <li key={id}>
              <span className={`swatch ${kind}-${id}`} aria-hidden="true">{kind === 'cardFace' && 'A♠'}</span>
              <span className="shop-name">{name}</span>
              {inUse ? <strong>{t('shop.inUse')}</strong>
                : usable.includes(id) ? <button onClick={() => choose(kind, id)} aria-label={t('shop.useItem', { name })}>{t('shop.use')}</button>
                : <span className="muted">{level ? t('shop.locked', { level }) : !FREE[kind].includes(id) && t('shop.lockedUnknown')}</span>}
            </li>;
          })}
        </ul>
      </div>;
    })}
  </section>;
}
