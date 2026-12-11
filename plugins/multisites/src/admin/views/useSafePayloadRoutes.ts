'use client'

import { useConfig } from '@payloadcms/ui'

export function useSafePayloadRoutes(
  adminRouteOverride?: string,
  apiRouteOverride?: string,
): { adminRoute: string; apiRoute: string } {
  let detectedAdmin: string | undefined
  let detectedApi: string | undefined

  try {
    const cfg = useConfig?.()
    detectedAdmin = cfg?.config?.routes?.admin
    detectedApi = cfg?.config?.routes?.api
  } catch {
    detectedAdmin = undefined
    detectedApi = undefined
  }

  const rawAdmin = adminRouteOverride ?? detectedAdmin ?? '/admin'
  const rawApi = apiRouteOverride ?? detectedApi ?? '/api'
  const adminRoute = rawAdmin === '/' ? '' : rawAdmin.replace(/\/+$/, '')
  const apiRoute = rawApi === '/' ? '' : rawApi.replace(/\/+$/, '')

  return { adminRoute, apiRoute }
}
