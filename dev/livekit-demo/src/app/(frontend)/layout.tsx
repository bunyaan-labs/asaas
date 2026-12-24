import { AsaasLayout, asaasGenerateMetadata, asaasViewport } from '@bunyaan/asaas/views'
import React from 'react'
import { getDemoThemePresets } from '@/components/ThemeCustomizer/buildThemeOverrideCss'
import { ThemeCustomizer } from '@/components/ThemeCustomizer/ThemeCustomizer'
import './globals.css'

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const presets = getDemoThemePresets()

  return (
    <AsaasLayout>
      {children}
      <ThemeCustomizer presets={presets} />
    </AsaasLayout>
  )
}

export const generateMetadata = asaasGenerateMetadata
export const viewport = asaasViewport
