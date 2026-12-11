'use client'

import React, { useState, useEffect } from 'react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { AsaasButton } from '@/ui'
import { resolveButtonFieldProps, resolveLink } from '@/core'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'

export interface NavItem {
  id?: string
  label?: string
  anchorId?: string
}

export interface SectionNavBlockProps {
  id?: string
  pageId?: string
  alternateBgColor?: boolean
  isSticky?: boolean
  brandTitle?: string
  items?: NavItem[]
  ctaButton?: any
}

export const SectionNavBlock: React.FC<SectionNavBlockProps> = (props) => {
  const {
    id,
    pageId: rawPageId,
    alternateBgColor = false,
    isSticky = true,
    brandTitle,
    items = [],
    ctaButton,
  } = props

  const [activeSection, setActiveSection] = useState<string>('')
  const { dir, locale } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()
  const pageId = rawPageId || (props as any).pageId || ''
  const blockId = id || (props as any).id || ''

  const safeItems = (items || []).filter(Boolean)
  const ctaResolved = resolveLink(ctaButton?.link)

  // Scroll spy detection
  useEffect(() => {
    if (typeof window === 'undefined') return

    const handleScroll = () => {
      const scrollPos = window.scrollY + 120

      for (const item of safeItems) {
        const cleanId = (item.anchorId || '').replace(/^#/, '')
        if (!cleanId) continue
        const element = document.getElementById(cleanId)
        if (element) {
          const top = element.offsetTop
          const height = element.offsetHeight
          if (scrollPos >= top && scrollPos < top + height) {
            setActiveSection(cleanId)
            break
          }
        }
      }
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    handleScroll()
    return () => window.removeEventListener('scroll', handleScroll)
  }, [safeItems])

  const scrollToAnchor = (anchorId?: string) => {
    if (!anchorId || typeof window === 'undefined') return
    const cleanId = anchorId.replace(/^#/, '')
    const target = document.getElementById(cleanId)
    if (target) {
      const top = target.getBoundingClientRect().top + window.scrollY - 80
      window.scrollTo({ top, behavior: 'smooth' })
    }
  }

  return (
    <nav
      className={`w-full transition-colors duration-300 border-b border-border/80 ${
        alternateBgColor ? 'bg-surface/95' : 'bg-card/90'
      } backdrop-blur-md ${
        isSticky ? 'sticky top-0 z-30 shadow-xs' : 'relative'
      }`}
      dir={dir}
      aria-label="Section Navigation"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 py-3">
        {/* Brand / Section title on the start */}
        {((canEdit && editModeActive) || brandTitle) && (
          <span className="font-bold text-sm sm:text-base text-foreground shrink-0 pe-4">
            <EditableText
              value={brandTitle}
              pageId={pageId}
              blockId={blockId}
              field="brandTitle"
              locale={locale}
              placeholder="Section Nav"
            />
          </span>
        )}

        {/* Scrollable links row */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
          {safeItems.map((item, idx) => {
            const cleanId = (item.anchorId || '').replace(/^#/, '')
            const isActive = activeSection === cleanId

            return (
              <button
                key={idx}
                type="button"
                onClick={() => scrollToAnchor(item.anchorId)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-accent/15 text-accent border border-accent/30 shadow-2xs'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                <EditableText
                  value={item.label}
                  pageId={pageId}
                  blockId={blockId}
                  field={`items.${idx}.label`}
                  locale={locale}
                  placeholder="Nav Link"
                />
              </button>
            )
          })}
        </div>

        {/* Optional Action Button on the end */}
        {ctaResolved?.href ? (
          <div className="shrink-0 ps-4">
            <AsaasButton
              href={ctaResolved.href}
              newTab={ctaResolved.newTab}
              {...resolveButtonFieldProps(ctaButton, {
                variant: 'primary',
                size: 'small',
              })}
              label={
                pageId && blockId ? (
                  <EditableText
                    value={ctaButton?.link?.label ?? ''}
                    pageId={pageId}
                    blockId={blockId}
                    field="ctaButton.link.label"
                    locale={locale}
                    placeholder="Action"
                    as="span"
                  />
                ) : (
                  ctaButton?.link?.label || 'Action'
                )
              }
            />
          </div>
        ) : (canEdit && editModeActive) ? (
          <div className="shrink-0 ps-4 inline-flex items-center gap-2">
            <AsaasButton
              {...resolveButtonFieldProps(ctaButton, {
                variant: 'primary',
                size: 'small',
              })}
              type="button"
              onClick={() => {}}
              label={ctaButton?.link?.label || 'Action'}
            />
            {pageId && blockId && (
              <EditableText
                value={ctaButton?.link?.label ?? ''}
                pageId={pageId}
                blockId={blockId}
                field="ctaButton.link.label"
                locale={locale}
                placeholder="Action"
                as="span"
                className="text-xs text-muted-foreground"
              />
            )}
          </div>
        ) : null}
      </div>
    </nav>
  )
}
