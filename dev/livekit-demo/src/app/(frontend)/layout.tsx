import { AsaasLayout, asaasGenerateMetadata, asaasViewport } from '@bunyaan/asaas/views'
import React from 'react'
import './globals.css'

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return <AsaasLayout>{children}</AsaasLayout>
}

export async function generateMetadata() {
  try {
    return await asaasGenerateMetadata()
  } catch {
    return {
      title: {
        default: 'LiveKit Demo | @bunyaan/payload-livekit',
        template: '%s | LiveKit Demo',
      },
      description: 'Interactive demo for @bunyaan/payload-livekit on Payload CMS 3 and Next.js 16.',
    }
  }
}

export const viewport = asaasViewport
