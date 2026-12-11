'use server'

import { registerGamificationActivityAction } from './registerActivity.action'
import type { RegisterActivityResult } from './types'

/**
 * Share-feature server action: verifies the share occurred server-side, then registers the activity.
 * Called by the share_content listener (see gamification/listeners/shareContent.ts).
 */
export async function handleShareContentActivityAction({
  url,
  contentType,
  sharesCollectionSlug,
}: {
  url?: string
  contentType?: string
  sharesCollectionSlug?: string
}): Promise<RegisterActivityResult> {
  if (!url || typeof url !== 'string') {
    return { success: false, error: 'URL is required for share_content activity' }
  }

  try {
    const { headers: getHeaders } = await import('next/headers')
    const { getPayload } = await import('payload')
    // @ts-ignore
    const config = await import('@payload-config').then((m) => m.default || m)
    const payload = await getPayload({ config })
    const { user } = await payload.auth({ headers: await getHeaders() })

    if (!user?.id) {
      return { success: false, error: 'User is not authenticated' }
    }

    const settings = await payload.findGlobal({ slug: 'settings' })
    if ((settings as Record<string, any>)?.enableGamification === false) {
      return { success: false, error: 'Gamification is disabled.' }
    }

    const targetSharesCollectionSlug =
      sharesCollectionSlug ||
      (payload.config?.custom?.gamificationPlugin as any)?.options?.sharesCollectionSlug ||
      (payload.config?.custom?.gamificationPluginOptions as any)?.sharesCollectionSlug ||
      'social-shares'

    const shareDocs = await payload.find({
      collection: targetSharesCollectionSlug as any,
      where: {
        user: { equals: user.id },
        url: { equals: url },
      },
      limit: 1,
      overrideAccess: true,
    })

    if (shareDocs.docs.length === 0) {
      return {
        success: false,
        error: 'Share verification failed: no share record found for this URL',
      }
    }

    // Prevent counting the same URL more than once per user.
    // metadata is a JSON field, so we filter in-memory after fetching all
    // share_content logs for this user (bounded by a generous limit).
    const existingLogs = await payload.find({
      collection: 'user-activity-logs',
      where: {
        and: [{ user: { equals: user.id } }, { activityKey: { equals: 'share_content' } }],
      },
      limit: 500,
      overrideAccess: true,
    })

    const alreadyCounted = existingLogs.docs.some((log) => {
      const meta = log.metadata as Record<string, any> | null | undefined
      return meta?.url === url
    })

    if (alreadyCounted) {
      return {
        success: false,
        error: 'You have already earned progress for sharing this content.',
      }
    }

    return registerGamificationActivityAction({
      activity: 'share_content',
      metadata: { url, contentType },
      value: 1,
    })
  } catch (error) {
    console.error('[Gamification] Share content handler error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error during share verification',
    }
  }
}
