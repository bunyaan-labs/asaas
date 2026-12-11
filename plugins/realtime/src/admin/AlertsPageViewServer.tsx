import React from 'react'
import { AlertsPageView } from './AlertsPageView'
import { DefaultTemplate } from '@payloadcms/next/templates'

export interface AlertsPageViewServerProps {
  initPageResult: {
    req: any
    permissions?: any
    visibleEntities?: any
    locale?: any
  }
  params?: any
  searchParams?: any
}

/**
 * AlertsPageViewServer — Server Component wrapper that mounts the
 * Payload Admin DefaultTemplate shell (Sidebar + Navbar) and renders
 * the client-side AlertsPageView inside it.
 *
 * Payload CMS 3 passes `initPageResult`, `params`, and `searchParams`
 * to every registered admin view. We supply `req`, `payload`, `i18n`,
 * and `visibleEntities` from `initPageResult` to satisfy DefaultTemplate.
 */
const AlertsPageViewServer: React.FC<any> = (props) => {
  const { initPageResult, params, searchParams } = props

  const req = initPageResult?.req ?? props.req
  const i18n = props.i18n ?? req?.i18n
  const payload = props.payload ?? req?.payload
  const permissions = props.permissions ?? initPageResult?.permissions
  const user = props.user ?? req?.user
  const locale = props.locale ?? initPageResult?.locale ?? req?.locale
  const localeCode: string =
    typeof locale === 'string' ? locale : locale?.code || req?.i18n?.language || 'en'

  // Extract visible entities for the sidebar navigation
  const rawEntities = props.visibleEntities ?? initPageResult?.visibleEntities
  const visibleEntities = {
    collections: rawEntities?.collections ?? [],
    globals: rawEntities?.globals ?? [],
  }

  const templateProps: any = {
    i18n,
    locale,
    params,
    payload,
    permissions,
    req,
    searchParams,
    user,
    viewActions: props.viewActions,
    visibleEntities,
  }

  return (
    <DefaultTemplate {...templateProps}>
      <AlertsPageView locale={localeCode} searchParams={searchParams} />
    </DefaultTemplate>
  )
}

export default AlertsPageViewServer
export { AlertsPageViewServer }

