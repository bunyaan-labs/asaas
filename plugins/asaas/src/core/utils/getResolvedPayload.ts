import { getPayload, type Payload } from 'payload'

/**
 * Returns a Payload instance by lazily resolving the consumer app's @payload-config.
 *
 * Using dynamic import prevents eager circular dependency evaluation during
 * module loading in Next.js / Vite / Vitest test harnesses.
 */
export async function getResolvedPayload(): Promise<Payload> {
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}
