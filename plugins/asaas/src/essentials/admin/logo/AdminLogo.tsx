'use client'

import Image from 'next/image'
import React from 'react'
import { House } from 'lucide-react'
import { usePayloadAPI } from '@payloadcms/ui'

type AdminLogoProps = {
  size?: 'small' | 'large'
  className?: string
  style?: React.CSSProperties
}

const sizeConfig = {
  large: {
    logoHeight: 32,
    logoMaxWidth: 120,
    fontSize: '1.375rem',
    gap: '0.625rem',
    iconSize: 22,
  },
  small: {
    logoHeight: 22,
    logoMaxWidth: 80,
    fontSize: '0.95rem',
    gap: '0.5rem',
    iconSize: 16,
  },
} as const

export const AdminLogo: React.FC<AdminLogoProps> = ({ size = 'large', className, style }) => {
  const [{ data }] = usePayloadAPI('/api/globals/settings', {
    initialParams: { depth: 1 },
  })

  const config = sizeConfig[size]
  const logo = data?.logo
  const siteName = data?.siteName || 'Asaas'
  const logoSrc = typeof logo?.url === 'string' ? encodeURI(logo.url) : ''

  return (
    <div
      className={className}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: config.gap,
        textDecoration: 'none',
        ...style,
      }}
    >
      {logoSrc ? (
        <Image
          alt={logo?.alt || siteName}
          loading="eager"
          priority
          src={logoSrc}
          style={{
            display: 'block',
            height: `${config.logoHeight}px`,
            maxHeight: `${config.logoHeight}px`,
            maxWidth: `${config.logoMaxWidth}px`,
            width: 'auto',
            objectFit: 'contain',
            flexShrink: 0,
          }}
          unoptimized
          width={config.logoMaxWidth}
          height={config.logoHeight}
        />
      ) : (
        <House size={config.iconSize} style={{ color: 'var(--theme-text)', flexShrink: 0 }} />
      )}
      <span
        className="admin-logo-text"
        style={{
          fontFamily: "var(--font-body, 'Inter', sans-serif)",
          fontWeight: 600,
          fontSize: config.fontSize,
          letterSpacing: '-0.01em',
          color: 'var(--theme-text)',
          lineHeight: 1.2,
          display: 'inline-flex',
          alignItems: 'center',
        }}
      >
        {siteName}
      </span>
    </div>
  )
}

export const AdminIcon: React.FC = () => <AdminLogo size="small" />

export default AdminLogo
