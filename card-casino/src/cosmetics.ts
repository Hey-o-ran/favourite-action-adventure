import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, chooseCosmetic, getCosmetics, type Cosmetic, type CosmeticKind, type Cosmetics } from './api';

/** The items this app can draw, free ones first. An item the server adds later is ignored until it has a style here. */
export const ITEMS = {
  cardFace: ['classic', 'ivory', 'midnight', 'gilded'],
  cardBack: ['blue', 'red', 'green', 'arcazo', 'gold-filigree'],
  tableTheme: ['green-felt', 'blue-felt', 'red-velvet', 'arcazo-night', 'marble'],
} as const satisfies Record<CosmeticKind, readonly string[]>;
export const KINDS: readonly CosmeticKind[] = ['cardFace', 'cardBack', 'tableTheme'];
/** Usable without the server saying so. Everything else needs the account's level. */
export const FREE: Record<CosmeticKind, readonly string[]> = {
  cardFace: ['classic', 'ivory'], cardBack: ['blue', 'red', 'green'], tableTheme: ['green-felt'],
};

export type ShopItemKey = `shop.item.${(typeof ITEMS)[CosmeticKind][number]}`;
export type Choices = Record<CosmeticKind, string>;
const KEY = 'card-casino.card-appearance';
const SAVED_AS: Record<CosmeticKind, string> = { cardFace: 'face', cardBack: 'back', tableTheme: 'table' };

const known = (kind: CosmeticKind, id: unknown): id is string => (ITEMS[kind] as readonly unknown[]).includes(id);

/** The copy kept on this device, so the look is right before the server answers (or when it can't). */
function load(): Choices {
  let saved: Record<string, unknown> = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') ?? {}; } catch { /* Fall back to the defaults. */ }
  return Object.fromEntries(KINDS.map((kind) => {
    const id = saved[SAVED_AS[kind]];
    return [kind, known(kind, id) ? id : ITEMS[kind][0]];
  })) as Choices;
}

export interface CosmeticsState {
  choices: Choices;
  /** The account's items and level, or null until loaded. */
  catalogue: Cosmetics | null;
  loadFailed: boolean;
  /** The last choice was applied here but did not reach the account. */
  saveFailed: boolean;
  choose: (kind: CosmeticKind, id: string) => void;
  reload: () => void;
}

/** Card styles and table theme: applied to the page, kept on this device, and saved to the account when signed in. */
export function useCosmetics(token?: string, onUnauthorized?: () => void): CosmeticsState {
  const [choices, setChoices] = useState(load);
  const [catalogue, setCatalogue] = useState<Cosmetics | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  /** Counts choices per kind, so a slow reply never overwrites a newer choice. */
  const edits = useRef<Record<CosmeticKind, number>>({ cardFace: 0, cardBack: 0, tableTheme: 0 });
  /** The saves of each kind, one after another, so the last choice is the one the account keeps. */
  const saves = useRef<Record<CosmeticKind, Promise<void>>>({ cardFace: Promise.resolve(), cardBack: Promise.resolve(), tableTheme: Promise.resolve() });
  /** Kinds whose latest choice is only on this device. */
  const unsaved = useRef(new Set<CosmeticKind>());
  const unauthorized = useRef(onUnauthorized);
  unauthorized.current = onUnauthorized;

  const reload = useCallback(() => {
    if (!token) return;
    const before = { ...edits.current };
    setLoadFailed(false);
    // Ask only after pending saves, or the reply could still hold the old choice.
    Promise.all(Object.values(saves.current)).then(() => getCosmetics(token)).then((reply) => {
      if (!Array.isArray(reply?.items)) { setLoadFailed(true); return; }
      setCatalogue(reply);
      setChoices((old) => {
        const next = { ...old };
        for (const kind of KINDS) {
          if (edits.current[kind] !== before[kind] || unsaved.current.has(kind)) continue;
          const stored = reply.current?.[kind];
          const usable = (id: string) => reply.items.some((item: Cosmetic) => item.kind === kind && item.id === id && item.unlocked);
          if (known(kind, stored)) next[kind] = stored;
          // Another account on this device may have left an item this one has not unlocked.
          else if (!FREE[kind].includes(next[kind]) && !usable(next[kind])) next[kind] = ITEMS[kind][0];
        }
        return next;
      });
    }).catch((error) => {
      if (error instanceof ApiError && error.status === 401) unauthorized.current?.();
      else setLoadFailed(true);
    });
  }, [token]);

  useEffect(reload, [reload]);

  useEffect(() => {
    const data = document.documentElement.dataset;
    for (const kind of KINDS) data[kind] = choices[kind];
    try {
      localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(KINDS.map((kind) => [SAVED_AS[kind], choices[kind]]))));
    } catch { /* Choice remains active for this session. */ }
    return () => { for (const kind of KINDS) delete data[kind]; };
  }, [choices]);

  const choose = useCallback((kind: CosmeticKind, id: string) => {
    const edit = ++edits.current[kind];
    let previous = id;
    setChoices((old) => { previous = old[kind]; return { ...old, [kind]: id }; });
    setSaveFailed(false);
    if (!token) return;
    unsaved.current.add(kind);
    saves.current[kind] = saves.current[kind].then(async () => {
      // A newer choice is waiting behind this one, so there is no need to write this one.
      if (edits.current[kind] !== edit) return;
      try {
        await chooseCosmetic(token, kind, id);
        if (edits.current[kind] === edit) unsaved.current.delete(kind);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) { unauthorized.current?.(); return; }
        if (error instanceof ApiError && error.code === 'COSMETIC_LOCKED') {
          if (edits.current[kind] === edit) {
            unsaved.current.delete(kind);
            setChoices((old) => ({ ...old, [kind]: previous }));
          }
          reload();
          return;
        }
        setSaveFailed(true);
      }
    });
  }, [token, reload]);

  return { choices, catalogue, loadFailed, saveFailed, choose, reload };
}

/** Free items plus the ones the account has unlocked. */
export const usableItems = (kind: CosmeticKind, catalogue: Cosmetics | null): string[] =>
  ITEMS[kind].filter((id) => FREE[kind].includes(id) || catalogue?.items.some((item) => item.kind === kind && item.id === id && item.unlocked));
