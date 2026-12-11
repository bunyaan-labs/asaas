import { MaintenanceBlockProps } from '@/payload-types'
import { appSettingsCache } from '@/essentials/actions/getAppSettings'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Maintenance | Arab Code Academy',
  description: 'We are currently performing maintenance. We will be back shortly.',
  robots: 'noindex, nofollow',
}

import { EditableText } from '@bunyaan/payload-frontend-editor/client'
import { getRequestLocale } from '@/core'

export const MaintenanceBlock = async (props: MaintenanceBlockProps) => {
  const appSettings = await appSettingsCache()
  const pageId = (props as any).pageId ?? ''
  const blockId = props.id ?? ''
  const locale = (props as any).locale || (await getRequestLocale().catch(() => 'en'))
  const logoObj =
    typeof appSettings?.logo === 'object' && appSettings.logo !== null ? appSettings.logo : null
  const logoUrl =
    (logoObj as any)?.url ||
    `${process.env.NEXT_PUBLIC_R2_SERVER_URL}/images/logo/arab-code-academy-logo-dark.png`
  const logoAlt = (logoObj as any)?.alt || appSettings?.siteName || 'Logo'

  return (
    <main
      style={{
        display: 'flex',
        minHeight: '100vh',
        width: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'var(--background, #000000)',
        color: 'var(--foreground, #ffffff)',
        fontFamily: 'var(--font-sans, system-ui, sans-serif)',
      }}
    >
      <div
        style={{
          textAlign: 'center',
          padding: '48px 32px',
          maxWidth: '540px',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* Logo */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={logoUrl}
          alt={logoAlt}
          style={{ width: 256, marginBottom: 40, filter: 'brightness(1.1)' }}
        />

        {/* Spinning gear icon */}
        <div
          style={{
            fontSize: 72,
            marginBottom: 24,
            display: 'inline-block',
            animation: 'spin 4s linear infinite',
          }}
        >
          ⚙️
        </div>

        <h1
          style={{
            fontSize: 28,
            fontWeight: 800,
            margin: '0 0 16px',
            background: 'linear-gradient(90deg, var(--primary, #a78bfa), var(--accent, #f472b6))',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          <EditableText
            value={props.title ?? ''}
            pageId={pageId}
            blockId={blockId}
            field="title"
            locale={locale}
            placeholder="We are currently performing maintenance."
          />
        </h1>

        <div
          style={{
            fontSize: 16,
            color: 'var(--muted-foreground, rgba(255,255,255,0.75))',
            lineHeight: 1.8,
            margin: '0 0 32px',
          }}
        >
          <EditableText
            value={props.description ?? ''}
            pageId={pageId}
            blockId={blockId}
            field="description"
            locale={locale}
            placeholder="We will be back shortly."
            multiline
          />
        </div>
      </div>

      {/* Spin keyframe via <style> tag */}
      <style>{`
          @keyframes spin {
            from { transform: rotate(0deg); }
            to   { transform: rotate(360deg); }
          }
        `}</style>
    </main>
  )
}
