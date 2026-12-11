'use client'

import React, { useState } from 'react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { AsaasButton, AsaasInput, MediaRenderer } from '@/ui'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { Sparkles, Mail, CheckCircle2 } from 'lucide-react'

export interface LogoItem {
  id?: string
  image?: any
}

export interface HeroLeadCaptureBlockProps {
  id?: string
  pageId?: string
  alternateBgColor?: boolean
  badge?: string
  title?: string
  titleHighlight?: string
  subtitle?: string
  inputPlaceholder?: string
  buttonLabel?: string
  footnote?: string
  showLogos?: boolean
  logosTitle?: string
  logos?: LogoItem[]
}

export const HeroLeadCaptureBlock: React.FC<HeroLeadCaptureBlockProps> = (props) => {
  const {
    id,
    pageId: rawPageId,
    alternateBgColor = false,
    badge,
    title,
    titleHighlight,
    subtitle,
    inputPlaceholder = 'Enter your business email...',
    buttonLabel = 'Get Started Free',
    footnote = 'Free 14-day trial • No credit card required • Instant setup',
    showLogos = true,
    logosTitle = 'Trusted by innovative teams worldwide',
    logos = [],
  } = props

  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const { dir, locale } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()
  const pageId = rawPageId || (props as any).pageId || ''
  const blockId = id || (props as any).id || ''

  const safeLogos = (logos || []).filter(Boolean)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) return
    setSubmitted(true)
  }

  return (
    <section
      className={`relative w-full overflow-hidden py-20 sm:py-24 lg:py-32 transition-colors duration-300 ${
        alternateBgColor ? 'bg-surface' : 'bg-background'
      }`}
      dir={dir}
    >
      {/* Ambient background glows */}
      <div
        className="pointer-events-none absolute -top-40 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 h-96 w-[600px] rounded-full bg-accent/15 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center">
        {/* Badge tag */}
        {((canEdit && editModeActive) || badge) && (
          <div className="mb-6 flex justify-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-accent/10 px-4 py-1.5 text-xs font-semibold text-accent border border-accent/20 shadow-sm">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <EditableText
                value={badge}
                pageId={pageId}
                blockId={blockId}
                field="badge"
                locale={locale}
                placeholder="✨ New Release 2.0"
              />
            </span>
          </div>
        )}

        {/* Headline */}
        <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-6xl lg:text-7xl leading-[1.1] mb-6">
          <EditableText
            value={title}
            pageId={pageId}
            blockId={blockId}
            field="title"
            locale={locale}
            placeholder="The next generation foundation for your web platform"
          />
          {((canEdit && editModeActive) || titleHighlight) && (
            <>
              {' '}
              <span className="bg-gradient-to-r from-accent via-primary to-accent bg-clip-text text-transparent">
                <EditableText
                  value={titleHighlight}
                  pageId={pageId}
                  blockId={blockId}
                  field="titleHighlight"
                  locale={locale}
                  placeholder="built for scale"
                />
              </span>
            </>
          )}
        </h1>

        {/* Subtitle */}
        {((canEdit && editModeActive) || subtitle) && (
          <p className="mx-auto max-w-2xl text-base sm:text-xl text-muted-foreground leading-relaxed mb-10">
            <EditableText
              value={subtitle}
              pageId={pageId}
              blockId={blockId}
              field="subtitle"
              locale={locale}
              multiline
              placeholder="Supercharge your development workflow with modular components, visual CMS editing, and robust localization."
            />
          </p>
        )}

        {/* Lead Capture Form */}
        <div className="mx-auto max-w-lg mb-6">
          {submitted ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-emerald-600 dark:text-emerald-400 font-medium">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>Thank you! We have reserved your spot on the waitlist.</span>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="flex flex-col sm:flex-row items-center gap-2 w-full"
            >
              <div className="relative flex-grow w-full">
                <Mail className="absolute start-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <AsaasInput
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={inputPlaceholder}
                  required
                  className="ps-9"
                />
              </div>

              <div className="w-full sm:w-auto shrink-0">
                <AsaasButton
                  variant="primary"
                  type="button"
                  onClick={handleSubmit}
                  label={buttonLabel}
                  className="w-full sm:w-auto justify-center h-8"
                />
              </div>
            </form>
          )}
          {canEdit && editModeActive && pageId && blockId && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span>{locale === 'ar' ? 'نص الحقل:' : 'Placeholder:'}</span>
                <EditableText
                  value={inputPlaceholder ?? ''}
                  pageId={pageId}
                  blockId={blockId}
                  field="inputPlaceholder"
                  locale={locale}
                  placeholder="Enter your business email..."
                />
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span>{locale === 'ar' ? 'نص الزر:' : 'Button label:'}</span>
                <EditableText
                  value={buttonLabel ?? ''}
                  pageId={pageId}
                  blockId={blockId}
                  field="buttonLabel"
                  locale={locale}
                  placeholder="Get Started Free"
                />
              </span>
            </div>
          )}
        </div>

        {/* Footnote / Trust indicator */}
        {((canEdit && editModeActive) || footnote) && (
          <p className="text-xs sm:text-sm text-muted-foreground/80 mb-16">
            <EditableText
              value={footnote}
              pageId={pageId}
              blockId={blockId}
              field="footnote"
              locale={locale}
              placeholder="Free 14-day trial • No credit card required • Instant setup"
            />
          </p>
        )}

        {/* Optional Logo Strip */}
        {showLogos && (
          <div className="pt-10 border-t border-border/60">
            {((canEdit && editModeActive) || logosTitle) && (
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-8">
                <EditableText
                  value={logosTitle}
                  pageId={pageId}
                  blockId={blockId}
                  field="logosTitle"
                  locale={locale}
                  placeholder="Trusted by innovative teams worldwide"
                />
              </p>
            )}

            {safeLogos.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-8 sm:gap-12 opacity-65 grayscale hover:grayscale-0 transition-all">
                {safeLogos.map((item, idx) => (
                  <div key={idx} className="h-8 max-w-[130px]">
                    <MediaRenderer
                      src={item.image}
                      fit="contain"
                      className="h-full w-full object-contain"
                      editable={{
                        pageId,
                        blockId,
                        field: `logos.${idx}.image`,
                        locale,
                        collection: 'page-media',
                      }}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-8 text-xs font-bold text-muted-foreground/60">
                <span className="rounded-xl border border-border/80 bg-card px-4 py-2">ACME CORP</span>
                <span className="rounded-xl border border-border/80 bg-card px-4 py-2">GLOBAL TECH</span>
                <span className="rounded-xl border border-border/80 bg-card px-4 py-2">NEXUS AI</span>
                <span className="rounded-xl border border-border/80 bg-card px-4 py-2">STRATA CLOUD</span>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
