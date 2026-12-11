import React from 'react'
import { DefaultTemplate } from '@payloadcms/next/templates'
import { UsageAnalyticsPageView } from './UsageAnalyticsPageView'

export interface UsageAnalyticsViewServerProps {
  initPageResult: {
    req: any
    permissions?: any
    visibleEntities?: any
    locale?: any
  }
  params?: any
  searchParams?: any
  viewActions?: any
}

/**
 * UsageAnalyticsViewServer — Server Component wrapper mounting the Payload Admin
 * DefaultTemplate shell around UsageAnalyticsPageView for `/admin/usage-analytics`.
 */
export const UsageAnalyticsViewServer: React.FC<UsageAnalyticsViewServerProps> = (props) => {
  const { initPageResult, params, searchParams } = props
  const { req, permissions, visibleEntities, locale } = initPageResult
  const { payload, user, i18n } = req || {}

  const localeCode =
    typeof locale === 'string'
      ? locale
      : typeof locale?.code === 'string'
        ? locale.code
        : typeof i18n?.language === 'string'
          ? i18n.language
          : undefined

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
      <UsageAnalyticsPageView locale={localeCode} searchParams={searchParams} />
    </DefaultTemplate>
  )
}

export default UsageAnalyticsViewServer
