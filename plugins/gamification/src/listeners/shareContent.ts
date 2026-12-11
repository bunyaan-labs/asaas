import { useMemo } from 'react'
import { handleShareContentActivityAction } from '../actions/shareContent.action'
import { useActivityListener } from '../UseActivityListener'

/** Activity slug configured in admin for sharing content. */
export const SHARE_CONTENT_SLUG = 'share_content'

/**
 * Listens for share_content dispatch events and updates gamification collections.
 * Mount on the page where sharing happens (e.g. post page), not inside dispatch callers.
 *
 * To extend for campaigns, create a similar listener (e.g. useShareCampaignListener)
 * and mount it on the campaign page.
 */
export function useShareContentListener() {
  const handlers = useMemo(
    () => ({
      [SHARE_CONTENT_SLUG]: async (metadata?: Record<string, any>) => {
        await handleShareContentActivityAction({
          url: metadata?.url,
          contentType: metadata?.contentType,
          sharesCollectionSlug: metadata?.sharesCollectionSlug,
        })
      },
    }),
    [],
  )

  useActivityListener(handlers)
}
