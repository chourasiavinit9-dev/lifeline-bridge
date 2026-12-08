// A small external store for one browser preference: kept in localStorage, shared across tabs, safe when blocked.

function readStorage(storageKey: string): string | null {
  try {
    return window.localStorage.getItem(storageKey)
  } catch {
    return null
  }
}

function writeStorage(storageKey: string, value: string): void {
  try {
    window.localStorage.setItem(storageKey, value)
  } catch {
    // Blocked storage: the in-memory value still applies for this visit.
  }
}

/** `parse` turns whatever is stored (or null) into a valid value, so bad storage can never break the page. */
export function createStoredPreference<TValue extends string>(
  storageKey: string,
  parse: (stored: string | null) => TValue,
) {
  const listeners = new Set<() => void>()
  let memoryValue: TValue | null = null
  /** Memory wins, so the control keeps working even when storage is blocked. */
  const getSnapshot = (): TValue => memoryValue ?? parse(readStorage(storageKey))
  function set(value: TValue): void {
    memoryValue = value
    writeStorage(storageKey, value)
    listeners.forEach((listener) => listener())
  }
  function subscribe(listener: () => void): () => void {
    listeners.add(listener)
    window.addEventListener('storage', listener)
    return () => {
      listeners.delete(listener)
      window.removeEventListener('storage', listener)
    }
  }
  return { getSnapshot, set, subscribe }
}
