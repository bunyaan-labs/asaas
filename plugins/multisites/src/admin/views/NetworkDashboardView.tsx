import React from 'react'
import { AdminViewShell, extractLocaleCode, type MultisitesServerViewProps } from './AdminViewShell'
import { NetworkDashboardViewClient } from './NetworkDashboardView.client'

export const NetworkDashboardViewServer: React.FC<MultisitesServerViewProps> = (props) => {
  const locale = extractLocaleCode(props)
  return (
    <AdminViewShell {...props} viewPath="/multisites">
      <NetworkDashboardViewClient locale={locale} />
    </AdminViewShell>
  )
}

export default NetworkDashboardViewServer
export { NetworkDashboardViewClient }
