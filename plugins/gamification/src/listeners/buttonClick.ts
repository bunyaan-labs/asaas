import { useMemo } from 'react'
import { registerGamificationActivityAction } from '../actions/registerActivity.action'
import { useActivityListener } from '../UseActivityListener'

/**
 * Listens for a button-triggered activity slug and updates gamification collections.
 * Mount where the button lives (or on the page that owns the activity).
 */
export function useButtonClickListener(activityKey?: string) {
  const handlers = useMemo(() => {
    if (!activityKey) return {}
    return {
      [activityKey]: async () => {
        await registerGamificationActivityAction({ activity: activityKey })
      },
    }
  }, [activityKey])

  useActivityListener(handlers)
}
