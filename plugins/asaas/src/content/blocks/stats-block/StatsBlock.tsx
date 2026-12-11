'use client'

import React from 'react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import {
  TrendingUp,
  TrendingDown,
  Users,
  ShieldCheck,
  Zap,
  Award,
  Clock,
  Globe,
  DollarSign,
  Activity,
  Sparkles,
} from 'lucide-react'

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  TrendingUp,
  Users,
  ShieldCheck,
  Zap,
  Award,
  Clock,
  Globe,
  DollarSign,
}

export interface StatItem {
  id?: string
  value?: string
  label?: string
  description?: string
  trend?: string
  trendType?: 'positive' | 'neutral' | 'negative'
  icon?: string
}

export interface StatsBlockProps {
  id?: string
  pageId?: string
  alternateBgColor?: boolean
  badge?: string
  title?: string
  subtitle?: string
  columns?: '2' | '3' | '4'
  variant?: 'cards' | 'minimal' | 'banner'
  items?: StatItem[]
}

const resolveGridCols = (cols?: string) => {
  switch (cols) {
    case '2':
      return 'grid-cols-1 sm:grid-cols-2'
    case '3':
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
    case '4':
    default:
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
  }
}

export const StatsBlock: React.FC<StatsBlockProps> = (props) => {
  const {
    id,
    pageId: rawPageId,
    alternateBgColor = false,
    badge,
    title,
    subtitle,
    columns = '4',
    variant = 'cards',
    items = [],
  } = props

  const { dir, locale } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()
  const pageId = rawPageId || (props as any).pageId || ''
  const blockId = id || (props as any).id || ''

  const safeItems = (items || []).filter(Boolean)
  const isBanner = variant === 'banner'
  const isMinimal = variant === 'minimal'

  if (!safeItems.length && !(canEdit && editModeActive)) return null

  return (
    <section
      className={`relative w-full py-16 sm:py-20 lg:py-24 transition-colors duration-300 ${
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
                    placeholder="Milestones & Numbers"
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
                  placeholder="Proven track record of excellence"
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
                  placeholder="Our platform powers businesses around the globe with reliability, speed, and trusted quality."
                />
              </p>
            )}
          </div>
        )}

        {/* Outer container for banner variant */}
        <div
          className={
            isBanner
              ? 'rounded-3xl border border-border/80 bg-card p-6 sm:p-10 shadow-xl'
              : ''
          }
        >
          <div className={`grid gap-6 sm:gap-8 ${resolveGridCols(columns)}`}>
            {safeItems.map((item, idx) => {
              const IconComp = item.icon ? iconMap[item.icon] || Activity : Activity
              const isPositive = item.trendType !== 'negative' && item.trendType !== 'neutral'
              const isNegative = item.trendType === 'negative'

              return (
                <div
                  key={idx}
                  className={`group relative flex flex-col justify-between transition-all duration-300 ${
                    isMinimal
                      ? 'border-b sm:border-b-0 sm:border-s border-border first:border-s-0 pb-6 sm:pb-0 sm:ps-6'
                      : isBanner
                      ? 'rounded-2xl p-4 sm:p-6 hover:bg-surface/50'
                      : 'rounded-3xl border border-border/70 bg-card p-6 sm:p-8 shadow-sm hover:shadow-xl hover:border-accent/40 hover:-translate-y-1'
                  }`}
                >
                  <div className="space-y-4">
                    {/* Top Row: Icon & Trend badge */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/10 text-accent transition-transform duration-300 group-hover:scale-110">
                        <IconComp className="h-6 w-6" />
                      </div>

                      {((canEdit && editModeActive) || item.trend) && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            isPositive
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                              : isNegative
                              ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                              : 'bg-muted text-muted-foreground border border-border'
                          }`}
                        >
                          {isPositive && <TrendingUp className="h-3 w-3" />}
                          {isNegative && <TrendingDown className="h-3 w-3" />}
                          <EditableText
                            value={item.trend}
                            pageId={pageId}
                            blockId={blockId}
                            field={`items.${idx}.trend`}
                            locale={locale}
                            placeholder="+18% YoY"
                          />
                        </span>
                      )}
                    </div>

                    {/* Stat Value */}
                    <div className="text-3xl font-black tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                      <EditableText
                        value={item.value}
                        pageId={pageId}
                        blockId={blockId}
                        field={`items.${idx}.value`}
                        locale={locale}
                        placeholder="99.9%"
                      />
                    </div>

                    {/* Stat Label */}
                    <div className="text-base font-bold text-foreground">
                      <EditableText
                        value={item.label}
                        pageId={pageId}
                        blockId={blockId}
                        field={`items.${idx}.label`}
                        locale={locale}
                        placeholder="Platform Uptime"
                      />
                    </div>

                    {/* Optional description */}
                    {((canEdit && editModeActive) || item.description) && (
                      <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                        <EditableText
                          value={item.description}
                          pageId={pageId}
                          blockId={blockId}
                          field={`items.${idx}.description`}
                          locale={locale}
                          multiline
                          placeholder="Consistent high-availability guaranteed across all global regions."
                        />
                      </p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
