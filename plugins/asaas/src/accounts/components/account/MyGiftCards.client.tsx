'use client'

import React, { useEffect, useState } from 'react'
import { useSession } from '@/auth/client'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { formatAmount } from '@/core'
import { cn } from '@/core'
import {
  Gift,
  Copy,
  Check,
  Clock,
  Calendar,
  AlertCircle,
  Loader2,
  Sparkles,
  CreditCard,
} from 'lucide-react'

interface VoucherData {
  id: string
  code: string
  initialValue: number
  remainingBalance: number
  isActive: boolean
  isUsed: boolean
  startsAt?: string | null
  expiresAt?: string | null
  user?: string | { id: string } | null
  redeemedBy?: string | { id: string } | null
  createdAt: string
}

type VoucherStatus = 'active' | 'expired' | 'fully_redeemed' | 'inactive' | 'not_started'

function getVoucherStatus(voucher: VoucherData): VoucherStatus {
  const now = new Date()

  if (!voucher.isActive) return 'inactive'
  if (voucher.isUsed || voucher.remainingBalance <= 0) return 'fully_redeemed'

  if (voucher.startsAt) {
    const startsAt = new Date(voucher.startsAt)
    if (now < startsAt) return 'not_started'
  }

  if (voucher.expiresAt) {
    const expiresAt = new Date(voucher.expiresAt)
    if (now > expiresAt) return 'expired'
  }

  return 'active'
}

function formatVoucherCode(code: string): string {
  const normalized = code.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (normalized.length !== 8) return code
  return `${normalized.slice(0, 4)}-${normalized.slice(4)}`
}

interface VoucherCardProps {
  voucher: VoucherData
  currency: string
  locale: string
  isRtl: boolean
  t: (key: string, fallback?: string) => string
}

const VoucherCard: React.FC<VoucherCardProps> = ({ voucher, currency, locale, isRtl, t }) => {
  const [copied, setCopied] = useState(false)
  const status = getVoucherStatus(voucher)

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(voucher.code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard not available
    }
  }

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString(locale === 'ar' ? 'ar-SA' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    } catch {
      return dateStr
    }
  }

  const usagePercent =
    voucher.initialValue > 0
      ? Math.round(((voucher.initialValue - voucher.remainingBalance) / voucher.initialValue) * 100)
      : 0

  const statusConfig: Record<
    VoucherStatus,
    { label: string; labelAr: string; color: string; bgColor: string }
  > = {
    active: {
      label: 'Active',
      labelAr: 'نشطة',
      color: 'text-emerald-700 dark:text-emerald-300',
      bgColor: 'bg-emerald-500/10 border-emerald-500/20',
    },
    expired: {
      label: 'Expired',
      labelAr: 'منتهية',
      color: 'text-red-700 dark:text-red-300',
      bgColor: 'bg-red-500/10 border-red-500/20',
    },
    fully_redeemed: {
      label: 'Fully Redeemed',
      labelAr: 'مُستخدَمة بالكامل',
      color: 'text-slate-600 dark:text-slate-400',
      bgColor: 'bg-slate-500/10 border-slate-500/20',
    },
    inactive: {
      label: 'Inactive',
      labelAr: 'غير نشطة',
      color: 'text-amber-700 dark:text-amber-300',
      bgColor: 'bg-amber-500/10 border-amber-500/20',
    },
    not_started: {
      label: 'Not Yet Active',
      labelAr: 'لم تبدأ بعد',
      color: 'text-blue-700 dark:text-blue-300',
      bgColor: 'bg-blue-500/10 border-blue-500/20',
    },
  }

  const statusInfo = statusConfig[status]
  const isUsable = status === 'active'

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border bg-card shadow-sm transition-all duration-200',
        isUsable ? 'border-border/60 hover:shadow-md hover:border-primary/40' : 'border-border/40 opacity-75',
      )}
    >
      {/* Gift Card Header with Gradient */}
      <div
        className={cn(
          'relative px-5 py-4',
          isUsable
            ? 'bg-gradient-to-br from-primary/10 via-primary/5 to-transparent'
            : 'bg-muted/30',
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                'flex size-12 shrink-0 items-center justify-center rounded-xl',
                isUsable ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground',
              )}
            >
              <CreditCard className="size-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={cn(
                    'font-mono text-lg font-bold tracking-wider',
                    isUsable ? 'text-foreground' : 'text-muted-foreground',
                  )}
                >
                  {formatVoucherCode(voucher.code)}
                </span>
                {isUsable && (
                  <button
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1 rounded-md bg-background/80 px-2 py-1 text-xs font-medium text-muted-foreground hover:text-primary hover:bg-background transition-colors"
                    title={isRtl ? 'نسخ الكود' : 'Copy Code'}
                  >
                    {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
                    <span>{copied ? (isRtl ? 'تم النسخ' : 'Copied') : (isRtl ? 'نسخ' : 'Copy')}</span>
                  </button>
                )}
              </div>
              <span
                className={cn(
                  'inline-flex items-center gap-1 mt-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider',
                  statusInfo.bgColor,
                  statusInfo.color,
                )}
              >
                {isRtl ? statusInfo.labelAr : statusInfo.label}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Balance Section */}
      <div className="px-5 py-4 border-t border-border/40">
        <div className="flex items-end justify-between gap-4 mb-3">
          <div>
            <p className="text-xs text-muted-foreground mb-1">
              {isRtl ? 'الرصيد المتبقي' : 'Remaining Balance'}
            </p>
            <p
              className={cn(
                'text-2xl font-bold',
                isUsable ? 'text-primary' : 'text-muted-foreground',
              )}
            >
              {formatAmount(voucher.remainingBalance * 100, currency)}
            </p>
          </div>
          <div className="text-end">
            <p className="text-xs text-muted-foreground mb-1">
              {isRtl ? 'القيمة الأصلية' : 'Original Value'}
            </p>
            <p className="text-sm font-medium text-foreground">
              {formatAmount(voucher.initialValue * 100, currency)}
            </p>
          </div>
        </div>

        {/* Usage Progress Bar */}
        <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn(
              'absolute inset-y-0 start-0 rounded-full transition-all duration-500',
              status === 'fully_redeemed'
                ? 'bg-slate-400 dark:bg-slate-500'
                : 'bg-primary',
            )}
            style={{ width: `${100 - usagePercent}%` }}
          />
        </div>
        <p className="mt-1.5 text-[10px] text-muted-foreground text-end">
          {usagePercent > 0 && (
            <>
              {usagePercent}% {isRtl ? 'مُستخدَم' : 'used'}
            </>
          )}
        </p>
      </div>

      {/* Footer with Dates */}
      {(voucher.expiresAt || voucher.startsAt) && (
        <div className="flex items-center gap-4 px-5 py-3 bg-muted/20 border-t border-border/40 text-xs text-muted-foreground">
          {voucher.startsAt && (
            <div className="flex items-center gap-1.5">
              <Calendar className="size-3.5" />
              <span>
                {isRtl ? 'من' : 'From'}: {formatDate(voucher.startsAt)}
              </span>
            </div>
          )}
          {voucher.expiresAt && (
            <div className="flex items-center gap-1.5">
              <Clock className="size-3.5" />
              <span>
                {isRtl ? 'حتى' : 'Until'}: {formatDate(voucher.expiresAt)}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Assigned Badge */}
      {voucher.user && (
        <div className="absolute top-3 end-3">
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
            <Sparkles className="size-3" />
            {isRtl ? 'مخصصة لك' : 'Assigned to you'}
          </span>
        </div>
      )}
    </div>
  )
}

export interface MyGiftCardsProps {
  className?: string
  currency?: string
  emptyStateTitle?: string
  emptyStateDescription?: string
}

export const MyGiftCards: React.FC<MyGiftCardsProps> = ({
  className,
  currency = 'USD',
  emptyStateTitle,
  emptyStateDescription,
}) => {
  const { data: session, isPending: isSessionPending } = useSession()
  const { t, dir, locale } = useLocale()
  const isRtl = dir === 'rtl'

  const [vouchers, setVouchers] = useState<VoucherData[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchVouchers = async () => {
      if (!session?.user?.id) {
        setIsLoading(false)
        return
      }

      try {
        const res = await fetch(`/api/vouchers/user/${session.user.id}`, {
          credentials: 'include',
        })

        if (!res.ok) {
          throw new Error('Failed to fetch vouchers')
        }

        const data = await res.json()
        setVouchers(data.vouchers || [])
        setError(null)
      } catch (err) {
        console.error('[MyGiftCards] Error fetching vouchers:', err)
        setError(isRtl ? 'تعذر تحميل القسائم' : 'Failed to load gift cards')
      } finally {
        setIsLoading(false)
      }
    }

    if (!isSessionPending) {
      fetchVouchers()
    }
  }, [session?.user?.id, isSessionPending, isRtl])

  // Loading state
  if (isSessionPending || isLoading) {
    return (
      <div
        className={cn(
          'flex items-center justify-center py-12',
          className,
        )}
        dir={dir}
      >
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="size-8 animate-spin" />
          <span className="text-sm">{t('common.loading') || 'Loading...'}</span>
        </div>
      </div>
    )
  }

  // Not logged in
  if (!session?.user) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center py-12 text-center',
          className,
        )}
        dir={dir}
      >
        <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-4">
          <Gift className="size-8" />
        </div>
        <h3 className="text-lg font-bold text-foreground mb-2">
          {isRtl ? 'سجّل الدخول لعرض قسائمك' : 'Sign in to view your gift cards'}
        </h3>
        <p className="text-sm text-muted-foreground">
          {isRtl
            ? 'يرجى تسجيل الدخول للوصول إلى قسائم الهدايا الخاصة بك.'
            : 'Please sign in to access your gift cards and vouchers.'}
        </p>
      </div>
    )
  }

  // Error state
  if (error) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center py-12 text-center',
          className,
        )}
        dir={dir}
      >
        <div className="flex size-16 items-center justify-center rounded-2xl bg-destructive/10 text-destructive mb-4">
          <AlertCircle className="size-8" />
        </div>
        <h3 className="text-lg font-bold text-foreground mb-2">{error}</h3>
        <button
          onClick={() => {
            setIsLoading(true)
            setError(null)
            // Re-trigger effect
            setVouchers([])
          }}
          className="text-sm text-primary hover:underline"
        >
          {isRtl ? 'حاول مرة أخرى' : 'Try again'}
        </button>
      </div>
    )
  }

  // Empty state
  if (vouchers.length === 0) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center py-12 text-center',
          className,
        )}
        dir={dir}
      >
        <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-4">
          <Gift className="size-8" />
        </div>
        <h3 className="text-lg font-bold text-foreground mb-2">
          {emptyStateTitle || (isRtl ? 'لا توجد قسائم هدايا' : 'No Gift Cards Yet')}
        </h3>
        <p className="text-sm text-muted-foreground max-w-sm">
          {emptyStateDescription ||
            (isRtl
              ? 'ليس لديك أي قسائم هدايا حالياً. عند حصولك على قسيمة، ستظهر هنا.'
              : "You don't have any gift cards yet. When you receive or redeem a gift card, it will appear here.")}
        </p>
      </div>
    )
  }

  // Active vouchers first, then others
  const sortedVouchers = [...vouchers].sort((a, b) => {
    const statusOrder: Record<VoucherStatus, number> = {
      active: 0,
      not_started: 1,
      expired: 2,
      fully_redeemed: 3,
      inactive: 4,
    }
    return statusOrder[getVoucherStatus(a)] - statusOrder[getVoucherStatus(b)]
  })

  const activeVouchers = sortedVouchers.filter((v) => getVoucherStatus(v) === 'active')
  const otherVouchers = sortedVouchers.filter((v) => getVoucherStatus(v) !== 'active')

  return (
    <div className={cn('space-y-6', className)} dir={dir}>
      {/* Active Vouchers */}
      {activeVouchers.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground mb-3 flex items-center gap-2">
            <Sparkles className="size-4 text-primary" />
            {isRtl ? 'القسائم النشطة' : 'Active Gift Cards'} ({activeVouchers.length})
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {activeVouchers.map((voucher) => (
              <VoucherCard
                key={voucher.id}
                voucher={voucher}
                currency={currency}
                locale={locale}
                isRtl={isRtl}
                t={t}
              />
            ))}
          </div>
        </div>
      )}

      {/* Other Vouchers */}
      {otherVouchers.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground mb-3">
            {isRtl ? 'القسائم السابقة' : 'Past Gift Cards'} ({otherVouchers.length})
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {otherVouchers.map((voucher) => (
              <VoucherCard
                key={voucher.id}
                voucher={voucher}
                currency={currency}
                locale={locale}
                isRtl={isRtl}
                t={t}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default MyGiftCards
