import { AsaasLayout, asaasGenerateMetadata, asaasViewport } from '@bunyaan/asaas/views'
import { connection } from 'next/server'
import React from 'react'
import './globals.css'

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection()
  return <AsaasLayout>{children}</AsaasLayout>
}

export async function generateMetadata() {
  try {
    return await asaasGenerateMetadata()
  } catch {
    return {
      title: {
        default: 'Asaas Foundation',
        template: '%s | Asaas Foundation',
      },
    }
  }
}

export const viewport = asaasViewport
