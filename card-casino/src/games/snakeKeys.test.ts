import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BINDINGS,
  actionForKey,
  keyLabel,
  normalizeKey,
  rebind,
  sanitizeBindings,
  type Bindings,
} from './snakeKeys';

describe('actionForKey', () => {
  it('finds the default keys, ignoring letter case', () => {
    expect(actionForKey(DEFAULT_BINDINGS, 'ArrowUp')).toBe('up');
    expect(actionForKey(DEFAULT_BINDINGS, 'W')).toBe('up');
    expect(actionForKey(DEFAULT_BINDINGS, ' ')).toBe('pause');
    expect(actionForKey(DEFAULT_BINDINGS, 'Enter')).toBe('restart');
    expect(actionForKey(DEFAULT_BINDINGS, 'q')).toBeNull();
  });

  it('ignores keys that cannot be bound', () => {
    expect(actionForKey(DEFAULT_BINDINGS, 'Shift')).toBeNull();
    expect(normalizeKey('Tab')).toBeNull();
  });
});

describe('rebind', () => {
  it('replaces an action\'s keys with the new one', () => {
    const next = rebind(DEFAULT_BINDINGS, 'pause', 'p');
    expect(next.pause).toEqual(['p']);
    expect(actionForKey(next, ' ')).toBeNull();
  });

  it('swaps with another action that would be left with no key', () => {
    const next = rebind(DEFAULT_BINDINGS, 'restart', ' ');
    expect(next.restart).toEqual([' ']);
    expect(next.pause).toEqual(['Enter']);
  });

  it('takes a key from an action that still has another one', () => {
    const next = rebind(DEFAULT_BINDINGS, 'down', 'w');
    expect(next.down).toEqual(['w']);
    expect(next.up).toEqual(['ArrowUp']);
  });

  it('never leaves an action unbound, and never binds a key twice', () => {
    let b: Bindings = DEFAULT_BINDINGS;
    const presses = ['ArrowUp', ' ', 'Enter', 'w', 'ArrowLeft', 'a', 'x', ' ', 'x'];
    const actions = ['down', 'restart', 'pause', 'right', 'up', 'left', 'down', 'up', 'pause'] as const;
    presses.forEach((key, i) => {
      b = rebind(b, actions[i], key);
      const all = Object.values(b).flat();
      expect(new Set(all).size).toBe(all.length);
      for (const keys of Object.values(b)) expect(keys.length).toBeGreaterThan(0);
    });
  });

  it('does nothing for a key that cannot be bound', () => {
    expect(rebind(DEFAULT_BINDINGS, 'up', 'Shift')).toBe(DEFAULT_BINDINGS);
  });
});

describe('sanitizeBindings', () => {
  it('returns the defaults for nothing or nonsense', () => {
    expect(sanitizeBindings(null)).toEqual(DEFAULT_BINDINGS);
    expect(sanitizeBindings('x')).toEqual(DEFAULT_BINDINGS);
  });

  it('keeps good bindings and refills an action whose keys are unusable', () => {
    const out = sanitizeBindings({ up: ['i'], down: [5, 'Tab'], pause: ['P'] });
    expect(out.up).toEqual(['i']);
    expect(out.down).toEqual(DEFAULT_BINDINGS.down);
    expect(out.pause).toEqual(['p']);
  });

  it('drops a key stored under two actions', () => {
    const out = sanitizeBindings({ up: ['i'], down: ['i'] });
    expect(out.up).toEqual(['i']);
    expect(out.down).toEqual(DEFAULT_BINDINGS.down);
  });
});

describe('keyLabel', () => {
  it('shows keys the way a player reads them', () => {
    expect(keyLabel(' ')).toBe('Space');
    expect(keyLabel('ArrowLeft')).toBe('←');
    expect(keyLabel('w')).toBe('W');
    expect(keyLabel('Enter')).toBe('Enter');
  });
});
