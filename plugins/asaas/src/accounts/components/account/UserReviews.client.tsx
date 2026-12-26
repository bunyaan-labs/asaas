'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageSquare,
  ShoppingBag,
  Star,
  Trash2,
  XCircle,
} from 'lucide-react'
import { cn } from '@/core'
import { useOptionalPageUrls } from '@/core/hooks/usePageUrls'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { AsaasButton } from '@/ui'
import { deleteUserReviewAction } from '@/accounts/actions/deleteUserReview.action'

export interface UserReviewItem {
  id: string
  title?: string | null
  body?: string | null
  score?: number | null
  status?: 'pending' | 'approved' | 'rejected' | string | null
  repliesCount?: number | null
  targetCollection: string
  targetDoc: string
  targetTitle?: string | null
  targetUrl?: string | null
  createdAt?: string | null
}

export interface UserReviewsClientProps {
  initialReviews: UserReviewItem[]
  title?: string | null
  subtitle?: string | null
  showStats?: boolean
  showTargetLinks?: boolean
  allowDelete?: boolean
}

type ReviewStatusFilter = 'all' | 'approved' | 'pending'

function formatReviewDate(iso?: string | null, locale: string = 'en'): string {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleDateString(locale.startsWith('ar') ? 'ar-SA' : 'en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  } catch {
    return ''
  }
}

export const UserReviewsClient: React.FC<UserReviewsClientProps> = ({
  initialReviews,
  title,
  subtitle,
  showStats = true,
  showTargetLinks = true,
  allowDelete = true,
}) => {
  const { locale, dir, t } = useLocale()
  const pageUrls = useOptionalPageUrls()
  const isRtl = dir === 'rtl'
  const isAr = locale?.startsWith('ar')

  const [reviews, setReviews] = useState<UserReviewItem[]>(initialReviews)
  const [filter, setFilter] = useState<ReviewStatusFilter>('all')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const accountHref = pageUrls?.account || '/my-account'
  const productsHref = pageUrls?.products || '/products'
  const servicesHref = pageUrls?.services || '/services'

  const stats = useMemo(() => {
    const total = reviews.length
    const rated = reviews.filter((r) => typeof r.score === 'number' && r.score > 0)
    const average =
      rated.length > 0
        ? (rated.reduce((sum, r) => sum + Number(r.score || 0), 0) / rated.length).toFixed(1)
        : '—'
    const approved = reviews.filter((r) => !r.status || r.status === 'approved').length
    const pending = reviews.filter((r) => r.status === 'pending').length
    return { total, average, approved, pending }
  }, [reviews])

  const filteredReviews = useMemo(() => {
    if (filter === 'all') return reviews
    if (filter === 'approved') {
      return reviews.filter((r) => !r.status || r.status === 'approved')
    }
    return reviews.filter((r) => r.status === 'pending')
  }, [reviews, filter])

  const hasStatuses = useMemo(() => reviews.some((r) => Boolean(r.status)), [reviews])

  const handleDelete = async (reviewId: string) => {
    setDeletingId(reviewId)
    setFeedback(null)
    try {
      const res = await deleteUserReviewAction({ reviewId })
      if (!res.success) {
        setFeedback({
          type: 'error',
          text:
            res.error ||
            (isAr ? 'تعذر حذف التقييم. يرجى المحاولة مجدداً.' : 'Could not delete review. Please try again.'),
        })
        return
      }
      setReviews((prev) => prev.filter((item) => item.id !== reviewId))
      setConfirmDeleteId(null)
      setFeedback({
        type: 'success',
        text: isAr ? 'تم حذف التقييم بنجاح.' : 'Your review has been deleted.',
      })
    } finally {
      setDeletingId(null)
    }
  }

  const resolvedTitle =
    title ||
    t('account.myReviews') ||
    (isAr ? 'تقييماتي ومراجعاتي' : 'My Reviews')
  const resolvedSubtitle =
    subtitle ||
    t('account.viewReviewsDesc') ||
    (isAr
      ? 'عرض وإدارة التقييمات والمراجعات التي قمت بإرسالها.'
      : 'View and manage the reviews and ratings you have submitted.')

  const getCollectionLabel = (slug: string): string => {
    const labels: Record<string, { en: string; ar: string }> = {
      products: { en: 'Product', ar: 'منتج' },
      services: { en: 'Service', ar: 'خدمة' },
      posts: { en: 'Article', ar: 'مقال' },
    }
    return labels[slug]?.[isAr ? 'ar' : 'en'] || slug
  }

  const getStatusBadge = (status?: string | null) => {
    if (!status) return null
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="size-3" />
          {isAr ? 'منشور' : 'Approved'}
        </span>
      )
    }
    if (status === 'pending') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 border border-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
          <Clock className="size-3" />
          {isAr ? 'قيد المراجعة' : 'Pending Review'}
        </span>
      )
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 border border-destructive/20 px-2.5 py-0.5 text-[11px] font-semibold text-destructive">
          <XCircle className="size-3" />
          {isAr ? 'مرفوض' : 'Rejected'}
        </span>
      )
    }
    return null
  }

  return (
    <div dir={dir} className="min-h-screen bg-background py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <Link
          href={accountHref}
          className="inline-flex items-center gap-2 text-xs font-bold text-muted-foreground hover:text-foreground transition-colors"
        >
          {isRtl ? <ArrowRight className="size-4" /> : <ArrowLeft className="size-4" />}
          <span>{t('account.backToDashboard') ?? (isAr ? 'العودة إلى لوحة الحساب' : 'Back to Account Dashboard')}</span>
        </Link>

        {/* Page Header */}
        <div className="relative overflow-hidden rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className="flex size-14 items-center justify-center rounded-2xl shadow-sm shrink-0"
                style={{ backgroundColor: 'color-mix(in oklch, var(--primary) 15%, transparent)' }}
              >
                <Star className="size-7 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-foreground tracking-tight">
                  {resolvedTitle}
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">{resolvedSubtitle}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Summary Stats */}
        {showStats && reviews.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
              <p className="text-xs font-medium text-muted-foreground">
                {isAr ? 'إجمالي التقييمات' : 'Total Reviews'}
              </p>
              <p className="mt-1 text-2xl font-bold text-foreground">{stats.total}</p>
            </div>
            <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
              <p className="text-xs font-medium text-muted-foreground">
                {isAr ? 'متوسط التقييم الممنوح' : 'Average Rating Given'}
              </p>
              <p className="mt-1 text-2xl font-bold text-foreground inline-flex items-center gap-1.5">
                <span>{stats.average}</span>
                {stats.average !== '—' && <Star className="size-5 fill-amber-400 text-amber-400" />}
              </p>
            </div>
            <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
              <p className="text-xs font-medium text-muted-foreground">
                {isAr ? 'المنشور / قيد المراجعة' : 'Approved / Pending'}
              </p>
              <p className="mt-1 text-2xl font-bold text-foreground">
                {stats.approved}{' '}
                <span className="text-sm font-normal text-muted-foreground">/ {stats.pending}</span>
              </p>
            </div>
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className={cn(
              'rounded-2xl border px-4 py-3 text-sm font-medium',
              feedback.type === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-destructive/30 bg-destructive/10 text-destructive',
            )}
          >
            {feedback.text}
          </div>
        )}

        {/* Reviews List Card */}
        <section className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-sm space-y-5">
          {hasStatuses && reviews.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
              <h2 className="text-base font-bold text-foreground">
                {isAr ? 'تقييماتك المقدمة' : 'Your Submitted Reviews'}
              </h2>
              <div className="inline-flex rounded-xl border border-border bg-muted/30 p-1">
                {(['all', 'approved', 'pending'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={cn(
                      'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                      filter === tab
                        ? 'bg-background text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {tab === 'all'
                      ? isAr
                        ? 'الكل'
                        : 'All'
                      : tab === 'approved'
                        ? isAr
                          ? 'منشور'
                          : 'Approved'
                        : isAr
                          ? 'قيد المراجعة'
                          : 'Pending'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {filteredReviews.length === 0 ? (
            <div className="py-12 text-center space-y-4">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-muted/60">
                <Star className="size-7 text-muted-foreground/60" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-foreground">
                  {isAr ? 'لا توجد تقييمات حتى الآن' : 'No reviews submitted yet'}
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
                  {isAr
                    ? 'شارك تجربتك حول المنتجات والخدمات والمقالات التي قمت بتجربتها.'
                    : 'Share feedback on products, services, or articles you explore across the site.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <AsaasButton
                  href={productsHref}
                  variant="primary"
                  size="medium"
                  label={isAr ? 'تصفح المنتجات' : 'Browse Products'}
                  icon={<ShoppingBag className="size-4" />}
                  iconPosition="left"
                  dir={dir}
                />
                <AsaasButton
                  href={servicesHref}
                  variant="outline"
                  size="medium"
                  label={isAr ? 'استكشف الخدمات' : 'Explore Services'}
                  dir={dir}
                />
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {filteredReviews.map((review) => {
                const stars = Math.max(0, Math.min(5, Math.round(Number(review.score || 0))))
                const isConfirmingDelete = confirmDeleteId === review.id
                const isDeleting = deletingId === review.id

                return (
                  <li key={review.id} className="py-5 first:pt-1 last:pb-1 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                            {getCollectionLabel(review.targetCollection)}
                          </span>
                          {showTargetLinks && review.targetUrl ? (
                            <Link
                              href={review.targetUrl}
                              className="inline-flex items-center gap-1 text-sm font-bold text-foreground hover:text-primary transition-colors"
                            >
                              <span>{review.targetTitle || review.targetDoc}</span>
                              <ExternalLink className="size-3.5 shrink-0" />
                            </Link>
                          ) : (
                            <span className="text-sm font-bold text-foreground">
                              {review.targetTitle || review.targetDoc}
                            </span>
                          )}
                          {getStatusBadge(review.status)}
                        </div>

                        {stars > 0 && (
                          <div className="flex items-center gap-1" aria-label={`${stars} out of 5 stars`}>
                            {[1, 2, 3, 4, 5].map((idx) => (
                              <Star
                                key={idx}
                                className={cn(
                                  'size-4',
                                  idx <= stars
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-muted-foreground/30',
                                )}
                              />
                            ))}
                            <span className="ms-1 text-xs font-semibold text-muted-foreground">
                              {review.score}/5
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {review.createdAt && (
                          <span className="text-xs text-muted-foreground">
                            {formatReviewDate(review.createdAt, locale)}
                          </span>
                        )}
                        {allowDelete && !isConfirmingDelete && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(review.id)}
                            aria-label={isAr ? 'حذف التقييم' : 'Delete review'}
                            className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {review.title && (
                      <h3 className="text-sm font-semibold text-foreground">{review.title}</h3>
                    )}

                    {review.body && (
                      <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                        {review.body}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <MessageSquare className="size-3.5" />
                        <span>
                          {Number(review.repliesCount || 0)}{' '}
                          {isAr ? 'ردود' : Number(review.repliesCount || 0) === 1 ? 'reply' : 'replies'}
                        </span>
                      </span>

                      {isConfirmingDelete && (
                        <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-1.5">
                          <span className="text-xs font-medium text-destructive">
                            {isAr ? 'تأكيد الحذف؟' : 'Confirm delete?'}
                          </span>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => void handleDelete(review.id)}
                            className="rounded-lg bg-destructive px-2.5 py-1 text-xs font-semibold text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
                          >
                            {isDeleting ? (isAr ? 'جاري الحذف...' : 'Deleting...') : isAr ? 'حذف' : 'Delete'}
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg px-2 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
                          >
                            {isAr ? 'إلغاء' : 'Cancel'}
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

export default UserReviewsClient
