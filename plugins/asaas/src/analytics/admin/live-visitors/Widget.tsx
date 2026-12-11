import React from 'react'
import type { WidgetServerProps } from 'payload'
import { getLiveVisitorsStats } from './service'
import { LiveVisitorsWidgetClient } from './Widget.client'

export const LiveVisitorsWidget: React.FC<WidgetServerProps> = async (props) => {
  const { req } = props
  const initialStats = await getLiveVisitorsStats(req.payload)

  return <LiveVisitorsWidgetClient initialStats={initialStats} />
}
