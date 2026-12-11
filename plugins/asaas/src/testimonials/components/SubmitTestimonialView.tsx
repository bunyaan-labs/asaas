'use client'

import React from 'react'
import Link from 'next/link'
import {
  Quote,
  Info,
  CheckCircle2,
  AlertTriangle,
  MessageSquareHeart,
  Home,
} from 'lucide-react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { TestimonialForm } from './TestimonialForm'

export interface SubmitTestimonialViewProps {
  code?: string
  initialFirstName?: string
  invitationMessage?: string
  isCodeInvalid?: boolean
  isAlreadySubmitted?: boolean
  className?: string
}

export const SubmitTestimonialView: React.FC<SubmitTestimonialViewProps> = ({
  code = '',
  initialFirstName = '',
  invitationMessage = '',
  isCodeInvalid = false,
  isAlreadySubmitted = false,
  className = '',
}) => {
  const { dir, t } = useLocale()

  return (
    <div className={`w-full max-w-2xl mx-auto px-4 py-8 sm:py-14 ${className}`} dir={dir}>
      {/* Header Section */}
      <div className="text-center mb-8 flex flex-col items-center">
        <div className="size-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4 shadow-sm border border-primary/20">
          <Quote className="size-7" />
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-accent/10 text-accent border border-accent/20 mb-3">
          <MessageSquareHeart className="size-3.5" />
          <span>{t('testimonials.eyebrow')}</span>
        </span>

        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-foreground mb-3 tracking-tight">
          {t('testimonials.pageTitle')}
        </h1>

        <p className="text-sm sm:text-base text-muted-foreground max-w-md mx-auto leading-relaxed">
          {t('testimonials.pageSubtitle')}
        </p>
      </div>

      {/* Case 1: Missing invitation code */}
      {!code && (
        <div className="flex items-start gap-3.5 p-5 rounded-2xl border border-amber-500/30 bg-amber-500/10 text-foreground">
          <div className="size-8 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
            <Info className="size-4.5" />
          </div>
          <div className="flex-1 text-sm space-y-1">
            <p className="font-bold text-base text-foreground">
              {t('testimonials.missingCodeTitle')}
            </p>
            <p className="text-muted-foreground leading-relaxed">
              {t('testimonials.missingCodeMessage')}
            </p>
          </div>
        </div>
      )}

      {/* Case 2: Invalid or expired invitation code */}
      {code && isCodeInvalid && (
        <div className="flex items-start gap-3.5 p-5 rounded-2xl border border-destructive/30 bg-destructive/10 text-foreground">
          <div className="size-8 rounded-lg bg-destructive/20 text-destructive flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle className="size-4.5" />
          </div>
          <div className="flex-1 text-sm space-y-1">
            <p className="font-bold text-base text-foreground">
              {t('testimonials.invalidCodeTitle')}
            </p>
            <p className="text-muted-foreground leading-relaxed">
              {t('testimonials.invalidCodeMessage')}
            </p>
          </div>
        </div>
      )}

      {/* Case 3: Already submitted */}
      {code && isAlreadySubmitted && (
        <div className="flex flex-col items-center justify-center text-center p-8 sm:p-10 rounded-2xl border border-border bg-card shadow-sm">
          <div className="size-16 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-5 border border-emerald-500/20">
            <CheckCircle2 className="size-8" />
          </div>
          <h2 className="text-2xl font-bold text-foreground mb-2">
            {t('testimonials.alreadySubmittedTitle')}
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground max-w-md mx-auto mb-6 leading-relaxed">
            {t('testimonials.alreadySubmittedMessage')}
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 transition-all shadow-xs"
          >
            <Home className="size-4" />
            <span>{t('testimonials.returnHome')}</span>
          </Link>
        </div>
      )}

      {/* Case 4: Active submission form */}
      {code && !isCodeInvalid && !isAlreadySubmitted && (
        <div className="rounded-2xl border border-border bg-card text-card-foreground p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-2 mb-6 pb-4 border-b border-border">
            <MessageSquareHeart className="size-5 text-primary" />
            <span className="font-semibold text-sm text-foreground uppercase tracking-wider">
              {t('testimonials.feedbackFormTitle')}
            </span>
          </div>

          <TestimonialForm
            uniqueCode={code}
            initialFirstName={initialFirstName}
            invitationMessage={invitationMessage}
          />
        </div>
      )}
    </div>
  )
}

export default SubmitTestimonialView

