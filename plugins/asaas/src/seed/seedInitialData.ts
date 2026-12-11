import type { Payload } from 'payload'
import { seedPages, type SeedPagesOptions, type SeedResult } from './seedPages'

export { seedPages, type SeedPagesOptions, type SeedResult }

export type SeedInitialDataOptions = SeedPagesOptions

/**
 * Seed Essential Pages & Globals.
 * Alias for seedPages() for backwards compatibility.
 */
export async function seedInitialData(
  payload: Payload,
  options: SeedInitialDataOptions = {},
): Promise<SeedResult> {
  return seedPages(payload, options)
}

export default seedInitialData
