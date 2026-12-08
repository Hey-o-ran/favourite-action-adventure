/** Key bindings for Snake. Pure, apart from the two small storage helpers at the bottom. */

export const ACTIONS = ['up', 'down', 'left', 'right', 'pause', 'restart'] as const;
export type Action = (typeof ACTIONS)[number];

/** Every action has one or more keys. Letters are stored in lower case; the space bar is stored as " ". */
export type Bindings = Record<Action, string[]>;

export const DEFAULT_BINDINGS: Bindings = {
  up: ['ArrowUp', 'w'],
  down: ['ArrowDown', 's'],
  left: ['ArrowLeft', 'a'],
  right: ['ArrowRight', 'd'],
  pause: [' '],
  restart: ['Enter'],
};

const STORAGE_KEY = 'snake.keys';

/** Keys that cannot be bound: modifiers (they do nothing alone) and Tab (it moves focus). */
const RESERVED = new Set(['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock', 'Tab', 'Dead', 'Unidentified']);

/** The text kept for a key press, or null if that key cannot be used. */
export function normalizeKey(key: string): string | null {
  if (!key || RESERVED.has(key)) return null;
  return key.length === 1 ? key.toLowerCase() : key;
}

/** The action a key press triggers, if any. */
export function actionForKey(bindings: Bindings, key: string): Action | null {
  const k = normalizeKey(key);
  if (k === null) return null;
  return ACTIONS.find((a) => bindings[a].includes(k)) ?? null;
}

/**
 * Gives an action a new key. If another action already uses that key it loses it, and if that leaves it with
 * no key at all it takes over the keys this action had before (a swap), so no action is ever left unbound.
 */
export function rebind(bindings: Bindings, action: Action, key: string): Bindings {
  const k = normalizeKey(key);
  if (k === null) return bindings;
  const previous = bindings[action];
  const next = {} as Bindings;
  for (const a of ACTIONS) {
    if (a === action) {
      next[a] = [k];
      continue;
    }
    const kept = bindings[a].filter((x) => x !== k);
    next[a] = kept.length > 0 ? kept : previous.filter((x) => x !== k);
  }
  return next;
}

/** A key as the player should read it. */
export function keyLabel(key: string): string {
  if (key === ' ') return 'Space';
  const arrows: Record<string, string> = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
  if (key in arrows) return arrows[key];
  return key.length === 1 ? key.toUpperCase() : key;
}

/** Cleans up bindings read from storage. An action with nothing usable gets its default keys back. */
export function sanitizeBindings(raw: unknown): Bindings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out = {} as Bindings;
  const used = new Set<string>();
  for (const a of ACTIONS) {
    const list = Array.isArray(r[a]) ? (r[a] as unknown[]) : [];
    const keys = list
      .filter((x): x is string => typeof x === 'string')
      .map(normalizeKey)
      .filter((x): x is string => x !== null && !used.has(x));
    out[a] = keys.length > 0 ? [...new Set(keys)] : [];
    out[a].forEach((x) => used.add(x));
  }
  // Fill any empty action from its defaults, skipping keys another action already took.
  for (const a of ACTIONS) {
    if (out[a].length > 0) continue;
    const fallback = DEFAULT_BINDINGS[a].filter((x) => !used.has(x));
    out[a] = fallback.length > 0 ? fallback : [...DEFAULT_BINDINGS[a]];
    out[a].forEach((x) => used.add(x));
  }
  return out;
}

export function loadBindings(): Bindings {
  try {
    const text = window.localStorage.getItem(STORAGE_KEY);
    return text ? sanitizeBindings(JSON.parse(text)) : DEFAULT_BINDINGS;
  } catch {
    return DEFAULT_BINDINGS;
  }
}

export function saveBindings(bindings: Bindings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bindings));
  } catch {
    // Storage can be full or blocked. The keys then last until the page is closed.
  }
}
