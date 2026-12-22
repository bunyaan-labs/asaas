'use client'

import React from 'react'
import type { CTABannerBlockProps } from '@/payload-types'
import { AsaasButton } from '@/ui'
import { useTheme } from '@/theme/providers/Theme.provider'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { resolveButtonFieldProps, resolveLink } from '@/core'
import {
  EditableText,
  EditableBackground,
  useFrontendEdit,
} from '@bunyaan/payload-frontend-editor/client'

export const CTABannerBlock: React.FC<CTABannerBlockProps> = (props) => {
  const {
    title,
    subtitle,
    primaryButton,
    secondaryButton,
    variant = 'simple',
    backgroundImage,
  } = props

  // ── Unified theme context ─────────────────────────────────────────────────
  // `themeMode` is 'light' | 'dark' | undefined (undefined only on SSR).
  // `buttons` and `palette` are resolved from the CMS Theme Global server-side.
  const { themeMode, buttons, palette } = useTheme()
  const { dir, locale } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()

  // Resolved colours — fall back to CSS variable references gracefully
  // so the component still works when themeData wasn't provided.
  const primary = buttons?.primary.backgroundColor ?? 'var(--primary)'
  const primaryFg = buttons?.primary.color ?? 'var(--primary-foreground)'
  const secondary = buttons?.secondary.backgroundColor ?? 'var(--secondary)'
  const secondaryFg = buttons?.secondary.color ?? 'var(--secondary-foreground)'
  // Accent is the highlight / emphasis colour — used in gradients and sparingly
  const accent = palette?.accent ?? 'var(--accent)'

  // ── Derived mode-aware values ────────────────────────────────────────────
  // When the palette doesn't carry resolved hex values the CSS-variable
  // fallbacks ('var(--primary)' etc.) are passed through, which still works
  // because the browser resolves them correctly via the data-theme attribute.
  const isImageVariant = variant === 'image'

  // ── Text colour ───────────────────────────────────────────────────────────
  // Image variant: always white for contrast against the dark overlay.
  // Everything else: foreground colour from the CMS primary palette.
  const headingColor: React.CSSProperties = {
    color: isImageVariant ? '#ffffff' : primaryFg,
  }
  const subtitleColor: React.CSSProperties = {
    color: isImageVariant ? 'rgba(255,255,255,0.85)' : primaryFg,
    opacity: isImageVariant ? 1 : 0.85,
  }

  // ── Button colour overrides ───────────────────────────────────────────────
  // Primary CTA: secondary palette (stands out from the primary-coloured bg).
  // Secondary CTA on image: white ghost-style for contrast.
  const primaryBtnOverrides = isImageVariant
    ? { backgroundColor: '#ffffff', textColor: '#000000' }
    : { backgroundColor: secondary, textColor: secondaryFg }

  const secondaryBtnOverrides = {
    textColor: isImageVariant ? '#ffffff' : primaryFg,
    borderColor: isImageVariant ? '#ffffff' : primaryFg,
    backgroundColor: 'transparent',
  }

  return (
    <EditableBackground
      as="section"
      src={backgroundImage}
      variant={variant ?? undefined}
      className="relative overflow-hidden py-16 md:py-24 overflow-visible"
      dir={dir}
      editable={{
        pageId: (props as any).pageId ?? '',
        blockId: props.id ?? '',
        field: 'backgroundImage',
        variantField: 'variant',
        locale,
      }}
    >
      <div className="container relative z-10 mx-auto px-4 text-center md:px-6">
        <div className="mx-auto max-w-3xl space-y-8">
          <div className="space-y-4">
            <h1 className="text-3xl font-extrabold tracking-tight md:text-5xl" style={headingColor}>
              <EditableText
                value={title}
                pageId={(props as any).pageId ?? ''}
                blockId={props.id ?? ''}
                field="title"
                locale={locale}
              />
            </h1>
            {(canEdit && editModeActive) || subtitle ? (
              <h2 className="text-lg font-medium md:text-xl" style={subtitleColor}>
                <EditableText
                  value={subtitle}
                  pageId={(props as any).pageId ?? ''}
                  blockId={props.id ?? ''}
                  field="subtitle"
                  locale={locale}
                />
              </h2>
            ) : null}
          </div>

          <div className="flex flex-col items-center justify-center gap-4 pt-4 sm:flex-row">
            {(() => {
              const btn = primaryButton
              const resolved = btn?.link ? resolveLink(btn.link) : null
              const pageId = (props as any).pageId ?? ''
              const blockId = props.id ?? ''
              const hasContent = resolved?.href || btn?.link?.label
              const showInEditMode = canEdit && editModeActive

              // Show button if it has content OR if we're in edit mode
              if (!hasContent && !showInEditMode) return null

              return (
                <AsaasButton
                  href={resolved?.href || '#'}
                  newTab={resolved?.newTab}
                  {...resolveButtonFieldProps(btn, {
                    variant: 'primary',
                    size: 'large',
                    ...(!btn?.variant || btn?.variant === 'primary' ? primaryBtnOverrides : {}),
                  })}
                  // In edit mode without href, show as disabled-looking but still editable
                  className={!resolved?.href && showInEditMode ? 'opacity-60' : undefined}
                  label={
                    pageId && blockId ? (
                      <EditableText
                        value={btn?.link?.label ?? ''}
                        pageId={pageId}
                        blockId={blockId}
                        field="primaryButton.link.label"
                        locale={locale}
                        placeholder="Primary Button"
                        as="span"
                      />
                    ) : (
                      resolved?.label || 'Primary Button'
                    )
                  }
                />
              )
            })()}

            {(() => {
              const btn = secondaryButton
              const resolved = btn?.link ? resolveLink(btn.link) : null
              const pageId = (props as any).pageId ?? ''
              const blockId = props.id ?? ''
              const hasContent = resolved?.href || btn?.link?.label
              const showInEditMode = canEdit && editModeActive

              // Show button if it has content OR if we're in edit mode
              if (!hasContent && !showInEditMode) return null

              return (
                <AsaasButton
                  href={resolved?.href || '#'}
                  newTab={resolved?.newTab}
                  {...resolveButtonFieldProps(btn, {
                    variant: 'outline',
                    size: 'large',
                    ...(!btn?.variant || btn?.variant === 'outline' ? secondaryBtnOverrides : {}),
                  })}
                  // In edit mode without href, show as disabled-looking but still editable
                  className={!resolved?.href && showInEditMode ? 'opacity-60' : undefined}
                  label={
                    pageId && blockId ? (
                      <EditableText
                        value={btn?.link?.label ?? ''}
                        pageId={pageId}
                        blockId={blockId}
                        field="secondaryButton.link.label"
                        locale={locale}
                        placeholder="Secondary Button"
                        as="span"
                      />
                    ) : (
                      resolved?.label || 'Secondary Button'
                    )
                  }
                />
              )
            })()}
          </div>
        </div>
      </div>
    </EditableBackground>
  )
}
