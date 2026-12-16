'use client'

import React from 'react'
import {
  EditableImage,
  EditableText,
  cn,
  resolveButtonFieldProps,
  resolveLink,
  useAsaas,
  type ButtonFieldValue,
  type LinkField,
} from '@bunyaan/asaas/sdk'
import { AsaasButton, AsaasIcon } from '@bunyaan/asaas/ui'

export interface LearningHeroChartBarItem {
  id?: string | null
  label?: string | Record<string, string> | null
  percentage?: string | null
}

export interface LearningHeroBlockComponentProps {
  id?: string
  blockId?: string
  pageId?: string
  alternateBgColor?: boolean | null
  headline?: string | Record<string, string> | null
  headlineAccent?: string | Record<string, string> | null
  subtitle?: string | Record<string, string> | null
  ctaButton?: (ButtonFieldValue & { link?: LinkField | null }) | null
  primaryStatValue?: string | Record<string, string> | null
  primaryStatLabel?: string | Record<string, string> | null
  secondaryStatValue?: string | Record<string, string> | null
  secondaryStatLabel?: string | Record<string, string> | null
  heroImage?: {
    image?: unknown
    fit?: 'cover' | 'contain' | 'fill' | string | null
  } | null
  floatingStatValue?: string | Record<string, string> | null
  floatingStatLabel?: string | Record<string, string> | null
  showChartCard?: boolean | null
  chartTitle?: string | Record<string, string> | null
  chartScaleTop?: string | Record<string, string> | null
  chartScaleMid?: string | Record<string, string> | null
  chartScaleLow?: string | Record<string, string> | null
  chartBars?: LearningHeroChartBarItem[] | null
}

const DEFAULTS = {
  en: {
    headline: 'Investing in\nKnowledge and',
    headlineAccent: 'Your Future',
    subtitle:
      'Our e-learning programs have been developed to be a vehicle of delivering multimedia learning solutions for your business.',
    ctaLabel: 'Contact',
    primaryStatValue: '50+',
    primaryStatLabel: 'Career Courses',
    secondaryStatValue: '1M+',
    secondaryStatLabel: 'Our Students',
    floatingStatValue: '175K',
    floatingStatLabel: 'Assisted Students',
    chartTitle: 'Learning Chart',
    chartScaleTop: '20k',
    chartScaleMid: '10k',
    chartScaleLow: '1k',
    heroAlt: 'Student smiling while holding learning notebooks',
    editLocaleHint: 'Visual Editor Active · Saving inline text, metrics, and images to locale:',
    defaultBars: [
      { label: 'Foundations', percentage: '54' },
      { label: 'Video Labs', percentage: '72' },
      { label: 'Workshops', percentage: '60' },
      { label: 'Quizzes', percentage: '42' },
      { label: 'Projects', percentage: '82' },
      { label: 'Mentorship', percentage: '94' },
    ],
  },
  ar: {
    headline: 'استثمر في المعرفة\nوابنِ',
    headlineAccent: 'مستقبلك المهني',
    subtitle:
      'صُمّمت برامجنا التعليمية الرقمية لتقديم حلول تدريب تفاعلية ومتعددة الوسائط تواكب طموحات فريقك وأعمالك.',
    ctaLabel: 'تواصل معنا',
    primaryStatValue: '+50',
    primaryStatLabel: 'دورة مهنية متخصصة',
    secondaryStatValue: '+1M',
    secondaryStatLabel: 'طالب وطالبة',
    floatingStatValue: '175 ألف',
    floatingStatLabel: 'متعلم مستفيد',
    chartTitle: 'مؤشر التعلّم',
    chartScaleTop: '20 ألف',
    chartScaleMid: '10 آلاف',
    chartScaleLow: '1 ألف',
    heroAlt: 'طالب يحمل دفاتر تعليمية بابتسامة',
    editLocaleHint: 'التحرير المرئي مفعل · يتم حفظ النصوص والأرقام والصور للغة:',
    defaultBars: [
      { label: 'الأساسيات', percentage: '54' },
      { label: 'المعامل المرئية', percentage: '72' },
      { label: 'ورش العمل', percentage: '60' },
      { label: 'الاختبارات', percentage: '42' },
      { label: 'المشاريع', percentage: '82' },
      { label: 'الإرشاد', percentage: '94' },
    ],
  },
} as const

const BAR_TONE_CLASSES = [
  'bg-muted-foreground/20',
  'bg-gradient-to-t from-accent to-accent/70',
  'bg-muted-foreground/30',
  'bg-gradient-to-t from-primary/80 to-primary/50',
  'bg-gradient-to-t from-accent to-primary/70',
  'bg-gradient-to-t from-primary to-primary/75',
] as const

function parseBarPercentage(raw: string | null | undefined, fallback: number): number {
  if (typeof raw !== 'string' || !raw.trim()) return fallback
  const parsed = Number.parseFloat(raw)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(100, Math.max(15, parsed))
}

export const LearningHeroBlockComponent: React.FC<LearningHeroBlockComponentProps> = (props) => {
  const {
    id,
    blockId: rawBlockId,
    pageId = '',
    alternateBgColor = false,
    headline,
    headlineAccent,
    subtitle,
    ctaButton,
    primaryStatValue,
    primaryStatLabel,
    secondaryStatValue,
    secondaryStatLabel,
    heroImage,
    floatingStatValue,
    floatingStatLabel,
    showChartCard = true,
    chartTitle,
    chartScaleTop,
    chartScaleMid,
    chartScaleLow,
    chartBars,
  } = props

  const asaas = useAsaas()
  const isAr = asaas.i18n.isRtl || asaas.i18n.locale.startsWith('ar')
  const defaults = isAr ? DEFAULTS.ar : DEFAULTS.en
  const blockId = rawBlockId || id || ''
  const locale = asaas.i18n.locale
  const hasInlineTarget = Boolean(pageId && blockId)

  const resolvedHeadline = asaas.i18n.localizeText(headline) || defaults.headline
  const resolvedHeadlineAccent = asaas.i18n.localizeText(headlineAccent) || defaults.headlineAccent
  const resolvedSubtitle = asaas.i18n.localizeText(subtitle) || defaults.subtitle
  const resolvedPrimaryStatValue =
    asaas.i18n.localizeText(primaryStatValue) || defaults.primaryStatValue
  const resolvedPrimaryStatLabel =
    asaas.i18n.localizeText(primaryStatLabel) || defaults.primaryStatLabel
  const resolvedSecondaryStatValue =
    asaas.i18n.localizeText(secondaryStatValue) || defaults.secondaryStatValue
  const resolvedSecondaryStatLabel =
    asaas.i18n.localizeText(secondaryStatLabel) || defaults.secondaryStatLabel
  const resolvedFloatingStatValue =
    asaas.i18n.localizeText(floatingStatValue) || defaults.floatingStatValue
  const resolvedFloatingStatLabel =
    asaas.i18n.localizeText(floatingStatLabel) || defaults.floatingStatLabel
  const resolvedChartTitle = asaas.i18n.localizeText(chartTitle) || defaults.chartTitle
  const resolvedChartScaleTop = asaas.i18n.localizeText(chartScaleTop) || defaults.chartScaleTop
  const resolvedChartScaleMid = asaas.i18n.localizeText(chartScaleMid) || defaults.chartScaleMid
  const resolvedChartScaleLow = asaas.i18n.localizeText(chartScaleLow) || defaults.chartScaleLow

  const resolvedCta = resolveLink(ctaButton?.link, locale)
  const ctaHref = resolvedCta?.href || asaas.routing.urls.contact || '/contact'
  const ctaNewTab = Boolean(resolvedCta?.newTab)
  const resolvedCtaLabel = asaas.i18n.localizeText(ctaButton?.link?.label) || defaults.ctaLabel

  const hasCustomBars = Array.isArray(chartBars) && chartBars.length > 0
  const displayBars = hasCustomBars
    ? chartBars.map((bar, idx) => ({
        label:
          asaas.i18n.localizeText(bar?.label) ||
          defaults.defaultBars[idx % defaults.defaultBars.length]!.label,
        rawPercentage: bar?.percentage ?? defaults.defaultBars[idx % defaults.defaultBars.length]!.percentage,
        percentage: parseBarPercentage(
          bar?.percentage,
          Number.parseFloat(defaults.defaultBars[idx % defaults.defaultBars.length]!.percentage),
        ),
      }))
    : defaults.defaultBars.map((bar) => ({
        label: bar.label,
        rawPercentage: bar.percentage,
        percentage: parseBarPercentage(bar.percentage, 65),
      }))

  const editableImageValue = heroImage ?? { image: null, fit: 'cover' }

  return (
    <section
      dir={asaas.i18n.dir}
      data-testid="learning-hero-section"
      className={cn(
        'relative overflow-x-clip py-14 sm:py-20 lg:py-24',
        asaas.theme.sectionBg(alternateBgColor),
      )}
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {asaas.editor.isActive && (
          <div
            data-testid="learning-hero-edit-hint"
            className="mb-8 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1.5 text-xs font-medium text-primary"
          >
            <AsaasIcon name="Sparkles" className="h-3.5 w-3.5 shrink-0" />
            <span>{defaults.editLocaleHint}</span>
            <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold uppercase text-primary-foreground">
              {locale}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Start Column: Headline, Subtitle, CTA & Inline Metric Row */}
          <div className="lg:col-span-6 space-y-6 text-start">
            <h1 className="text-4xl font-extrabold leading-[1.12] tracking-tight text-foreground sm:text-5xl lg:text-[3.5rem]">
              <EditableText
                {...asaas.editor.editableProps(pageId, blockId, 'headline')}
                value={resolvedHeadline}
                multiline
                placeholder={defaults.headline}
              />
              <span className="mt-1 block text-accent">
                <EditableText
                  {...asaas.editor.editableProps(pageId, blockId, 'headlineAccent')}
                  value={resolvedHeadlineAccent}
                  placeholder={defaults.headlineAccent}
                />
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              <EditableText
                {...asaas.editor.editableProps(pageId, blockId, 'subtitle')}
                value={resolvedSubtitle}
                multiline
                placeholder={defaults.subtitle}
              />
            </p>

            <div className="flex flex-wrap items-center gap-6 pt-2 sm:gap-8 lg:gap-10">
              <AsaasButton
                {...resolveButtonFieldProps(ctaButton, {
                  variant: 'primary',
                  size: 'large',
                })}
                href={ctaHref}
                newTab={ctaNewTab}
                className="min-w-[140px] rounded-full px-8 shadow-lg shadow-primary/25"
                label={
                  hasInlineTarget ? (
                    <EditableText
                      {...asaas.editor.editableProps(pageId, blockId, 'ctaButton.link.label')}
                      value={resolvedCtaLabel}
                      placeholder={defaults.ctaLabel}
                      as="span"
                    />
                  ) : (
                    resolvedCtaLabel
                  )
                }
              />

              <div className="flex flex-wrap items-center gap-7 sm:gap-10">
                <div className="min-w-[104px]">
                  <div className="text-3xl font-extrabold tracking-tight text-foreground tabular-nums sm:text-4xl">
                    <EditableText
                      {...asaas.editor.editableProps(pageId, blockId, 'primaryStatValue')}
                      value={resolvedPrimaryStatValue}
                      placeholder={defaults.primaryStatValue}
                    />
                  </div>
                  <p className="mt-1 text-xs font-medium text-muted-foreground sm:text-sm">
                    <EditableText
                      {...asaas.editor.editableProps(pageId, blockId, 'primaryStatLabel')}
                      value={resolvedPrimaryStatLabel}
                      placeholder={defaults.primaryStatLabel}
                    />
                  </p>
                </div>

                <div className="min-w-[104px]">
                  <div className="text-3xl font-extrabold tracking-tight text-foreground tabular-nums sm:text-4xl">
                    <EditableText
                      {...asaas.editor.editableProps(pageId, blockId, 'secondaryStatValue')}
                      value={resolvedSecondaryStatValue}
                      placeholder={defaults.secondaryStatValue}
                    />
                  </div>
                  <p className="mt-1 text-xs font-medium text-muted-foreground sm:text-sm">
                    <EditableText
                      {...asaas.editor.editableProps(pageId, blockId, 'secondaryStatLabel')}
                      value={resolvedSecondaryStatLabel}
                      placeholder={defaults.secondaryStatLabel}
                    />
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* End Column: Architectural Halo Stage + Localized Editable Image + Floating Cards */}
          <div className="lg:col-span-6">
            <div className="relative mx-auto w-full max-w-[540px] pt-4 pb-6 sm:px-4">
              {/* Soft backdrop frame with concentric circles & corner orbs */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-4 end-0 start-6 rounded-[2.25rem] border border-primary/15 bg-primary/[0.06] dark:bg-primary/[0.12] sm:start-10"
              >
                {/* Concentric Halo Circles */}
                <div className="absolute inset-4 flex items-center justify-center">
                  <div className="h-[92%] w-[92%] rounded-full border border-primary/15 bg-primary/10" />
                </div>
                <div className="absolute inset-8 flex items-center justify-center">
                  <div className="h-[88%] w-[88%] rounded-full bg-gradient-to-br from-primary/25 via-primary/50 to-primary/75" />
                </div>

                {/* Decorative floating orbs at top-end */}
                <span className="absolute end-5 top-5 h-5 w-5 rounded-full bg-primary/80 shadow-md shadow-primary/30" />
                <span className="absolute end-12 top-4 h-2.5 w-2.5 rounded-full bg-primary/55" />
                <span className="absolute end-3 top-12 h-2 w-2 rounded-full bg-accent/70" />
              </div>

              {/* Hero Image — NO overflow-hidden on wrapper so camera trigger/popover stay visible */}
              <div className="relative z-10 ms-auto me-2 aspect-[4/5] w-[76%] max-w-[360px] rounded-[2rem]">
                <EditableImage
                  value={editableImageValue}
                  pageId={pageId}
                  blockId={blockId}
                  field="heroImage"
                  fitField="heroImage.fit"
                  locale={locale}
                  collection="page-media"
                  alt={defaults.heroAlt}
                  className="h-full w-full rounded-[2rem] object-cover object-top shadow-xl"
                  sizes="(min-width: 1024px) 360px, 82vw"
                />
              </div>

              {/* Floating Top-Start Metric Card (175K Assisted Students) */}
              <div
                data-testid="learning-hero-floating-stat"
                className="absolute start-0 top-10 z-20 flex max-w-[235px] items-center gap-3 rounded-2xl border border-border/80 bg-card/95 px-4 py-3 text-card-foreground shadow-xl backdrop-blur-md sm:top-14"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
                  <AsaasIcon name="Users" className="h-5 w-5" />
                </div>
                <div className="min-w-0 text-start">
                  <div className="text-lg font-extrabold leading-tight tracking-tight text-foreground tabular-nums">
                    <EditableText
                      {...asaas.editor.editableProps(pageId, blockId, 'floatingStatValue')}
                      value={resolvedFloatingStatValue}
                      placeholder={defaults.floatingStatValue}
                    />
                  </div>
                  <p className="text-xs font-medium text-muted-foreground">
                    <EditableText
                      {...asaas.editor.editableProps(pageId, blockId, 'floatingStatLabel')}
                      value={resolvedFloatingStatLabel}
                      placeholder={defaults.floatingStatLabel}
                    />
                  </p>
                </div>
              </div>

              {/* Floating Bottom-Start Chart Card (Learning Chart) */}
              {showChartCard !== false && (
                <div
                  data-testid="learning-hero-chart-card"
                  className="absolute start-0 bottom-0 z-20 w-[245px] rounded-2xl border border-border/80 bg-card/95 p-4 text-card-foreground shadow-xl backdrop-blur-md sm:bottom-2 sm:w-[275px]"
                >
                  <div className="mb-3 text-center text-sm font-bold text-foreground">
                    <EditableText
                      {...asaas.editor.editableProps(pageId, blockId, 'chartTitle')}
                      value={resolvedChartTitle}
                      placeholder={defaults.chartTitle}
                    />
                  </div>

                  <div className="flex items-end gap-3">
                    {/* Editable Y-Axis Scale */}
                    <div className="flex h-24 shrink-0 flex-col justify-between text-[10px] font-medium text-muted-foreground tabular-nums">
                      <EditableText
                        {...asaas.editor.editableProps(pageId, blockId, 'chartScaleTop')}
                        value={resolvedChartScaleTop}
                        placeholder={defaults.chartScaleTop}
                      />
                      <EditableText
                        {...asaas.editor.editableProps(pageId, blockId, 'chartScaleMid')}
                        value={resolvedChartScaleMid}
                        placeholder={defaults.chartScaleMid}
                      />
                      <EditableText
                        {...asaas.editor.editableProps(pageId, blockId, 'chartScaleLow')}
                        value={resolvedChartScaleLow}
                        placeholder={defaults.chartScaleLow}
                      />
                    </div>

                    {/* Multi-Bar Chart Columns */}
                    <div
                      className="flex flex-1 items-end justify-between gap-2 h-24 pt-1"
                      role="img"
                      aria-label={resolvedChartTitle}
                    >
                      {displayBars.map((bar, idx) => (
                        <div
                          key={`${bar.label}-${idx}`}
                          className="flex flex-1 flex-col items-center justify-end h-full gap-1"
                          title={`${bar.label}: ${bar.percentage}%`}
                        >
                          <div className="relative flex w-full flex-1 items-end justify-center">
                            <div
                              className={cn(
                                'w-3 rounded-t-full transition-all duration-300 sm:w-3.5',
                                BAR_TONE_CLASSES[idx % BAR_TONE_CLASSES.length],
                              )}
                              style={{ height: `${bar.percentage}%` }}
                              aria-label={`${bar.label}: ${bar.percentage}%`}
                            />
                          </div>
                          {asaas.editor.isActive && hasInlineTarget && hasCustomBars && (
                            <span className="text-[10px] font-medium text-muted-foreground">
                              <EditableText
                                {...asaas.editor.editableProps(
                                  pageId,
                                  blockId,
                                  `chartBars.${idx}.percentage`,
                                )}
                                value={bar.rawPercentage ?? ''}
                                placeholder="65"
                              />
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
