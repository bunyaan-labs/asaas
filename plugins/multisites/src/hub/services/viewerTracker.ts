const activeViewers = new Map<string, number>()

export function markHubViewerActive(viewerKey: string, ttlMs = 45_000): number {
  const now = Date.now()
  pruneExpiredViewers(now)
  activeViewers.set(viewerKey, now + ttlMs)
  return activeViewers.size
}

export function hasActiveHubViewers(now = Date.now()): boolean {
  pruneExpiredViewers(now)
  return activeViewers.size > 0
}

export function getActiveHubViewerCount(now = Date.now()): number {
  pruneExpiredViewers(now)
  return activeViewers.size
}

export function resetHubViewers(): void {
  activeViewers.clear()
}

function pruneExpiredViewers(now: number): void {
  for (const [k, exp] of activeViewers) {
    if (exp <= now) {
      activeViewers.delete(k)
    }
  }
}
