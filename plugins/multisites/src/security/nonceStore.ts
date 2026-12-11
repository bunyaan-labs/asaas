export interface NonceStore {
  /**
   * Attempts to record a nonce for a given scope.
   * Returns `true` if the nonce was unused and has now been consumed.
   * Returns `false` if the nonce was already seen within its TTL window (replay).
   */
  consume(scope: string, nonce: string, ttlSeconds: number): Promise<boolean>
}

export class MemoryNonceStore implements NonceStore {
  private readonly entries = new Map<string, number>()
  private readonly maxEntries: number

  constructor(maxEntries = 50_000) {
    this.maxEntries = maxEntries
  }

  private prune(nowMs: number): void {
    for (const [key, expiresAt] of this.entries) {
      if (expiresAt <= nowMs) {
        this.entries.delete(key)
      }
    }
    if (this.entries.size >= this.maxEntries) {
      const overflow = this.entries.size - Math.floor(this.maxEntries * 0.8)
      let removed = 0
      for (const key of this.entries.keys()) {
        this.entries.delete(key)
        removed += 1
        if (removed >= overflow) break
      }
    }
  }

  async consume(scope: string, nonce: string, ttlSeconds: number): Promise<boolean> {
    const nowMs = Date.now()
    if (this.entries.size > 1000) {
      this.prune(nowMs)
    }

    const compositeKey = `${scope}:${nonce}`
    const existingExpiry = this.entries.get(compositeKey)
    if (existingExpiry !== undefined && existingExpiry > nowMs) {
      return false
    }

    const safeTtlMs = Math.max(10, ttlSeconds) * 1000
    this.entries.set(compositeKey, nowMs + safeTtlMs)
    return true
  }

  clear(): void {
    this.entries.clear()
  }

  size(): number {
    return this.entries.size
  }
}

export interface RedisLikeClient {
  set(key: string, value: string, mode: 'EX', duration: number, flag: 'NX'): Promise<string | null>
}

export function createRedisNonceStore(
  redis: RedisLikeClient,
  keyPrefix = 'multisites:nonce:',
): NonceStore {
  return {
    async consume(scope: string, nonce: string, ttlSeconds: number): Promise<boolean> {
      const key = `${keyPrefix}${scope}:${nonce}`
      const res = await redis.set(key, '1', 'EX', Math.max(10, Math.ceil(ttlSeconds)), 'NX')
      return res === 'OK'
    },
  }
}

let defaultNonceStore: NonceStore = new MemoryNonceStore()

export function getDefaultNonceStore(): NonceStore {
  return defaultNonceStore
}

export function setDefaultNonceStore(store: NonceStore): void {
  defaultNonceStore = store
}

export function resetDefaultNonceStore(): void {
  defaultNonceStore = new MemoryNonceStore()
}
