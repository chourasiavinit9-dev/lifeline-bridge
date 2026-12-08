// Small in-memory LRU cache with a time-to-live; per server instance, so a cold start begins empty.
import 'server-only'

interface CacheEntry<TValue> {
  value: TValue
  expiresAt: number
}

interface LruCacheOptions {
  maxEntries: number
  ttlMs: number
}

/** Map-backed LRU: reads move an entry to the newest position; inserts evict the oldest when full. */
export class LruCache<TValue> {
  private readonly entries = new Map<string, CacheEntry<TValue>>()

  constructor(private readonly options: LruCacheOptions) {}

  get(key: string, now = Date.now()): TValue | undefined {
    const entry = this.entries.get(key)
    if (!entry) return undefined
    this.entries.delete(key)
    if (entry.expiresAt <= now) return undefined
    this.entries.set(key, entry)
    return entry.value
  }

  set(key: string, value: TValue, now = Date.now()): void {
    this.entries.delete(key)
    this.entries.set(key, { value, expiresAt: now + this.options.ttlMs })
    const oldestKey = this.entries.keys().next().value
    if (this.entries.size > this.options.maxEntries && oldestKey !== undefined) {
      this.entries.delete(oldestKey)
    }
  }
}
