'use client'

import React, { useState, useMemo, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useLocale } from '../../utils/useLocale'
import { toast } from 'sonner'
import { AlertCircle, BellRing, Check, CheckCircle2, Info, Loader2 } from 'lucide-react'
import { subscribeToNewsletter } from '../../actions/newsletters/subscribeToNewsletter.action'
import { getNewsletterCategories } from '../../actions/newsletters/getNewsletterCategories.action'
import type { NewsletterCategoryOption } from '../../types'

export type SubscriptionFormProps = {
  className?: string
  locale?: string
  enableNameField?: boolean
  enableCategorySelection?: boolean
  /** Optional pre-configured categories (IDs or populated category docs) to assign on signup */
  defaultCategories?: Array<string | { id: string; title?: string; slug?: string }>
  /** Optional explicit categories list (skips server fetch when provided) */
  availableCategories?: NewsletterCategoryOption[]
  namePlaceholder?: string
  emailPlaceholder?: string
  buttonText?: string
  successMessage?: string
}

function normalizeIds(
  raw?: Array<string | { id: string; title?: string; slug?: string }>,
): string[] {
  if (!Array.isArray(raw)) return []
  const ids: string[] = []
  for (const item of raw) {
    const id = typeof item === 'string' ? item.trim() : item?.id ? String(item.id).trim() : ''
    if (id && !ids.includes(id)) ids.push(id)
  }
  return ids
}

export const SubscriptionForm: React.FC<SubscriptionFormProps> = ({
  className = '',
  locale,
  enableNameField = false,
  enableCategorySelection = false,
  defaultCategories,
  availableCategories,
  namePlaceholder: propNamePlaceholder,
  emailPlaceholder: propEmailPlaceholder,
  buttonText: propButtonText,
  successMessage: propSuccessMessage,
}) => {
  const [isLoading, setIsLoading] = useState(false)
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'info' | 'error'
    message: string
  } | null>(null)
  const [categories, setCategories] = useState<NewsletterCategoryOption[]>(
    availableCategories ?? [],
  )
  const initialCategoryIds = useMemo(
    () => normalizeIds(defaultCategories),
    [defaultCategories],
  )
  const [selectedCategories, setSelectedCategories] = useState<string[]>(() =>
    enableCategorySelection ? [] : initialCategoryIds,
  )
  const { t = (k: string, d?: string) => d || k, dir = 'ltr' } = useLocale(locale)

  useEffect(() => {
    setSelectedCategories(enableCategorySelection ? [] : initialCategoryIds)
  }, [enableCategorySelection, initialCategoryIds])

  useEffect(() => {
    if (availableCategories) {
      setCategories(availableCategories)
      return
    }
    if (!enableCategorySelection) {
      return
    }
    let mounted = true
    getNewsletterCategories()
      .then((list) => {
        if (mounted && Array.isArray(list)) {
          setCategories(list)
        }
      })
      .catch(() => {
        // Gracefully fall back to no selectable categories
      })
    return () => {
      mounted = false
    }
  }, [enableCategorySelection, availableCategories])

  // Memoize schema to avoid recreation on each render
  const subscriptionSchema = useMemo(
    () =>
      z.object({
        name: z.string().max(128).optional(),
        email: z
          .string()
          .min(1, t('subscriptionBlock.emailRequired', 'Email is required'))
          .email(t('subscriptionBlock.invalidEmail', 'Please enter a valid email address')),
      }),
    [t],
  )

  type SubscriptionFormData = z.infer<typeof subscriptionSchema>

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SubscriptionFormData>({
    resolver: zodResolver(subscriptionSchema),
  })

  const toggleCategory = (categoryId: string) => {
    setSelectedCategories((prev) =>
      prev.includes(categoryId)
        ? prev.filter((id) => id !== categoryId)
        : [...prev, categoryId],
    )
  }

  const onSubmit = async (data: SubscriptionFormData) => {
    setIsLoading(true)
    setFeedback(null)
    try {
      const categoriesToSubmit =
        enableCategorySelection && categories.length > 0
          ? selectedCategories
          : initialCategoryIds

      const res = await subscribeToNewsletter({
        email: data.email,
        name: enableNameField ? data.name?.trim() || undefined : undefined,
        categories: categoriesToSubmit.length > 0 ? categoriesToSubmit : undefined,
      })

      if (res.status === 'already_subscribed' || res.alreadySubscribed) {
        const msg = t(
          'subscriptionBlock.alreadySubscribed',
          res.message || 'You are already subscribed with this email address.',
        )
        toast.info(msg)
        setFeedback({ type: 'info', message: msg })
      } else if (res.status === 'updated') {
        const msg = t(
          'subscriptionBlock.preferencesUpdated',
          res.message || 'Your newsletter subscription preferences have been updated!',
        )
        toast.success(msg)
        setFeedback({ type: 'success', message: msg })
        reset()
        setSelectedCategories(enableCategorySelection ? [] : initialCategoryIds)
      } else if (res.status === 'success') {
        const msg =
          propSuccessMessage ||
          t('subscriptionBlock.successMessage', 'Thank you for subscribing!')
        toast.success(msg)
        setFeedback({ type: 'success', message: msg })
        reset()
        setSelectedCategories(enableCategorySelection ? [] : initialCategoryIds)
      } else {
        const msg = res.message || t('subscriptionBlock.errorMessage', 'Failed to subscribe')
        toast.error(msg)
        setFeedback({ type: 'error', message: msg })
      }
    } catch {
      const msg = t('subscriptionBlock.errorMessage', 'Failed to subscribe')
      toast.error(msg)
      setFeedback({ type: 'error', message: msg })
    } finally {
      setIsLoading(false)
    }
  }

  const namePlaceholder =
    propNamePlaceholder ||
    (t('subscriptionBlock.namePlaceholder') !== 'subscriptionBlock.namePlaceholder'
      ? t('subscriptionBlock.namePlaceholder')
      : 'Your name (optional)')

  const emailPlaceholder =
    propEmailPlaceholder ||
    (t('subscriptionBlock.emailPlaceholder') !== 'subscriptionBlock.emailPlaceholder'
      ? t('subscriptionBlock.emailPlaceholder')
      : t('subscriptionBlock.email', 'Enter your email'))

  const buttonText =
    propButtonText ||
    (t('subscriptionBlock.buttonText') !== 'subscriptionBlock.buttonText'
      ? t('subscriptionBlock.buttonText')
      : t('subscriptionBlock.submitLabel', 'Subscribe'))

  const showCategoryOptions = enableCategorySelection && categories.length > 0

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className={`w-full max-w-md sm:max-w-lg mx-auto ${className}`}
      dir={dir}
    >
      <div className="flex flex-col gap-3">
        {enableNameField && (
          <div className="relative w-full">
            <label htmlFor="subscription-name" className="sr-only">
              {namePlaceholder}
            </label>
            <input
              id="subscription-name"
              type="text"
              placeholder={namePlaceholder}
              {...register('name')}
              disabled={isLoading}
              className="h-9 w-full min-w-0 rounded-lg border border-border bg-background px-3 py-1 text-start text-base text-foreground transition-all outline-none md:text-sm placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-muted/50"
            />
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 items-stretch">
          <div className="relative flex-1">
            <label htmlFor="subscription-email" className="sr-only">
              {emailPlaceholder}
            </label>
            <input
              id="subscription-email"
              type="email"
              placeholder={emailPlaceholder}
              {...register('email')}
              disabled={isLoading}
              className="h-9 w-full min-w-0 rounded-lg border border-border bg-background px-3 py-1 text-start text-base text-foreground transition-all outline-none md:text-sm placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-muted/50"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex items-center justify-center rounded-lg text-sm font-semibold h-9 px-4 bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 shadow-sm active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>{t('subscriptionBlock.submitting', 'Subscribing...')}</span>
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <BellRing className="w-4 h-4 shrink-0" />
                <span>{buttonText}</span>
              </span>
            )}
          </button>
        </div>
        {errors.email && (
          <p className="text-sm text-destructive font-medium px-2 text-start">
            {errors.email.message}
          </p>
        )}
        {showCategoryOptions && (
          <div className="rounded-lg border border-border bg-card p-3 text-start">
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              {t(
                'subscriptionBlock.categoriesLabel',
                'Select topics you are interested in (optional)',
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const isSelected = selectedCategories.includes(cat.id)
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleCategory(cat.id)}
                    disabled={isLoading}
                    aria-pressed={isSelected}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-all cursor-pointer disabled:opacity-50 ${
                      isSelected
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-background text-foreground hover:border-primary/40'
                    }`}
                  >
                    <span
                      className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-sm border ${
                        isSelected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background'
                      }`}
                    >
                      {isSelected && <Check className="h-2.5 w-2.5" />}
                    </span>
                    {cat.color && (
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                    )}
                    <span>{cat.title}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
        {feedback && (
          <div
            role="status"
            aria-live="polite"
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium text-start ${
              feedback.type === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : feedback.type === 'info'
                  ? 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                  : 'border-destructive/30 bg-destructive/10 text-destructive'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : feedback.type === 'info' ? (
              <Info className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}
      </div>
    </form>
  )
}

export default SubscriptionForm
