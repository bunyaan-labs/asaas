'use client'
import { getClientSideURL } from '@/core'
import { RefreshRouteOnSave as PayloadLivePreview } from '@payloadcms/live-preview-react'
import { useRouter } from 'next/navigation'
import React from 'react'

export interface LivePreviewListenerProps {
  serverURL?: string
}

export const LivePreviewListener: React.FC<LivePreviewListenerProps> = ({ serverURL }) => {
  const router = useRouter()
  return <PayloadLivePreview refresh={router.refresh} serverURL={serverURL || getClientSideURL()} />
}
