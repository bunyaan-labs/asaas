import type { MarketingPluginOptions } from './types'

/**
 * Retrieve resolved marketing plugin options from a Payload instance or config.
 */
export function getMarketingPluginOptions(configOrPayload: any): MarketingPluginOptions {
  return (
    configOrPayload?.custom?.marketingOptions ||
    configOrPayload?.custom?.marketingPluginOptions ||
    configOrPayload?.config?.custom?.marketingOptions ||
    configOrPayload?.config?.custom?.marketingPluginOptions ||
    {}
  )
}

/**
 * Helper to query active announcements (enabled + within date window) from Payload CMS.
 */
export async function getActiveAnnouncements(payload: any): Promise<any[]> {
  const now = new Date().toISOString()
  try {
    const { docs = [] } = await payload.find({
      collection: 'announcements',
      where: {
        and: [
          { enabled: { equals: true } },
          { showFrom: { less_than_equal: now } },
          { showUntil: { greater_than_equal: now } },
        ],
      },
    })
    return docs
  } catch {
    return []
  }
}
