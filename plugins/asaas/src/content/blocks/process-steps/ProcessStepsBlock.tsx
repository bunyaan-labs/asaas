'use client'

import React from 'react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { MediaRenderer } from '@/ui'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import {
  Sparkles,
  UserCheck,
  Settings,
  Zap,
  Rocket,
  ShieldCheck,
  CheckCircle2,
  Layers,
  Globe,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react'

const stepIconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Sparkles,
  UserCheck,
  Settings,
  Zap,
  Rocket,
  ShieldCheck,
  CheckCircle2,
  Layers,
  Globe,
}

export interface StepItem {
  id?: string
  stepNumber?: string
  title?: string
  description?: string
  icon?: string
  image?: any
}

export interface ProcessStepsBlockProps {
  id?: string
  pageId?: string
  alternateBgColor?: boolean
  badge?: string
  title?: string
  subtitle?: string
  layout?: 'horizontal' | 'cards' | 'vertical'
  steps?: StepItem[]
}

export const ProcessStepsBlock: React.FC<ProcessStepsBlockProps> = (props) => {
  const {
    id,
    pageId: rawPageId,
    alternateBgColor = false,
    badge,
    title,
    subtitle,
    layout = 'horizontal',
    steps = [],
  } = props

  const { dir, locale } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()
  const pageId = rawPageId || (props as any).pageId || ''
  const blockId = id || (props as any).id || ''

  const safeSteps = (steps || []).filter(Boolean)
  const isHorizontal = layout === 'horizontal'
  const isVertical = layout === 'vertical'

  if (!safeSteps.length && !(canEdit && editModeActive)) return null

  return (
    <section
      className={`relative w-full overflow-hidden py-16 sm:py-20 lg:py-24 transition-colors duration-300 ${
        alternateBgColor ? 'bg-surface' : 'bg-background'
      }`}
      dir={dir}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header section */}
        {((canEdit && editModeActive) || title || subtitle || badge) && (
          <div className="mx-auto mb-12 max-w-3xl space-y-4 text-center sm:mb-16">
            {((canEdit && editModeActive) || badge) && (
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-3.5 py-1 text-xs font-semibold text-accent border border-accent/20">
                  <Sparkles className="h-3 w-3 shrink-0" />
                  <EditableText
                    value={badge}
                    pageId={pageId}
                    blockId={blockId}
                    field="badge"
                    locale={locale}
                    placeholder="Simple Process"
                  />
                </span>
              </div>
            )}

            {((canEdit && editModeActive) || title) && (
              <h2 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                <EditableText
                  value={title}
                  pageId={pageId}
                  blockId={blockId}
                  field="title"
                  locale={locale}
                  placeholder="How it works in 3 simple steps"
                />
              </h2>
            )}

            {((canEdit && editModeActive) || subtitle) && (
              <p className="text-base text-muted-foreground sm:text-lg leading-relaxed">
                <EditableText
                  value={subtitle}
                  pageId={pageId}
                  blockId={blockId}
                  field="subtitle"
                  locale={locale}
                  multiline
                  placeholder="From onboarding to full deployment, our streamlined workflow gets you up and running effortlessly."
                />
              </p>
            )}
          </div>
        )}

        {/* ── 1. Horizontal Connected Timeline Layout ──────────────────────── */}
        {isHorizontal && (
          <div className="relative">
            {/* Connecting Track Line on desktop */}
            <div
              className="pointer-events-none absolute top-7 start-12 end-12 hidden lg:block h-0.5 bg-gradient-to-r from-accent/20 via-primary/30 to-accent/20 -z-0"
              aria-hidden="true"
            />

            <div
              className={`grid gap-8 items-start ${
                safeSteps.length === 2
                  ? 'grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto'
                  : safeSteps.length === 3
                  ? 'grid-cols-1 md:grid-cols-3'
                  : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4'
              }`}
            >
              {safeSteps.map((step, idx) => {
                const IconComp = step.icon ? stepIconMap[step.icon] || Sparkles : Sparkles

                return (
                  <div
                    key={idx}
                    className="group relative flex flex-col items-center text-center space-y-4"
                  >
                    {/* Number Badge with ambient glow */}
                    <div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-card border-2 border-accent text-accent font-black text-base shadow-lg transition-transform duration-300 group-hover:scale-110">
                      <EditableText
                        value={step.stepNumber}
                        pageId={pageId}
                        blockId={blockId}
                        field={`steps.${idx}.stepNumber`}
                        locale={locale}
                        placeholder={String(idx + 1).padStart(2, '0')}
                      />
                    </div>

                    {/* Step Content */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-center gap-2">
                        <IconComp className="h-5 w-5 text-accent shrink-0" />
                        <h3 className="text-lg font-bold text-foreground">
                          <EditableText
                            value={step.title}
                            pageId={pageId}
                            blockId={blockId}
                            field={`steps.${idx}.title`}
                            locale={locale}
                            placeholder="Step Title"
                          />
                        </h3>
                      </div>

                      {((canEdit && editModeActive) || step.description) && (
                        <p className="text-sm text-muted-foreground leading-relaxed max-w-xs mx-auto">
                          <EditableText
                            value={step.description}
                            pageId={pageId}
                            blockId={blockId}
                            field={`steps.${idx}.description`}
                            locale={locale}
                            multiline
                            placeholder="Step description details"
                          />
                        </p>
                      )}
                    </div>

                    {/* Optional step illustration/screenshot */}
                    {(step.image || (canEdit && editModeActive)) && (
                      <div className="mt-4 w-full overflow-hidden rounded-2xl border border-border bg-card p-2 shadow-sm">
                        <MediaRenderer
                          src={step.image || null}
                          fit="cover"
                          className="h-36 w-full rounded-xl object-cover"
                          editable={{
                            pageId,
                            blockId,
                            field: `steps.${idx}.image`,
                            locale,
                            collection: 'page-media',
                          }}
                        />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* ── 2. Cards Grid Layout ─────────────────────────────────────────── */}
        {!isHorizontal && !isVertical && (
          <div
            className={`grid gap-8 items-stretch ${
              safeSteps.length === 2
                ? 'grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto'
                : safeSteps.length === 3
                ? 'grid-cols-1 md:grid-cols-3'
                : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4'
            }`}
          >
            {safeSteps.map((step, idx) => {
              const IconComp = step.icon ? stepIconMap[step.icon] || Sparkles : Sparkles

              return (
                <div
                  key={idx}
                  className="group relative flex flex-col justify-between rounded-3xl border border-border/70 bg-card p-6 sm:p-8 shadow-sm transition-all duration-300 hover:shadow-xl hover:border-accent/40 hover:-translate-y-1"
                >
                  <div className="space-y-4">
                    {/* Top Row: Icon & Step Number */}
                    <div className="flex items-center justify-between">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/10 text-accent transition-transform duration-300 group-hover:scale-110">
                        <IconComp className="h-6 w-6" />
                      </div>
                      <span className="font-black text-2xl tracking-tight text-muted-foreground/40 group-hover:text-accent transition-colors">
                        <EditableText
                          value={step.stepNumber}
                          pageId={pageId}
                          blockId={blockId}
                          field={`steps.${idx}.stepNumber`}
                          locale={locale}
                          placeholder={String(idx + 1).padStart(2, '0')}
                        />
                      </span>
                    </div>

                    <h3 className="text-xl font-bold text-foreground">
                      <EditableText
                        value={step.title}
                        pageId={pageId}
                        blockId={blockId}
                        field={`steps.${idx}.title`}
                        locale={locale}
                        placeholder="Step Title"
                      />
                    </h3>

                    {((canEdit && editModeActive) || step.description) && (
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        <EditableText
                          value={step.description}
                          pageId={pageId}
                          blockId={blockId}
                          field={`steps.${idx}.description`}
                          locale={locale}
                          multiline
                          placeholder="Detailed instructions for this step."
                        />
                      </p>
                    )}
                  </div>

                  {(step.image || (canEdit && editModeActive)) && (
                    <div className="mt-6 overflow-hidden rounded-2xl border border-border">
                      <MediaRenderer
                        src={step.image || null}
                        fit="cover"
                        className="h-40 w-full object-cover"
                        editable={{
                          pageId,
                          blockId,
                          field: `steps.${idx}.image`,
                          locale,
                          collection: 'page-media',
                        }}
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* ── 3. Vertical Timeline Layout ──────────────────────────────────── */}
        {isVertical && (
          <div className="relative mx-auto max-w-3xl space-y-8">
            <div
              className="pointer-events-none absolute top-4 bottom-4 start-6 w-0.5 bg-border -z-0"
              aria-hidden="true"
            />

            {safeSteps.map((step, idx) => {
              const IconComp = step.icon ? stepIconMap[step.icon] || Sparkles : Sparkles

              return (
                <div key={idx} className="relative flex items-start gap-6 group">
                  {/* Step Pill on the track */}
                  <div className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-card border-2 border-accent text-accent font-bold text-sm shadow-md">
                    <EditableText
                      value={step.stepNumber}
                      pageId={pageId}
                      blockId={blockId}
                      field={`steps.${idx}.stepNumber`}
                      locale={locale}
                      placeholder={String(idx + 1).padStart(2, '0')}
                    />
                  </div>

                  {/* Step Card Body */}
                  <div className="flex-grow rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-sm transition-all duration-300 hover:shadow-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <IconComp className="h-5 w-5 text-accent shrink-0" />
                      <h3 className="text-xl font-bold text-foreground">
                        <EditableText
                          value={step.title}
                          pageId={pageId}
                          blockId={blockId}
                          field={`steps.${idx}.title`}
                          locale={locale}
                          placeholder="Step Title"
                        />
                      </h3>
                    </div>

                    {((canEdit && editModeActive) || step.description) && (
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        <EditableText
                          value={step.description}
                          pageId={pageId}
                          blockId={blockId}
                          field={`steps.${idx}.description`}
                          locale={locale}
                          multiline
                          placeholder="Step instructions"
                        />
                      </p>
                    )}

                    {(step.image || (canEdit && editModeActive)) && (
                      <div className="mt-4 overflow-hidden rounded-2xl border border-border">
                        <MediaRenderer
                          src={step.image || null}
                          fit="cover"
                          className="h-44 w-full object-cover"
                          editable={{
                            pageId,
                            blockId,
                            field: `steps.${idx}.image`,
                            locale,
                            collection: 'page-media',
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
