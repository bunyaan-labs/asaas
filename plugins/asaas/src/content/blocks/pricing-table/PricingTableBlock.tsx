'use client'

import React, { useState } from 'react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useTheme } from '@/theme/providers/Theme.provider'
import { resolveButtonFieldProps, resolveLink } from '@/core'
import { AsaasButton } from '@/ui'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { Check, X, Sparkles } from 'lucide-react'

export interface PricingFeature {
  id?: string
  text?: string
  included?: boolean
}

export interface PricingTier {
  id?: string
  name?: string
  badge?: string
  isPopular?: boolean
  monthlyPrice?: string
  annualPrice?: string
  period?: string
  description?: string
  button?: any
  features?: PricingFeature[]
}

export interface PricingTableBlockProps {
  id?: string
  pageId?: string
  alternateBgColor?: boolean
  badge?: string
  title?: string
  subtitle?: string
  billingToggleEnabled?: boolean
  annualDiscountBadge?: string
  tiers?: PricingTier[]
}

export const PricingTableBlock: React.FC<PricingTableBlockProps> = (props) => {
  const {
    id,
    pageId: rawPageId,
    alternateBgColor = false,
    badge,
    title,
    subtitle,
    billingToggleEnabled = true,
    annualDiscountBadge = 'Save 20%',
    tiers = [],
  } = props

  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly')
  const { dir, locale } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()
  const pageId = rawPageId || (props as any).pageId || ''
  const blockId = id || (props as any).id || ''

  const safeTiers = (tiers || []).filter(Boolean)

  if (!safeTiers.length && !(canEdit && editModeActive)) return null

  const gridColsClass =
    safeTiers.length === 1
      ? 'max-w-md mx-auto grid-cols-1'
      : safeTiers.length === 2
      ? 'max-w-4xl mx-auto grid-cols-1 md:grid-cols-2'
      : safeTiers.length === 3
      ? 'max-w-7xl mx-auto grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
      : 'max-w-7xl mx-auto grid-cols-1 md:grid-cols-2 lg:grid-cols-4'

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
          <div className="mx-auto mb-10 max-w-3xl space-y-4 text-center sm:mb-12">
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
                    placeholder="Transparent Pricing"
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
                  placeholder="Flexible plans for every team"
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
                  placeholder="Choose the plan that fits your current requirements and upgrade seamlessly as you scale."
                />
              </p>
            )}
          </div>
        )}

        {/* Billing Cycle Switch (Monthly / Annually) */}
        {billingToggleEnabled && (
          <div className="mb-12 flex items-center justify-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`rounded-full px-5 py-2 text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                  billingCycle === 'monthly'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('annual')}
                className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                  billingCycle === 'annual'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <span>Annually</span>
                {annualDiscountBadge && (
                  <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[10px] font-bold text-accent border border-accent/30">
                    <EditableText
                      value={annualDiscountBadge}
                      pageId={pageId}
                      blockId={blockId}
                      field="annualDiscountBadge"
                      locale={locale}
                      placeholder="Save 20%"
                    />
                  </span>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Tiers Grid */}
        <div className={`grid gap-8 items-stretch ${gridColsClass}`}>
          {safeTiers.map((tier, tIdx) => {
            const isPopular = Boolean(tier.isPopular)
            const activePrice =
              billingCycle === 'annual' && tier.annualPrice
                ? tier.annualPrice
                : tier.monthlyPrice || '$0'
            const buttonResolved = resolveLink(tier.button?.link)
            const features = (tier.features || []).filter(Boolean)

            return (
              <div
                key={tIdx}
                className={`relative flex flex-col justify-between rounded-3xl p-6 sm:p-8 transition-all duration-300 ${
                  isPopular
                    ? 'border-2 border-accent bg-card shadow-2xl lg:-translate-y-2 z-10 ring-1 ring-accent/30'
                    : 'border border-border/80 bg-card shadow-sm hover:shadow-xl hover:border-accent/40'
                }`}
              >
                {/* Popular Pill Tag on top */}
                {isPopular && (
                  <div className="absolute -top-3.5 start-1/2 -translate-x-1/2 rtl:translate-x-1/2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-accent px-4 py-1 text-xs font-black uppercase tracking-wider text-accent-foreground shadow-md">
                      <Sparkles className="h-3 w-3" />
                      {pageId && blockId ? (
                        <EditableText
                          value={tier.badge ?? ''}
                          pageId={pageId}
                          blockId={blockId}
                          field={`tiers.${tIdx}.badge`}
                          locale={locale}
                          placeholder="Most Popular"
                          as="span"
                        />
                      ) : (
                        tier.badge || 'Most Popular'
                      )}
                    </span>
                  </div>
                )}

                <div>
                  {/* Tier Header */}
                  <div className="space-y-2 pb-6 border-b border-border/60">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xl font-bold text-foreground">
                        <EditableText
                          value={tier.name}
                          pageId={pageId}
                          blockId={blockId}
                          field={`tiers.${tIdx}.name`}
                          locale={locale}
                          placeholder="Plan Name"
                        />
                      </h3>
                      {!isPopular && ((canEdit && editModeActive) || tier.badge) && (
                        <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground border border-border">
                          <EditableText
                            value={tier.badge}
                            pageId={pageId}
                            blockId={blockId}
                            field={`tiers.${tIdx}.badge`}
                            locale={locale}
                            placeholder="Basic"
                          />
                        </span>
                      )}
                    </div>

                    {((canEdit && editModeActive) || tier.description) && (
                      <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                        <EditableText
                          value={tier.description}
                          pageId={pageId}
                          blockId={blockId}
                          field={`tiers.${tIdx}.description`}
                          locale={locale}
                          multiline
                          placeholder="Ideal for growing teams and startups looking to expand."
                        />
                      </p>
                    )}
                  </div>

                  {/* Price Section */}
                  <div className="py-6 flex items-baseline gap-1.5">
                    <span className="text-4xl sm:text-5xl font-black text-foreground tracking-tight">
                      <EditableText
                        value={activePrice}
                        pageId={pageId}
                        blockId={blockId}
                        field={
                          billingCycle === 'annual' && tier.annualPrice
                            ? `tiers.${tIdx}.annualPrice`
                            : `tiers.${tIdx}.monthlyPrice`
                        }
                        locale={locale}
                        placeholder="$29"
                      />
                    </span>
                    <span className="text-sm font-medium text-muted-foreground">
                      <EditableText
                        value={tier.period}
                        pageId={pageId}
                        blockId={blockId}
                        field={`tiers.${tIdx}.period`}
                        locale={locale}
                        placeholder="/ month"
                      />
                    </span>
                  </div>

                  {/* Features List */}
                  <ul className="space-y-3.5 pb-8 pt-2">
                    {features.map((feat, fIdx) => {
                      const isIncluded = feat.included !== false
                      return (
                        <li key={fIdx} className="flex items-start gap-3 text-xs sm:text-sm">
                          {isIncluded ? (
                            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </span>
                          ) : (
                            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground/50">
                              <X className="h-3 w-3" />
                            </span>
                          )}
                          <span
                            className={
                              isIncluded
                                ? 'text-foreground'
                                : 'text-muted-foreground line-through opacity-70'
                            }
                          >
                            <EditableText
                              value={feat.text}
                              pageId={pageId}
                              blockId={blockId}
                              field={`tiers.${tIdx}.features.${fIdx}.text`}
                              locale={locale}
                              placeholder="Feature description"
                            />
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                </div>

                {/* Call To Action Button */}
                <div className="pt-4 border-t border-border/50">
                  {buttonResolved?.href ? (
                    <AsaasButton
                      href={buttonResolved.href}
                      newTab={buttonResolved.newTab}
                      {...resolveButtonFieldProps(tier.button, {
                        variant: isPopular ? 'primary' : 'outline',
                        size: 'large',
                      })}
                      className="w-full justify-center"
                      label={
                        pageId && blockId ? (
                          <EditableText
                            value={tier.button?.link?.label ?? ''}
                            pageId={pageId}
                            blockId={blockId}
                            field={`tiers.${tIdx}.button.link.label`}
                            locale={locale}
                            placeholder={isPopular ? 'Get Started' : 'Choose Plan'}
                            as="span"
                          />
                        ) : (
                          tier.button?.link?.label || (isPopular ? 'Get Started' : 'Choose Plan')
                        )
                      }
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1.5">
                      <AsaasButton
                        {...resolveButtonFieldProps(tier.button, {
                          variant: isPopular ? 'primary' : 'outline',
                          size: 'large',
                        })}
                        type="button"
                        onClick={() => {}}
                        className="w-full justify-center"
                        label={tier.button?.link?.label || (isPopular ? 'Get Started' : 'Choose Plan')}
                      />
                      {canEdit && editModeActive && pageId && blockId && (
                        <EditableText
                          value={tier.button?.link?.label ?? ''}
                          pageId={pageId}
                          blockId={blockId}
                          field={`tiers.${tIdx}.button.link.label`}
                          locale={locale}
                          placeholder={isPopular ? 'Get Started' : 'Choose Plan'}
                          as="span"
                          className="text-xs text-muted-foreground"
                        />
                      )}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
