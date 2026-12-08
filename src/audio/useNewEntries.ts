import { useEffect, useRef } from 'react';

/**
 * Calls `onNew` once for every entry appended to `entries` since the previous render.
 * Entries already present on first render are ignored (no sound burst when a screen opens).
 * Works with capped logs: it locates the last seen entry by key rather than by length.
 */
export function useNewEntries<T>(entries: T[] | undefined, keyOf: (e: T) => string, onNew: (e: T) => void): void {
  const lastKey = useRef<string | null | undefined>(undefined);
  const onNewRef = useRef(onNew);
  const keyRef = useRef(keyOf);

  useEffect(() => {
    onNewRef.current = onNew;
    keyRef.current = keyOf;
  });

  useEffect(() => {
    const list = entries ?? [];
    const key = keyRef.current;
    if (lastKey.current === undefined) {
      lastKey.current = list.length ? key(list[list.length - 1]) : null;
      return;
    }
    let start = 0;
    if (lastKey.current !== null) {
      const idx = list.findIndex(e => key(e) === lastKey.current);
      start = idx >= 0 ? idx + 1 : Math.max(0, list.length - 1);
    }
    // Cap so a big jump (e.g. network resync) can't fire a wall of sounds
    list.slice(start).slice(-4).forEach(e => onNewRef.current(e));
    if (list.length) lastKey.current = key(list[list.length - 1]);
  }, [entries]);
}
