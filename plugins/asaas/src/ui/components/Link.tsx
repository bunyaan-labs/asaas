'use client'

import { Button, buttonVariants } from '../ui/button'
import { cn } from '@/core'
import Link from 'next/link'
import React from 'react'
import type { VariantProps } from 'class-variance-authority'
import { useLocale } from '../hooks/useLocale'
import { sanitizeUrl } from '@/core'

type ButtonVariantProps = VariantProps<typeof buttonVariants>

type LocalizedLabel = {
  en?: string | null
  ar?: string | null
}

/** Structural shape of a Payload pages/posts document — only `slug` is consumed. */
type RelatedDocument = {
  slug?: string | null
}

type CMSLinkType = {
  appearance?: 'inline' | 'default' | ButtonVariantProps['variant']
  children?: React.ReactNode
  className?: string
  style?: React.CSSProperties
  label?: string | LocalizedLabel | null
  newTab?: boolean | null
  reference?: {
    relationTo: 'pages' | 'posts'
    value: RelatedDocument | string | number
  } | null
  size?: ButtonVariantProps['size']
  type?: 'custom' | 'reference' | null
  url?: string | null
  onClick?: () => void
}

export const CMSLink = React.memo<CMSLinkType>((props) => {
  const { locale } = useLocale()
  const {
    type,
    appearance = 'inline',
    children,
    className,
    label,
    newTab,
    reference,
    size,
    style,
    url,
    onClick,
  } = props

  const rawHref =
    type === 'reference' && typeof reference?.value === 'object' && reference.value.slug
      ? `${reference?.relationTo !== 'pages' ? `/${reference?.relationTo}` : ''}/${
          reference.value.slug
        }`
      : url

  const href = sanitizeUrl(rawHref)

  if (!href) return null

  const resolvedLabel =
    label && typeof label === 'object'
      ? (label[locale as keyof LocalizedLabel] ?? label.en ?? label.ar ?? null)
      : label

  const newTabProps = newTab ? { rel: 'noopener noreferrer', target: '_blank' } : {}

  const resolvedVariant =
    appearance === 'default'
      ? 'primary'
      : ((appearance as ButtonVariantProps['variant']) ?? 'primary')

  /* Render as a plain Next.js link with no button chrome */
  if (appearance === 'inline') {
    if (newTab) {
      return (
        <a className={cn(className)} href={href} style={style} onClick={onClick} {...newTabProps}>
          {resolvedLabel && resolvedLabel}
          {children && children}
        </a>
      )
    }
    return (
      <Link className={cn(className)} href={href} style={style} onClick={onClick} {...newTabProps}>
        {resolvedLabel && resolvedLabel}
        {children && children}
      </Link>
    )
  }

  if (newTab) {
    return (
      <Button asChild className={className} size={size ?? 'default'} variant={resolvedVariant}>
        <a href={href} style={style} onClick={onClick} {...newTabProps}>
          {resolvedLabel && resolvedLabel}
          {children && children}
        </a>
      </Button>
    )
  }

  return (
    <Button asChild className={className} size={size ?? 'default'} variant={resolvedVariant}>
      <Link href={href} style={style} onClick={onClick} {...newTabProps}>
        {resolvedLabel && resolvedLabel}
        {children && children}
      </Link>
    </Button>
  )
})
CMSLink.displayName = 'CMSLink'
