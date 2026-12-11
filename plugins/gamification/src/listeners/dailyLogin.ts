'use client'

import { useEffect } from 'react'
import { handleDailyLoginActivityAction } from '../actions/dailyLogin.action'

/**
 * Automatically registers a daily_login activity for authenticated users.
 * Mounted in UserAccount (the post-login redirect target). Fires once on
 * mount; silently skips if already credited today.
 */
export function useDailyLoginListener() {
  useEffect(() => {
    // Server-side daily dedup (UTC day key) prevents double-counting even
    // in React strict mode where effects fire twice in development.
    handleDailyLoginActivityAction()
  }, [])
}
