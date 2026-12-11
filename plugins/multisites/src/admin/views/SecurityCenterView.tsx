import React from 'react'
import { AdminViewShell, extractLocaleCode, type MultisitesServerViewProps } from './AdminViewShell'
import { SecurityCenterViewClient } from './SecurityCenterView.client'

export const SecurityCenterViewServer: React.FC<MultisitesServerViewProps> = (props) => {
  const locale = extractLocaleCode(props)
  return (
    <AdminViewShell {...props} viewPath="/multisites/security">
      <SecurityCenterViewClient locale={locale} />
    </AdminViewShell>
  )
}

export default SecurityCenterViewServer
export { SecurityCenterViewClient }
