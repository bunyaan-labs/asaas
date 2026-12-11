'use client'

import { useEffect } from 'react'
import * as PayloadUI from '@payloadcms/ui'

export interface MultisitesBreadcrumbStep {
  label: string
  url?: string
}

/**
 * Populates Payload's top header `<StepNav />` breadcrumb on Multisites custom admin views
 * so both the home icon (`/admin`) and intermediate hub links are rendered as clickable links.
 * Safe when rendered outside a `StepNavProvider` (e.g., isolated SSR unit tests).
 */
export function useMultisitesBreadcrumb(steps: MultisitesBreadcrumbStep[]): void {
  let setStepNav: ((nav: MultisitesBreadcrumbStep[]) => void) | undefined

  try {
    const useStepNavHook = (PayloadUI as Record<string, any>)?.useStepNav
    if (typeof useStepNavHook === 'function') {
      const ctx = useStepNavHook()
      setStepNav = ctx?.setStepNav
    }
  } catch {
    setStepNav = undefined
  }

  const serializedKey = JSON.stringify(steps)

  useEffect(() => {
    if (typeof setStepNav === 'function') {
      setStepNav(steps)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setStepNav, serializedKey])
}
