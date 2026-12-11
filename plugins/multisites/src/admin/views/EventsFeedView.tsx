import React from 'react'
import { AdminViewShell, extractLocaleCode, type MultisitesServerViewProps } from './AdminViewShell'
import { EventsFeedViewClient } from './EventsFeedView.client'

export const EventsFeedViewServer: React.FC<MultisitesServerViewProps> = (props) => {
  const locale = extractLocaleCode(props)
  return (
    <AdminViewShell {...props} viewPath="/multisites/events">
      <EventsFeedViewClient locale={locale} />
    </AdminViewShell>
  )
}

export default EventsFeedViewServer
export { EventsFeedViewClient }
