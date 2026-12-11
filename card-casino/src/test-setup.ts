// Node 25 and later ship their own `localStorage` global. Without a storage file it is undefined, and it hides the
// one jsdom provides, so tests that use `window.localStorage` fail. When that happens in a jsdom test, give the
// storage methods a working in-memory version on `Storage.prototype`. The tests spy on those methods to simulate
// blocked storage, so they must stay on the prototype. Tests that run without jsdom have no `window`, so nothing
// changes for them.
if (typeof window !== 'undefined' && typeof Storage !== 'undefined' && window.localStorage === undefined) {
  const data = new WeakMap<object, Map<string, string>>();
  const itemsOf = (storage: object): Map<string, string> => {
    let items = data.get(storage);
    if (!items) {
      items = new Map();
      data.set(storage, items);
    }
    return items;
  };
  const proto = Storage.prototype;
  Object.defineProperties(proto, {
    length: { configurable: true, get() { return itemsOf(this).size; } },
    key: { configurable: true, writable: true, value(index: number) { return [...itemsOf(this).keys()][index] ?? null; } },
    getItem: { configurable: true, writable: true, value(key: string) { return itemsOf(this).get(String(key)) ?? null; } },
    setItem: { configurable: true, writable: true, value(key: string, value: string) { itemsOf(this).set(String(key), String(value)); } },
    removeItem: { configurable: true, writable: true, value(key: string) { itemsOf(this).delete(String(key)); } },
    clear: { configurable: true, writable: true, value() { itemsOf(this).clear(); } },
  });
  Object.defineProperty(globalThis, 'localStorage', { value: Object.create(proto), configurable: true, writable: true });
}
