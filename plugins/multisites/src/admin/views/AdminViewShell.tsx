import React from 'react'
import { redirect } from 'next/navigation'
import { DefaultTemplate } from '@payloadcms/next/templates'
import '../styles/multisites.scss'
import {
  resolveAdminViewAuthRedirect,
  type MultisitesServerViewProps,
} from './adminViewAuth'

export type { MultisitesServerViewProps }

export function extractLocaleCode(props: MultisitesServerViewProps): string {
  const req = props.initPageResult?.req ?? props.req
  const locale = props.locale ?? props.initPageResult?.locale ?? req?.locale
  return typeof locale === 'string' ? locale : locale?.code || req?.i18n?.language || 'en'
}

export async function AdminViewShell({
  children,
  viewPath,
  ...props
}: MultisitesServerViewProps & {
  children: React.ReactNode
  viewPath?: string
}): Promise<React.ReactElement> {
  const redirectTarget = await resolveAdminViewAuthRedirect(props, viewPath)
  if (redirectTarget) {
    redirect(redirectTarget)
  }

  const { initPageResult, params, searchParams } = props
  const req = initPageResult?.req ?? props.req
  const i18n = props.i18n ?? req?.i18n
  const payload = props.payload ?? req?.payload
  const permissions = props.permissions ?? initPageResult?.permissions
  const user = props.user ?? req?.user
  const locale = props.locale ?? initPageResult?.locale ?? req?.locale

  const rawEntities = props.visibleEntities ?? initPageResult?.visibleEntities
  const visibleEntities = {
    collections: rawEntities?.collections ?? [],
    globals: rawEntities?.globals ?? [],
  }

  return (
    <DefaultTemplate
      i18n={i18n}
      locale={locale}
      params={params}
      payload={payload}
      permissions={permissions}
      req={req}
      searchParams={searchParams}
      user={user}
      viewActions={props.viewActions}
      visibleEntities={visibleEntities}
    >
      {children}
    </DefaultTemplate>
  )
}
