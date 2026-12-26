'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import Link from 'next/link'
import { useSession } from '@/auth/client'
import { useLocale } from '@/essentials/providers/Locale.provider'
import {
  AsaasButton,
  AsaasInput,
  MediaRenderer,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/ui'
import {
  ShoppingBag,
  Search,
  Package,
  Calendar,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  XCircle,
  RotateCcw,
  Plus,
  Printer,
  ChevronRight,
  ChevronLeft,
  LifeBuoy,
  X,
  Loader2,
  Clock,
  ShieldCheck,
} from 'lucide-react'
import { cn } from '@/core'
import { getUserOrdersAction } from '@/ecommerce/actions/userOrders.action'
import { cancelOrderAction } from '@/ecommerce/actions/cancelOrder.action'
import { submitOrderRefundAction } from '@/ecommerce/actions/orderRefund.action'
import { raiseOrderIssueAction } from '@/ecommerce/actions/orderIssue.action'
import { claimGuestOrderAction } from '@/ecommerce/actions/claimGuestOrder.action'
import type { EcommerceOrder, OrderProductItem } from '@/ecommerce/services/userOrders.service'
import type { OrderIssueCategory } from '@/ecommerce/services/orderIssue.service'

export interface OrderHistoryClientProps {
  bannerNode?: React.ReactNode
  titleNode?: React.ReactNode
  subtitleNode?: React.ReactNode
  itemsPerPage?: number
  showSearchAndFilters?: boolean
  allowClaimGuestOrders?: boolean
  alternateBgColor?: boolean
}

export const OrderHistoryClient: React.FC<OrderHistoryClientProps> = ({
  bannerNode,
  titleNode,
  subtitleNode,
  itemsPerPage = 5,
  showSearchAndFilters = true,
  allowClaimGuestOrders = true,
  alternateBgColor = false,
}) => {
  const { data: session, isPending: sessionLoading } = useSession()
  const { t, dir, locale, formatCurrency, formatDate } = useLocale()
  const isRtl = dir === 'rtl'

  // Orders data state
  const [orders, setOrders] = useState<EcommerceOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [currentPage, setCurrentPage] = useState(1)

  // Selected order for detailed modal
  const [selectedOrder, setSelectedOrder] = useState<EcommerceOrder | null>(null)

  // Action Modals State
  const [cancelModalOrder, setCancelModalOrder] = useState<EcommerceOrder | null>(null)
  const [cancelReason, setCancelReason] = useState('ordered_by_mistake')
  const [cancelNotes, setCancelNotes] = useState('')

  const [refundModalOrder, setRefundModalOrder] = useState<EcommerceOrder | null>(null)
  const [refundType, setRefundType] = useState<'partial' | 'full'>('partial')
  const [selectedReturnItems, setSelectedReturnItems] = useState<Record<string, boolean>>({})
  const [returnQuantities, setReturnQuantities] = useState<Record<string, number>>({})
  const [refundReason, setRefundReason] = useState('damaged_defective')
  const [refundCustomerNotes, setRefundCustomerNotes] = useState('')

  const [issueModalOrder, setIssueModalOrder] = useState<EcommerceOrder | null>(null)
  const [issueCategory, setIssueCategory] = useState<OrderIssueCategory>('other')
  const [issueSubject, setIssueSubject] = useState('')
  const [issueMessage, setIssueMessage] = useState('')

  // Guest claim state
  const [claimOrderNumber, setClaimOrderNumber] = useState('')
  const [isClaiming, setIsClaiming] = useState(false)
  const [showClaimForm, setShowClaimForm] = useState(false)

  // Common Action submission feedback
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  // Fetch orders
  const loadOrders = useCallback(async () => {
    if (!session?.user) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const res = await getUserOrdersAction()
      if (res.success) {
        setOrders(res.orders || [])
      }
    } catch {
      // Ignore
    } finally {
      setLoading(false)
    }
  }, [session?.user])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  // Filtered orders
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const query = searchQuery.trim().toLowerCase()
      const itemsText = (order.items || []).map((i) => i.title).join(' ').toLowerCase()
      const matchesSearch =
        !query ||
        order.id.toLowerCase().includes(query) ||
        (order.reference && order.reference.toLowerCase().includes(query)) ||
        itemsText.includes(query)

      const matchesStatus =
        statusFilter === 'all' || order.status.toLowerCase() === statusFilter.toLowerCase()

      return matchesSearch && matchesStatus
    })
  }, [orders, searchQuery, statusFilter])

  // Paginated orders
  const totalPages = Math.ceil(filteredOrders.length / (itemsPerPage || 5)) || 1
  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage
    return filteredOrders.slice(start, start + itemsPerPage)
  }, [filteredOrders, currentPage, itemsPerPage])

  // Reset page when filter changes
  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, statusFilter])

  // ── Handlers ─────────────────────────────────────────────────────────────

  const handleCancelOrder = async () => {
    if (!cancelModalOrder) return
    setIsSubmitting(true)
    setActionFeedback(null)

    try {
      const res = await cancelOrderAction({
        orderId: cancelModalOrder.id,
        reason: cancelReason,
        notes: cancelNotes,
      })

      if (res.success) {
        setActionFeedback({
          type: 'success',
          text: res.message || (locale === 'ar' ? 'تم إلغاء الطلب بنجاح.' : 'Order cancelled successfully.'),
        })
        setCancelModalOrder(null)
        if (selectedOrder?.id === cancelModalOrder.id) {
          setSelectedOrder((prev) => (prev ? { ...prev, status: 'cancelled' } : null))
        }
        await loadOrders()
      } else {
        setActionFeedback({
          type: 'error',
          text: res.error || (locale === 'ar' ? 'فشل إلغاء الطلب.' : 'Failed to cancel order.'),
        })
      }
    } catch {
      setActionFeedback({
        type: 'error',
        text: locale === 'ar' ? 'حدث خطأ غير متوقع.' : 'An unexpected error occurred.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleOpenRefundModal = (order: EcommerceOrder) => {
    setRefundModalOrder(order)
    setRefundType('partial')
    setRefundReason('damaged_defective')
    setRefundCustomerNotes('')

    const initialChecked: Record<string, boolean> = {}
    const initialQty: Record<string, number> = {}
    ;(order.items || []).forEach((item) => {
      initialChecked[item.id] = true
      initialQty[item.id] = item.quantity || 1
    })
    setSelectedReturnItems(initialChecked)
    setReturnQuantities(initialQty)
  }

  const handleSubmitRefund = async () => {
    if (!refundModalOrder) return
    setIsSubmitting(true)
    setActionFeedback(null)

    const returnItems = (refundModalOrder.items || [])
      .filter((i) => selectedReturnItems[i.id])
      .map((i) => ({
        id: i.id,
        title: i.title,
        price: i.price,
        quantity: i.quantity,
        returnQuantity: returnQuantities[i.id] || 1,
      }))

    if (refundType === 'partial' && returnItems.length === 0) {
      setActionFeedback({
        type: 'error',
        text: locale === 'ar' ? 'يرجى تحديد عنصر واحد على الأقل للإرجاع.' : 'Please select at least one item to return.',
      })
      setIsSubmitting(false)
      return
    }

    const calculatedTotal =
      refundType === 'full'
        ? refundModalOrder.amount
        : returnItems.reduce((acc, it) => acc + it.price * it.returnQuantity, 0)

    try {
      const res = await submitOrderRefundAction({
        transactionId: refundModalOrder.id,
        refundType,
        returnItems,
        requestedAmount: calculatedTotal,
        reason: refundReason,
        customerNotes: refundCustomerNotes,
      })

      if (res.success) {
        setActionFeedback({
          type: 'success',
          text: res.message || (locale === 'ar' ? 'تم تقديم طلب الاسترداد بنجاح وهو قيد المراجعة.' : 'Refund request submitted successfully.'),
        })
        setRefundModalOrder(null)
        await loadOrders()
      } else {
        setActionFeedback({
          type: 'error',
          text: res.error || (locale === 'ar' ? 'فشل تقديم طلب الاسترداد.' : 'Failed to submit refund request.'),
        })
      }
    } catch {
      setActionFeedback({
        type: 'error',
        text: locale === 'ar' ? 'حدث خطأ أثناء معالجة الطلب.' : 'An error occurred while processing.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleOpenIssueModal = (order: EcommerceOrder) => {
    setIssueModalOrder(order)
    setIssueCategory('other')
    setIssueSubject('')
    setIssueMessage('')
  }

  const handleSubmitIssue = async () => {
    if (!issueModalOrder) return
    if (!issueSubject.trim() || !issueMessage.trim()) {
      setActionFeedback({
        type: 'error',
        text: locale === 'ar' ? 'يرجى كتابة الموضوع والوصف بالتفصيل.' : 'Please provide a subject and description.',
      })
      return
    }

    setIsSubmitting(true)
    setActionFeedback(null)

    try {
      const res = await raiseOrderIssueAction({
        orderId: issueModalOrder.id,
        category: issueCategory,
        subject: issueSubject,
        message: issueMessage,
      })

      if (res.success) {
        setActionFeedback({
          type: 'success',
          text: res.message || (locale === 'ar' ? 'تم استلام تذكرتك بنجاح.' : 'Support ticket received.'),
        })
        setIssueModalOrder(null)
      } else {
        setActionFeedback({
          type: 'error',
          text: res.error || (locale === 'ar' ? 'فشل إرسال البلاغ.' : 'Failed to submit issue report.'),
        })
      }
    } catch {
      setActionFeedback({
        type: 'error',
        text: locale === 'ar' ? 'حدث خطأ غير متوقع.' : 'An unexpected error occurred.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleClaimGuestOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!claimOrderNumber.trim()) return

    setIsClaiming(true)
    setActionFeedback(null)

    try {
      const res = await claimGuestOrderAction(claimOrderNumber.trim())
      if (res.success) {
        setClaimOrderNumber('')
        setShowClaimForm(false)
        setActionFeedback({
          type: 'success',
          text: res.message || (locale === 'ar' ? 'تم ربط الطلب بحسابك بنجاح!' : 'Order claimed successfully!'),
        })
        await loadOrders()
      } else {
        setActionFeedback({
          type: 'error',
          text: res.error || (locale === 'ar' ? 'تعذر العثور على الطلب أو ربطه.' : 'Order not found or cannot be linked.'),
        })
      }
    } catch {
      setActionFeedback({
        type: 'error',
        text: locale === 'ar' ? 'حدث خطأ أثناء محاولة ربط الطلب.' : 'Error claiming order.',
      })
    } finally {
      setIsClaiming(false)
    }
  }

  // Status Badge Component
  const renderStatusBadge = (status: string) => {
    const s = (status || '').toLowerCase()
    if (s === 'completed' || s === 'succeeded' || s === 'delivered') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
          <CheckCircle2 className="size-3.5" />
          {locale === 'ar' ? 'مكتمل' : 'Completed'}
        </span>
      )
    }
    if (s === 'pending' || s === 'processing') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-600 dark:text-amber-400 border border-amber-500/20">
          <Clock className="size-3.5" />
          {locale === 'ar' ? 'قيد المعالجة' : 'Processing'}
        </span>
      )
    }
    if (s === 'cancelled' || s === 'canceled') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-600 dark:text-red-400 border border-red-500/20">
          <XCircle className="size-3.5" />
          {locale === 'ar' ? 'ملغي' : 'Cancelled'}
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground border border-border">
        {status}
      </span>
    )
  }

  // ── Render Guard: Loading or Unauthenticated ──────────────────────────────
  if (sessionLoading) {
    return (
      <section
        className={cn('py-12 sm:py-16 transition-colors', alternateBgColor ? 'theme-alt-bg' : 'bg-background')}
        dir={dir}
      >
        <div className="container mx-auto max-w-5xl px-4 sm:px-6">
          <div className="rounded-3xl border border-border bg-card p-12 text-center shadow-sm">
            <Loader2 className="size-8 animate-spin mx-auto text-primary" />
            <p className="mt-3 text-sm text-muted-foreground font-medium">
              {locale === 'ar' ? 'جاري تحميل الطلبات...' : 'Loading orders...'}
            </p>
          </div>
        </div>
      </section>
    )
  }

  if (!session?.user) {
    return (
      <section
        className={cn('py-12 sm:py-16 transition-colors', alternateBgColor ? 'theme-alt-bg' : 'bg-background')}
        dir={dir}
      >
        <div className="container mx-auto max-w-xl px-4 sm:px-6 text-center">
          <div className="rounded-3xl border border-border bg-card p-8 sm:p-12 shadow-sm flex flex-col items-center gap-5">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <ShoppingBag className="size-8" />
            </div>
            <div>
              <h2 className="text-2xl font-heading font-bold text-foreground">
                {locale === 'ar' ? 'سجل الطلبات' : 'Order History'}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {locale === 'ar'
                  ? 'يرجى تسجيل الدخول إلى حسابك لعرض ومتابعة طلباتك السابقة.'
                  : 'Please sign in to view and track your previous orders.'}
              </p>
            </div>
            <AsaasButton
              href="/login?callbackUrl=/my-orders"
              variant="primary"
              size="medium"
              label={locale === 'ar' ? 'تسجيل الدخول' : 'Sign In to Your Account'}
              className="w-full justify-center"
              dir={dir}
            />
          </div>
        </div>
      </section>
    )
  }

  return (
    <section
      className={cn('py-12 sm:py-16 transition-colors', alternateBgColor ? 'theme-alt-bg' : 'bg-background')}
      dir={dir}
    >
      <div className="container mx-auto max-w-5xl px-4 sm:px-6">
        {bannerNode}
        {/* ── Title and Subtitle Header ───────────────────────────────────── */}
        <div className="mb-8">
          {titleNode || (
            <h2 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              {locale === 'ar' ? 'سجل طلباتي' : 'My Order History'}
            </h2>
          )}
          {subtitleNode || (
            <p className="mt-2 text-sm sm:text-base text-muted-foreground">
              {locale === 'ar'
                ? 'عرض ومتابعة كافة المشتريات والطلبات السابقة وإدارتها بسهولة.'
                : 'View and manage your previous product purchases, shipments, and orders.'}
            </p>
          )}
        </div>

        {/* ── Action Feedback Alert ───────────────────────────────────────── */}
        {actionFeedback && (
          <div
            className={cn(
              'mb-6 flex items-start gap-3 rounded-2xl border p-4 text-sm transition-all',
              actionFeedback.type === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                : 'border-red-500/30 bg-red-500/10 text-red-800 dark:text-red-300',
            )}
          >
            {actionFeedback.type === 'success' ? (
              <CheckCircle2 className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="size-5 shrink-0 text-red-600 dark:text-red-400" />
            )}
            <div className="flex-1 font-medium">{actionFeedback.text}</div>
            <button
              onClick={() => setActionFeedback(null)}
              className="opacity-70 hover:opacity-100 transition-opacity"
            >
              <X className="size-4" />
            </button>
          </div>
        )}

        {/* ── Search & Filters Bar ────────────────────────────────────────── */}
        {showSearchAndFilters && (
          <div className="mb-6 flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search
                className={cn(
                  'absolute top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none',
                  isRtl ? 'right-2.5' : 'left-2.5',
                )}
              />
              <AsaasInput
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  locale === 'ar'
                    ? 'ابحث برقم الطلب، المرجع، أو اسم المنتج...'
                    : 'Search by Order ID, reference, or item name...'
                }
                className={isRtl ? 'pr-8' : 'pl-8'}
              />
            </div>

            {/* Status Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
              {(
                [
                  { id: 'all', label: locale === 'ar' ? 'الكل' : 'All' },
                  { id: 'completed', label: locale === 'ar' ? 'مكتمل' : 'Completed' },
                  { id: 'pending', label: locale === 'ar' ? 'قيد المعالجة' : 'Processing' },
                  { id: 'cancelled', label: locale === 'ar' ? 'ملغي' : 'Cancelled' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setStatusFilter(f.id)}
                  className={cn(
                    'h-9 px-3.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap',
                    statusFilter === f.id
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'bg-card text-muted-foreground border border-border hover:text-foreground hover:bg-muted/50',
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ── Claim Guest Order Accordion ─────────────────────────────────── */}
        {allowClaimGuestOrders && (
          <div className="mb-6 rounded-2xl border border-border bg-card/60 p-4 transition-all">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
                <RotateCcw className="size-4 text-primary" />
                <span>
                  {locale === 'ar'
                    ? 'هل أتممت طلباً كزائر قبل التسجيل؟'
                    : 'Placed an order as a guest before creating an account?'}
                </span>
              </div>
              <button
                onClick={() => setShowClaimForm(!showClaimForm)}
                className="text-xs font-bold text-primary hover:underline transition-all"
              >
                {showClaimForm
                  ? locale === 'ar'
                    ? 'إخفاء'
                    : 'Cancel'
                  : locale === 'ar'
                    ? 'ربط الطلب بحسابي'
                    : 'Claim Guest Order'}
              </button>
            </div>

            {showClaimForm && (
              <form onSubmit={handleClaimGuestOrder} className="mt-4 pt-4 border-t border-border flex flex-col sm:flex-row gap-3">
                <AsaasInput
                  type="text"
                  value={claimOrderNumber}
                  onChange={(e) => setClaimOrderNumber(e.target.value)}
                  placeholder={
                    locale === 'ar'
                      ? 'أدخل رقم الطلب أو المرجع (مثال: ORD-102938)...'
                      : 'Enter Order Number or reference (e.g. ORD-102938)...'
                  }
                  required
                  className="flex-1"
                />
                <AsaasButton
                  type="submit"
                  variant="primary"
                  size="small"
                  disabled={isClaiming || !claimOrderNumber.trim()}
                  label={
                    isClaiming
                      ? locale === 'ar'
                        ? 'جاري الربط...'
                        : 'Linking...'
                      : locale === 'ar'
                        ? 'ربط الطلب'
                        : 'Link Order'
                  }
                  dir={dir}
                />
              </form>
            )}
          </div>
        )}

        {/* ── Orders List ─────────────────────────────────────────────────── */}
        {loading ? (
          <div className="rounded-3xl border border-border bg-card p-12 text-center shadow-sm">
            <Loader2 className="size-8 animate-spin mx-auto text-primary" />
            <p className="mt-3 text-sm text-muted-foreground font-medium">
              {locale === 'ar' ? 'جاري تحديث الطلبات...' : 'Refreshing orders...'}
            </p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="rounded-3xl border border-border bg-card p-12 text-center shadow-sm flex flex-col items-center gap-4">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <Package className="size-7 opacity-50" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-foreground">
                {searchQuery || statusFilter !== 'all'
                  ? locale === 'ar'
                    ? 'لم يتم العثور على طلبات مطابقة'
                    : 'No matching orders found'
                  : locale === 'ar'
                    ? 'ليس لديك أي طلبات سابقة حتى الآن'
                    : 'No previous orders yet'}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground max-w-sm">
                {searchQuery || statusFilter !== 'all'
                  ? locale === 'ar'
                    ? 'جرب تغيير شروط البحث أو التصفية للعثور على طلبك.'
                    : 'Try clearing your search query or switching filters.'
                  : locale === 'ar'
                    ? 'استكشف منتجاتنا الرائعة وابدأ تجربة التسوق الأولى الآن!'
                    : 'Explore our catalog and find something you love today!'}
              </p>
            </div>
            {!searchQuery && statusFilter === 'all' && (
              <AsaasButton
                href="/products"
                variant="primary"
                size="medium"
                label={locale === 'ar' ? 'تصفح المنتجات' : 'Start Shopping'}
                dir={dir}
              />
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {paginatedOrders.map((order) => {
              const items = order.items || []
              const firstItem = items[0]
              const itemsCount = items.reduce((acc, it) => acc + (it.quantity || 1), 0)
              const orderRef = order.reference || `ORD-${order.id.slice(-8)}`
              const isCancellable = order.status === 'pending'

              return (
                <div
                  key={order.id}
                  className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-sm transition-all hover:border-border/80 hover:shadow-md"
                >
                  {/* Top Bar: Order ID, Date & Status */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
                    <div className="flex items-center gap-3">
                      <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <ShoppingBag className="size-5" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-foreground">
                          {locale === 'ar' ? `طلب #${orderRef}` : `Order #${orderRef}`}
                        </div>
                        <div className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
                          <Calendar className="size-3" />
                          <span>{formatDate(order.createdAt)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {renderStatusBadge(order.status)}
                      <div className="text-end">
                        <div className="text-base font-extrabold text-foreground">
                          {formatCurrency(order.amount)}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {locale === 'ar' ? `${itemsCount} عناصر` : `${itemsCount} item(s)`}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Order Items Preview */}
                  <div className="py-4 flex flex-wrap items-center gap-3">
                    {items.slice(0, 4).map((item, idx) => (
                      <div
                        key={item.id || idx}
                        className="flex items-center gap-3 rounded-xl border border-border/70 bg-muted/30 p-2 pr-3"
                      >
                        <div className="size-10 rounded-lg bg-muted overflow-hidden shrink-0">
                          {item.thumbnail ? (
                            <MediaRenderer src={item.thumbnail} className="size-full object-cover" />
                          ) : (
                            <div className="size-full flex items-center justify-center text-muted-foreground">
                              <Package className="size-4 opacity-50" />
                            </div>
                          )}
                        </div>
                        <div className="max-w-[140px] truncate text-xs font-medium text-foreground">
                          {item.title}
                          <span className="text-muted-foreground block text-[10px]">
                            x{item.quantity} · {formatCurrency(item.price)}
                          </span>
                        </div>
                      </div>
                    ))}
                    {items.length > 4 && (
                      <div className="rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs font-bold text-muted-foreground">
                        +{items.length - 4} {locale === 'ar' ? 'المزيد' : 'more'}
                      </div>
                    )}
                  </div>

                  {/* Actions Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
                    <div className="flex items-center gap-2">
                      {/* View Details Button */}
                      <AsaasButton
                        onClick={() => setSelectedOrder(order)}
                        variant="outline"
                        size="small"
                        label={locale === 'ar' ? 'عرض التفاصيل' : 'View Details'}
                        dir={dir}
                      />

                      {/* Cancel Order Button */}
                      {isCancellable && (
                        <AsaasButton
                          onClick={() => setCancelModalOrder(order)}
                          variant="ghost"
                          size="small"
                          label={locale === 'ar' ? 'إلغاء الطلب' : 'Cancel Order'}
                          className="text-red-600 hover:text-red-700 hover:bg-red-500/10"
                          dir={dir}
                        />
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {/* Refund Action */}
                      {order.status === 'completed' && (
                        <button
                          onClick={() => handleOpenRefundModal(order)}
                          className="text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
                        >
                          {locale === 'ar' ? 'طلب استرداد / إرجاع' : 'Request Return / Refund'}
                        </button>
                      )}

                      {/* Raise Issue */}
                      <button
                        onClick={() => handleOpenIssueModal(order)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-primary transition-colors"
                      >
                        <LifeBuoy className="size-3.5" />
                        {locale === 'ar' ? 'الإبلاغ عن مشكلة' : 'Report Issue'}
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}

            {/* ── Pagination Controls ─────────────────────────────────────── */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-6">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="size-9 rounded-lg border border-border bg-card flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:pointer-events-none transition-all"
                >
                  {isRtl ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
                </button>
                <span className="text-xs font-bold text-foreground px-3">
                  {locale === 'ar'
                    ? `صفحة ${currentPage} من ${totalPages}`
                    : `Page ${currentPage} of ${totalPages}`}
                </span>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="size-9 rounded-lg border border-border bg-card flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:pointer-events-none transition-all"
                >
                  {isRtl ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── 1. Order Details Dialog ─────────────────────────────────────── */}
        <Dialog open={!!selectedOrder} onOpenChange={(open) => !open && setSelectedOrder(null)}>
          <DialogContent className="max-w-2xl bg-card border-border rounded-3xl p-6 sm:p-8" dir={dir}>
            {selectedOrder && (
              <div>
                <DialogHeader>
                  <div className="flex items-center justify-between pb-3 border-b border-border">
                    <div>
                      <DialogTitle className="text-xl font-bold text-foreground">
                        {locale === 'ar'
                          ? `تفاصيل الطلب #${selectedOrder.reference || selectedOrder.id.slice(-8)}`
                          : `Order Details #${selectedOrder.reference || selectedOrder.id.slice(-8)}`}
                      </DialogTitle>
                      <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                        {locale === 'ar' ? 'تاريخ الإنشاء:' : 'Created on:'} {formatDate(selectedOrder.createdAt)}
                      </DialogDescription>
                    </div>
                    <div>{renderStatusBadge(selectedOrder.status)}</div>
                  </div>
                </DialogHeader>

                {/* Items Breakdown */}
                <div className="py-4 space-y-3 max-h-[320px] overflow-y-auto">
                  {(selectedOrder.items || []).map((item, idx) => (
                    <div
                      key={item.id || idx}
                      className="flex items-center justify-between gap-4 p-3 rounded-xl border border-border bg-muted/20"
                    >
                      <div className="flex items-center gap-3">
                        <div className="size-12 rounded-lg bg-muted overflow-hidden shrink-0">
                          {item.thumbnail ? (
                            <MediaRenderer src={item.thumbnail} className="size-full object-cover" />
                          ) : (
                            <div className="size-full flex items-center justify-center text-muted-foreground">
                              <Package className="size-5 opacity-40" />
                            </div>
                          )}
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-foreground">{item.title}</div>
                          <div className="text-xs text-muted-foreground">
                            {locale === 'ar' ? 'الكمية:' : 'Qty:'} {item.quantity} · {formatCurrency(item.price)}
                          </div>
                        </div>
                      </div>
                      <div className="text-sm font-bold text-foreground">
                        {formatCurrency(item.price * (item.quantity || 1))}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Shipping & Payment Meta */}
                <div className="mt-4 pt-4 border-t border-border grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  {selectedOrder.metadata?.shippingAddress && (
                    <div className="rounded-xl border border-border bg-muted/20 p-3">
                      <span className="font-bold text-foreground block mb-1">
                        {locale === 'ar' ? 'عنوان الشحن' : 'Shipping Address'}
                      </span>
                      <p className="text-muted-foreground">
                        {selectedOrder.metadata.recipientName && <span>{selectedOrder.metadata.recipientName}<br /></span>}
                        {selectedOrder.metadata.shippingAddress}<br />
                        {selectedOrder.metadata.city}, {selectedOrder.metadata.country}
                      </p>
                    </div>
                  )}

                  <div className="rounded-xl border border-border bg-muted/20 p-3 flex flex-col justify-between">
                    <div>
                      <span className="font-bold text-foreground block mb-1">
                        {locale === 'ar' ? 'طريقة الدفع' : 'Payment Method'}
                      </span>
                      <p className="text-muted-foreground capitalize">
                        {selectedOrder.paymentGateway || selectedOrder.paymentMethod || 'Online Payment'}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-border/60 flex justify-between items-center text-sm font-extrabold text-foreground">
                      <span>{locale === 'ar' ? 'المجموع الكلي:' : 'Total Amount:'}</span>
                      <span>{formatCurrency(selectedOrder.amount)}</span>
                    </div>
                  </div>
                </div>

                {/* Modal Footer Actions */}
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border">
                  <div className="flex items-center gap-2">
                    {selectedOrder.status === 'pending' && (
                      <AsaasButton
                        onClick={() => {
                          setCancelModalOrder(selectedOrder)
                          setSelectedOrder(null)
                        }}
                        variant="ghost"
                        size="small"
                        label={locale === 'ar' ? 'إلغاء هذا الطلب' : 'Cancel This Order'}
                        className="text-red-600 hover:text-red-700"
                        dir={dir}
                      />
                    )}
                    {selectedOrder.status === 'completed' && (
                      <AsaasButton
                        onClick={() => {
                          handleOpenRefundModal(selectedOrder)
                          setSelectedOrder(null)
                        }}
                        variant="outline"
                        size="small"
                        label={locale === 'ar' ? 'طلب استرداد' : 'Request Refund'}
                        dir={dir}
                      />
                    )}
                  </div>
                  <AsaasButton
                    onClick={() => setSelectedOrder(null)}
                    variant="primary"
                    size="small"
                    label={locale === 'ar' ? 'إغلاق' : 'Close'}
                    dir={dir}
                  />
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* ── 2. Cancel Order Confirmation Dialog ─────────────────────────── */}
        <Dialog open={!!cancelModalOrder} onOpenChange={(open) => !open && setCancelModalOrder(null)}>
          <DialogContent className="max-w-md bg-card border-border rounded-3xl p-6 sm:p-8" dir={dir}>
            {cancelModalOrder && (
              <div>
                <DialogHeader>
                  <div className="flex size-12 items-center justify-center rounded-2xl bg-red-500/10 text-red-600 mb-3">
                    <XCircle className="size-6" />
                  </div>
                  <DialogTitle className="text-lg font-bold text-foreground">
                    {locale === 'ar' ? 'تأكيد إلغاء الطلب' : 'Confirm Order Cancellation'}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground mt-1">
                    {locale === 'ar'
                      ? 'هل أنت متأكد من رغبتك في إلغاء هذا الطلب؟ سيتم إيقاف معالجة الشحنة فوراً.'
                      : 'Are you sure you want to cancel this order? Shipment processing will be halted.'}
                  </DialogDescription>
                </DialogHeader>

                <div className="py-4 space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-foreground block mb-1.5">
                      {locale === 'ar' ? 'سبب الإلغاء' : 'Cancellation Reason'}
                    </label>
                    <select
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      className="w-full h-10 rounded-xl border border-border bg-background px-3 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
                    >
                      <option value="ordered_by_mistake">
                        {locale === 'ar' ? 'طلبت بالخطأ' : 'Ordered by mistake'}
                      </option>
                      <option value="shipping_too_slow">
                        {locale === 'ar' ? 'وقت الشحن طويل جداً' : 'Shipping time is too slow'}
                      </option>
                      <option value="found_better_price">
                        {locale === 'ar' ? 'وجدت سعراً أفضل' : 'Found a better price elsewhere'}
                      </option>
                      <option value="changed_mind">
                        {locale === 'ar' ? 'غيرت رأيي' : 'Changed my mind'}
                      </option>
                      <option value="other">
                        {locale === 'ar' ? 'سبب آخر' : 'Other reason'}
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-foreground block mb-1.5">
                      {locale === 'ar' ? 'ملاحظات إضافية (اختياري)' : 'Additional Notes (Optional)'}
                    </label>
                    <textarea
                      value={cancelNotes}
                      onChange={(e) => setCancelNotes(e.target.value)}
                      rows={2}
                      className="w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary focus:outline-none"
                      placeholder={locale === 'ar' ? 'أضف أي تفاصيل تود توضيحها...' : 'Add any details...'}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-4 border-t border-border">
                  <AsaasButton
                    onClick={() => setCancelModalOrder(null)}
                    variant="outline"
                    size="small"
                    label={locale === 'ar' ? 'تراجع' : 'Keep Order'}
                    disabled={isSubmitting}
                    dir={dir}
                  />
                  <AsaasButton
                    onClick={handleCancelOrder}
                    variant="primary"
                    size="small"
                    disabled={isSubmitting}
                    label={
                      isSubmitting
                        ? locale === 'ar'
                          ? 'جاري الإلغاء...'
                          : 'Cancelling...'
                        : locale === 'ar'
                          ? 'تأكيد الإلغاء'
                          : 'Confirm Cancel'
                    }
                    className="bg-red-600 hover:bg-red-700 text-white"
                    dir={dir}
                  />
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* ── 3. Return & Refund Request Dialog ───────────────────────────── */}
        <Dialog open={!!refundModalOrder} onOpenChange={(open) => !open && setRefundModalOrder(null)}>
          <DialogContent className="max-w-lg bg-card border-border rounded-3xl p-6 sm:p-8" dir={dir}>
            {refundModalOrder && (
              <div>
                <DialogHeader>
                  <DialogTitle className="text-lg font-bold text-foreground">
                    {locale === 'ar' ? 'طلب استرداد / إرجاع منتج' : 'Request Return / Refund'}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground mt-1">
                    {locale === 'ar'
                      ? 'حدد المنتجات وسبب الإرجاع لإرسال الطلب لفريق خدمة العملاء.'
                      : 'Select items and specify your return reason for our support team.'}
                  </DialogDescription>
                </DialogHeader>

                <div className="py-4 space-y-4">
                  {/* Refund Type */}
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer">
                      <input
                        type="radio"
                        name="refundType"
                        checked={refundType === 'partial'}
                        onChange={() => setRefundType('partial')}
                        className="text-primary"
                      />
                      <span>{locale === 'ar' ? 'إرجاع منتجات محددة' : 'Partial Return'}</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer">
                      <input
                        type="radio"
                        name="refundType"
                        checked={refundType === 'full'}
                        onChange={() => setRefundType('full')}
                        className="text-primary"
                      />
                      <span>{locale === 'ar' ? 'إرجاع كامل الطلب' : 'Full Order Refund'}</span>
                    </label>
                  </div>

                  {/* Items Selector */}
                  {refundType === 'partial' && (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {(refundModalOrder.items || []).map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-border bg-muted/20 text-xs"
                        >
                          <label className="flex items-center gap-2.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!selectedReturnItems[item.id]}
                              onChange={(e) =>
                                setSelectedReturnItems((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.checked,
                                }))
                              }
                              className="size-4 rounded text-primary"
                            />
                            <span className="font-medium text-foreground">{item.title}</span>
                          </label>
                          <div className="font-bold text-foreground">
                            {formatCurrency(item.price)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Return Reason */}
                  <div>
                    <label className="text-xs font-semibold text-foreground block mb-1.5">
                      {locale === 'ar' ? 'سبب الإرجاع' : 'Return Reason'}
                    </label>
                    <select
                      value={refundReason}
                      onChange={(e) => setRefundReason(e.target.value)}
                      className="w-full h-10 rounded-xl border border-border bg-background px-3 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
                    >
                      <option value="damaged_defective">
                        {locale === 'ar' ? 'المنتج تالف أو معيب' : 'Damaged or defective item'}
                      </option>
                      <option value="wrong_item_received">
                        {locale === 'ar' ? 'استلمت منتجاً مختلفاً عن طلبي' : 'Wrong item received'}
                      </option>
                      <option value="not_as_described">
                        {locale === 'ar' ? 'المنتج لا يطابق المواصفات' : 'Not as described'}
                      </option>
                      <option value="changed_mind">
                        {locale === 'ar' ? 'لم أعد بحاجة للمنتج' : 'No longer needed / Changed mind'}
                      </option>
                    </select>
                  </div>

                  {/* Notes */}
                  <div>
                    <label className="text-xs font-semibold text-foreground block mb-1.5">
                      {locale === 'ar' ? 'تفاصيل إضافية' : 'Additional Notes'}
                    </label>
                    <textarea
                      value={refundCustomerNotes}
                      onChange={(e) => setRefundCustomerNotes(e.target.value)}
                      rows={2}
                      className="w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary focus:outline-none"
                      placeholder={locale === 'ar' ? 'وضح أسباب الإرجاع لمساعدتنا...' : 'Provide additional context...'}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-4 border-t border-border">
                  <AsaasButton
                    onClick={() => setRefundModalOrder(null)}
                    variant="outline"
                    size="small"
                    label={locale === 'ar' ? 'إلغاء' : 'Cancel'}
                    disabled={isSubmitting}
                    dir={dir}
                  />
                  <AsaasButton
                    onClick={handleSubmitRefund}
                    variant="primary"
                    size="small"
                    disabled={isSubmitting}
                    label={
                      isSubmitting
                        ? locale === 'ar'
                          ? 'جاري الإرسال...'
                          : 'Submitting...'
                        : locale === 'ar'
                          ? 'إرسال طلب الاسترداد'
                          : 'Submit Refund Request'
                    }
                    dir={dir}
                  />
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* ── 4. Raise Issue / Support Ticket Dialog ───────────────────────── */}
        <Dialog open={!!issueModalOrder} onOpenChange={(open) => !open && setIssueModalOrder(null)}>
          <DialogContent className="max-w-md bg-card border-border rounded-3xl p-6 sm:p-8" dir={dir}>
            {issueModalOrder && (
              <div>
                <DialogHeader>
                  <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-3">
                    <LifeBuoy className="size-6" />
                  </div>
                  <DialogTitle className="text-lg font-bold text-foreground">
                    {locale === 'ar' ? 'الإبلاغ عن مشكلة في الطلب' : 'Report an Order Issue'}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground mt-1">
                    {locale === 'ar'
                      ? `تقديم بلاغ مباشر لخدمة العملاء بخصوص الطلب #${issueModalOrder.reference || issueModalOrder.id.slice(-8)}`
                      : `Open a support ticket for order #${issueModalOrder.reference || issueModalOrder.id.slice(-8)}`}
                  </DialogDescription>
                </DialogHeader>

                <div className="py-4 space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-foreground block mb-1.5">
                      {locale === 'ar' ? 'نوع المشكلة' : 'Issue Category'}
                    </label>
                    <select
                      value={issueCategory}
                      onChange={(e) => setIssueCategory(e.target.value as OrderIssueCategory)}
                      className="w-full h-10 rounded-xl border border-border bg-background px-3 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
                    >
                      <option value="delivery_delay">
                        {locale === 'ar' ? 'تأخر استلام الشحنة' : 'Delivery delay'}
                      </option>
                      <option value="damaged_goods">
                        {locale === 'ar' ? 'منتج تالف أو مكسور' : 'Damaged goods'}
                      </option>
                      <option value="missing_items">
                        {locale === 'ar' ? 'نقص في محتويات الطلب' : 'Missing items in package'}
                      </option>
                      <option value="wrong_item">
                        {locale === 'ar' ? 'منتج مختلف عن المطلوب' : 'Received wrong item'}
                      </option>
                      <option value="billing_question">
                        {locale === 'ar' ? 'استفسار مالي أو فواتير' : 'Billing question'}
                      </option>
                      <option value="other">
                        {locale === 'ar' ? 'استفسار آخر' : 'Other question'}
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-foreground block mb-1.5">
                      {locale === 'ar' ? 'عنوان المشكلة' : 'Subject'}
                    </label>
                    <AsaasInput
                      type="text"
                      value={issueSubject}
                      onChange={(e) => setIssueSubject(e.target.value)}
                      placeholder={locale === 'ar' ? 'مثال: الشحنة لم تصل في الموعد المحدد' : 'e.g. Package was not delivered on time'}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-foreground block mb-1.5">
                      {locale === 'ar' ? 'تفاصيل المشكلة' : 'Detailed Description'}
                    </label>
                    <textarea
                      value={issueMessage}
                      onChange={(e) => setIssueMessage(e.target.value)}
                      rows={3}
                      placeholder={locale === 'ar' ? 'اشرح بالتفصيل ما حدث...' : 'Describe what happened in detail...'}
                      className="w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-4 border-t border-border">
                  <AsaasButton
                    onClick={() => setIssueModalOrder(null)}
                    variant="outline"
                    size="small"
                    label={locale === 'ar' ? 'إلغاء' : 'Cancel'}
                    disabled={isSubmitting}
                    dir={dir}
                  />
                  <AsaasButton
                    onClick={handleSubmitIssue}
                    variant="primary"
                    size="small"
                    disabled={isSubmitting || !issueSubject.trim() || !issueMessage.trim()}
                    label={
                      isSubmitting
                        ? locale === 'ar'
                          ? 'جاري الإرسال...'
                          : 'Submitting...'
                        : locale === 'ar'
                          ? 'إرسال البلاغ'
                          : 'Submit Ticket'
                    }
                    dir={dir}
                  />
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </section>
  )
}
