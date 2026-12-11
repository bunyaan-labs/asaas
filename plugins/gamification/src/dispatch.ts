'use client'

export interface DispatchEventDetail {
  slug: string
  metadata?: Record<string, any>
}

/**
 * Dispatches one or more gamification activity slugs sequentially.
 * Accepts an array of event slugs configured by admin (e.g. share_content, button_click).
 *
 * This function only emits events — listeners registered elsewhere handle verification,
 * gamification collection updates, and reward UX.
 *
 * Note: If gamification is disabled in Settings, the server-side GamificationEngine
 * will reject all registrations. No DB writes occur.
 *
 * @example
 * dispatch(['share_content'], { url, contentType })
 * dispatch(['share_content', 'daily_login', 'user_engagement'])
 */
export function dispatch(slugs: string[], metadata?: Record<string, any>) {
  if (typeof window === 'undefined') return

  for (const slug of slugs) {
    window.dispatchEvent(
      new CustomEvent<DispatchEventDetail>('gamification-dispatch', {
        detail: { slug, metadata },
      }),
    )
  }
}
