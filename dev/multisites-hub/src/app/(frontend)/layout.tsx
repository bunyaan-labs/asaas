import { AsaasLayout, asaasGenerateMetadata, asaasViewport } from '@bunyaan/asaas/views'
import React from 'react'
import './globals.css'

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return <AsaasLayout>{children}</AsaasLayout>
}

export const generateMetadata = asaasGenerateMetadata
export const viewport = asaasViewport
