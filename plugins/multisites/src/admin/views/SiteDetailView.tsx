import React from 'react'
import { AdminViewShell, extractLocaleCode, type MultisitesServerViewProps } from './AdminViewShell'
import { extractSiteIdFromViewProps } from './siteRouteParams'
import { SiteDetailViewClient } from './SiteDetailView.client'

export const SiteDetailViewServer: React.FC<MultisitesServerViewProps> = (props) => {
  const locale = extractLocaleCode(props)
  const siteIdParam = extractSiteIdFromViewProps(props)
  return (
    <AdminViewShell
      {...props}
      viewPath={siteIdParam ? `/multisites/sites/${encodeURIComponent(siteIdParam)}` : '/multisites'}
    >
      <SiteDetailViewClient siteIdOrDocId={siteIdParam} locale={locale} />
    </AdminViewShell>
  )
}

export default SiteDetailViewServer
export { SiteDetailViewClient }
