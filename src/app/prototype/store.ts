import { useSyncExternalStore } from 'react';

/**
 * Plumbing shared by the prototype's little stores (accounts, tenant requests, the shortcuts panel's switches …):
 * reading and writing browser storage without failing when it's unavailable, and telling screens to re-render.
 */
type Area = 'session' | 'local';
const storage = (area: Area) => (area === 'local' ? localStorage : sessionStorage);

/** A stored string, or null when it's missing or storage is unavailable */
export function loadText(area: Area, key: string): string | null {
  try {
    return storage(area).getItem(key);
  } catch {
    return null;
  }
}

/** Store a string (null removes it); storage errors are ignored */
export function saveText(area: Area, key: string, value: string | null) {
  try {
    if (value === null) storage(area).removeItem(key);
    else storage(area).setItem(key, value);
  } catch {
    /* storage unavailable */
  }
}

/** A stored JSON value, or the fallback when it's missing, unreadable or storage is unavailable */
export function loadJson<T>(area: Area, key: string, fallback: T): T {
  try {
    const v = storage(area).getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Store a value as JSON (null removes it); storage errors are ignored */
export function saveJson(area: Area, key: string, value: unknown) {
  saveText(area, key, value === null ? null : JSON.stringify(value));
}

/** Who to tell when a store changes. `emit` after a change; `subscribe` is for useSyncExternalStore. */
export function createSignal() {
  const listeners = new Set<() => void>();
  let version = 0;
  const subscribe = (fn: () => void) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  };
  return {
    subscribe,
    emit: () => {
      version++;
      listeners.forEach((fn) => fn());
    },
    /** Re-renders the calling component whenever the store changes */
    useChanges: () => useSyncExternalStore(subscribe, () => version),
  };
}
