'use client'

import React, { useState, useMemo } from 'react'
import { Check, CheckCircle2, AlertCircle, Loader2, MailX } from 'lucide-react'
import { useLocale } from '../../utils/useLocale'
import { unsubscribeFromNewsletter } from '../../actions/newsletters/unsubscribeFromNewsletter.action'
import type { NewsletterCategoryOption } from '../../types'

export type UnsubscribeStatus =
  | 'success'
  | 'preferences_updated'
  | 'already_unsubscribed'
  | 'select_categories'
  | 'invalid_params'
  | 'not_found'
  | 'invalid_token'
  | 'error'

export interface UnsubscribeViewProps {
  status: UnsubscribeStatus
  q?: string
  email?: string
  newsletterId?: string
  availableCategories?: NewsletterCategoryOption[]
  subscribedCategoryIds?: string[]
  newsletterCategoryIds?: string[]
}

export const UnsubscribeView: React.FC<UnsubscribeViewProps> = ({
  status: initialStatus,
  q = '',
  email = '',
  newsletterId = '',
  availableCategories = [],
  subscribedCategoryIds = [],
  newsletterCategoryIds = [],
}) => {
  const { t, dir } = useLocale()
  const [status, setStatus] = useState<UnsubscribeStatus>(initialStatus)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const initialSelectedToUnsubscribe = useMemo(() => {
    const subscribedSet = new Set(subscribedCategoryIds)
    return newsletterCategoryIds.filter((id) => subscribedSet.has(id))
  }, [subscribedCategoryIds, newsletterCategoryIds])

  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>(
    initialSelectedToUnsubscribe,
  )

  const subscribedSet = useMemo(() => new Set(subscribedCategoryIds), [subscribedCategoryIds])
  const newsletterSet = useMemo(() => new Set(newsletterCategoryIds), [newsletterCategoryIds])

  const toggleCategory = (id: string) => {
    if (!subscribedSet.has(id)) return
    setErrorMsg(null)
    setSelectedCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const handleUnsubscribeSelected = async (e: React.FormEvent) => {
    e.preventDefault()
    if (selectedCategoryIds.length === 0) {
      setErrorMsg(
        t(
          'unsubscribe.selectAtLeastOne',
          'Please select at least one category to unsubscribe from, or unsubscribe from all newsletters.',
        ),
      )
      return
    }

    setIsSubmitting(true)
    setErrorMsg(null)
    try {
      const res = await unsubscribeFromNewsletter({
        q,
        email,
        newsletterId,
        categoryIds: selectedCategoryIds,
        unsubscribeAll: false,
      })

      if (!res.success) {
        setErrorMsg(res.message)
        return
      }

      setStatus(res.status === 'unsubscribed_all' ? 'success' : 'preferences_updated')
    } catch {
      setErrorMsg(
        t(
          'unsubscribe.errorMessage',
          'An error occurred while processing your request. Please try again later.',
        ),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleUnsubscribeAll = async () => {
    setIsSubmitting(true)
    setErrorMsg(null)
    try {
      const res = await unsubscribeFromNewsletter({
        q,
        email,
        newsletterId,
        unsubscribeAll: true,
      })

      if (!res.success) {
        setErrorMsg(res.message)
        return
      }

      setStatus('success')
    } catch {
      setErrorMsg(
        t(
          'unsubscribe.errorMessage',
          'An error occurred while processing your request. Please try again later.',
        ),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (status === 'success') {
    return (
      <div
        dir={dir}
        className="flex flex-col items-center justify-center min-h-[60vh] p-4 text-center"
      >
        <CheckCircle2 className="w-12 h-12 text-primary mb-4" />
        <h1 className="text-3xl font-bold text-primary mb-4">
          {t('unsubscribe.successTitle', 'Unsubscribed Successfully')}
        </h1>
        <p className="text-muted-foreground max-w-md">
          {t(
            'unsubscribe.successMessage',
            'You have been successfully removed from our mailing list.',
          )}
        </p>
      </div>
    )
  }

  if (status === 'preferences_updated') {
    return (
      <div
        dir={dir}
        className="flex flex-col items-center justify-center min-h-[60vh] p-4 text-center"
      >
        <CheckCircle2 className="w-12 h-12 text-primary mb-4" />
        <h1 className="text-3xl font-bold text-primary mb-4">
          {t('unsubscribe.preferencesUpdatedTitle', 'Preferences Updated')}
        </h1>
        <p className="text-muted-foreground max-w-md">
          {t(
            'unsubscribe.preferencesUpdatedMessage',
            'You have been unsubscribed from the selected categories. You will continue receiving updates for your remaining subscribed categories.',
          )}
        </p>
      </div>
    )
  }

  if (status === 'already_unsubscribed') {
    return (
      <div
        dir={dir}
        className="flex flex-col items-center justify-center min-h-[60vh] p-4 text-center"
      >
        <MailX className="w-12 h-12 text-muted-foreground mb-4" />
        <h1 className="text-3xl font-bold text-foreground mb-4">
          {t('unsubscribe.alreadyUnsubscribedTitle', 'Already Unsubscribed')}
        </h1>
        <p className="text-muted-foreground max-w-md">
          {t(
            'unsubscribe.alreadyUnsubscribedMessage',
            'This email address is already unsubscribed from all newsletters.',
          )}
        </p>
      </div>
    )
  }

  if (status === 'select_categories') {
    const hasSubscribedCategories = subscribedCategoryIds.length > 0

    return (
      <div
        dir={dir}
        className="flex flex-col items-center justify-center min-h-[60vh] p-4 py-12"
      >
        <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 md:p-8 shadow-sm">
          <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-2 text-start">
            {t('unsubscribe.manageTitle', 'Manage Your Newsletter Subscription')}
          </h1>
          <p className="text-sm text-muted-foreground mb-6 text-start">
            {t('unsubscribe.manageSubtitle', 'Select the categories you want to unsubscribe from for')}{' '}
            <span className="font-semibold text-foreground">{email}</span>
          </p>

          {!hasSubscribedCategories && (
            <div className="mb-5 rounded-lg border border-border bg-background p-3 text-sm text-muted-foreground text-start">
              {t(
                'unsubscribe.generalListNotice',
                'You are currently subscribed to our general newsletter without specific category filters.',
              )}
            </div>
          )}

          <form onSubmit={handleUnsubscribeSelected} className="space-y-4">
            <div className="space-y-2.5">
              {availableCategories.map((cat) => {
                const isSubscribed = subscribedSet.has(cat.id)
                const isChecked = selectedCategoryIds.includes(cat.id)
                const isFromCurrentNewsletter = newsletterSet.has(cat.id)

                return (
                  <label
                    key={cat.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-all ${
                      isSubscribed
                        ? isChecked
                          ? 'border-primary bg-primary/5 cursor-pointer'
                          : 'border-border bg-background hover:border-primary/40 cursor-pointer'
                        : 'border-border/60 bg-muted/30 opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={!isSubscribed || isSubmitting}
                        onChange={() => toggleCategory(cat.id)}
                        className="sr-only"
                      />
                      <span
                        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                          isChecked
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background'
                        }`}
                      >
                        {isChecked && <Check className="h-3.5 w-3.5" />}
                      </span>
                      {cat.color && (
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                      )}
                      <span className="font-medium text-sm text-foreground truncate">
                        {cat.title}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isFromCurrentNewsletter && (
                        <span className="rounded-full border border-accent/20 bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-accent">
                          {t('unsubscribe.fromThisNewsletterBadge', 'This email')}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          isSubscribed
                            ? 'border border-primary/20 bg-primary/10 text-primary'
                            : 'border border-border bg-muted text-muted-foreground'
                        }`}
                      >
                        {isSubscribed
                          ? t('unsubscribe.subscribedBadge', 'Subscribed')
                          : t('unsubscribe.notSubscribedBadge', 'Not subscribed')}
                      </span>
                    </div>
                  </label>
                )
              })}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive text-start"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              {hasSubscribedCategories && (
                <button
                  type="submit"
                  disabled={isSubmitting || selectedCategoryIds.length === 0}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-all cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {isSubmitting
                      ? t('unsubscribe.processing', 'Updating...')
                      : t('unsubscribe.unsubscribeSelectedButton', 'Unsubscribe from Selected')}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={handleUnsubscribeAll}
                disabled={isSubmitting}
                className={`${hasSubscribedCategories ? '' : 'w-full'} inline-flex items-center justify-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm font-semibold text-destructive hover:bg-destructive/15 disabled:opacity-50 transition-all cursor-pointer`}
              >
                {isSubmitting && !hasSubscribedCategories && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                <span>
                  {t('unsubscribe.unsubscribeAllButton', 'Unsubscribe from All Newsletters')}
                </span>
              </button>
            </div>
          </form>
        </div>
      </div>
    )
  }

  const errorMessages: Record<string, string> = {
    invalid_params: t('unsubscribe.invalidParams', 'Missing required parameters.'),
    not_found: t('unsubscribe.notFound', 'Subscriber not found or already unsubscribed.'),
    invalid_token: t('unsubscribe.invalidToken', 'Security verification failed.'),
    error: t(
      'unsubscribe.errorMessage',
      'An error occurred while processing your request. Please try again later.',
    ),
  }

  return (
    <div
      dir={dir}
      className="flex flex-col items-center justify-center min-h-[60vh] p-4 text-center"
    >
      <h1 className="text-3xl font-bold text-destructive mb-4">
        {status === 'error'
          ? t('unsubscribe.errorTitle', 'Error')
          : t('unsubscribe.invalidTitle', 'Invalid Request')}
      </h1>
      <p className="text-muted-foreground">{errorMessages[status] || errorMessages.error}</p>
    </div>
  )
}

export default UnsubscribeView
