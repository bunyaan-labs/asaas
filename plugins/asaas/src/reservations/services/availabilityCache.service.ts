interface CacheEntry<T> {
  value: T
  expiresAt: number
}

class AvailabilityCache {
  private store = new Map<string, CacheEntry<unknown>>()
  private defaultTtlMs = 5 * 60 * 1_000 // 5 minutes

  get<T>(key: string): T | undefined {
    const entry = this.store.get(key) as CacheEntry<T> | undefined
    if (!entry) return undefined

    if (Date.now() >= entry.expiresAt) {
      this.store.delete(key)
      return undefined
    }

    return entry.value
  }

  set<T>(key: string, value: T, ttlMs?: number): void {
    this.store.set(key, {
      value,
      expiresAt: Date.now() + (ttlMs ?? this.defaultTtlMs),
    })
  }

  invalidate(key: string): void {
    this.store.delete(key)
  }

  invalidateByPrefix(prefix: string): void {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key)
      }
    }
  }
}

export const availabilityCache = new AvailabilityCache()
