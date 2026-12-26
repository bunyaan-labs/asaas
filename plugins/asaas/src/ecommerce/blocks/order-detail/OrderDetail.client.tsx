'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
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
  Package,
  Calendar,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  XCircle,
  RotateCcw,
  Printer,
  ChevronRight,
  ChevronLeft,
  LifeBuoy,
  X,
  Loader2,
  Clock,
  Truck,
  MapPin,
  Check,
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react'
import { cn } from '@/core'
import { getUserOrdersAction } from '@/ecommerce/actions/userOrders.action'
import { cancelOrderAction } from '@/ecommerce/actions/cancelOrder.action'
import { submitOrderRefundAction } from '@/ecommerce/actions/orderRefund.action'
import { raiseOrderIssueAction } from '@/ecommerce/actions/orderIssue.action'
import type { EcommerceOrder } from '@/ecommerce/services/userOrders.service'
import type { OrderIssueCategory } from '@/ecommerce/services/orderIssue.service'

export interface OrderDetailClientProps {
  bannerNode?: React.ReactNode
  orderId?: string
  titleNode?: React.ReactNode
  subtitleNode?: React.ReactNode
  allowCancellation?: boolean
  allowRefundRequest?: boolean
  allowReportIssue?: boolean
  alternateBgColor?: boolean
}

export const OrderDetailClient: React.FC<OrderDetailClientProps> = ({
  bannerNode,
  orderId: propOrderId,
  titleNode,
  subtitleNode,
  allowCancellation = true,
  allowRefundRequest = true,
  allowReportIssue = true,
  alternateBgColor = false,
}) => {
  const searchParams = useSearchParams()
  const activeOrderId = propOrderId || searchParams.get('orderId') || ''

  const { data: session, isPending: sessionLoading } = useSession()
  const { t, dir, locale, formatCurrency, formatDate } = useLocale()
  const isRtl = dir === 'rtl'

  const [orders, setOrders] = useState<EcommerceOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedOrderId, setSelectedOrderId] = useState<string>(activeOrderId)

  // Modals state
  const [showCancelModal, setShowCancelModal] = useState(false)
  const [cancelReason, setCancelReason] = useState('ordered_by_mistake')
  const [cancelNotes, setCancelNotes] = useState('')

  const [showRefundModal, setShowRefundModal] = useState(false)
  const [refundType, setRefundType] = useState<'partial' | 'full'>('partial')
  const [selectedReturnItems, setSelectedReturnItems] = useState<Record<string, boolean>>({})
  const [returnQuantities, setReturnQuantities] = useState<Record<string, number>>({})
  const [refundReason, setRefundReason] = useState('damaged_defective')
  const [refundCustomerNotes, setRefundCustomerNotes] = useState('')

  const [showIssueModal, setShowIssueModal] = useState(false)
  const [issueCategory, setIssueCategory] = useState<OrderIssueCategory>('other')
  const [issueSubject, setIssueSubject] = useState('')
  const [issueMessage, setIssueMessage] = useState('')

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

  // Sync with prop/param
  useEffect(() => {
    if (activeOrderId) {
      setSelectedOrderId(activeOrderId)
    } else if (orders.length > 0 && !selectedOrderId) {
      setSelectedOrderId(orders[0].id)
    }
  }, [activeOrderId, orders, selectedOrderId])

  // Current active order
  const currentOrder = useMemo(() => {
    if (!selectedOrderId && orders.length > 0) return orders[0]
    return orders.find(
      (o) =>
        o.id === selectedOrderId ||
        o.reference?.toLowerCase() === selectedOrderId.toLowerCase(),
    ) || null
  }, [orders, selectedOrderId])

  // ── Actions ───────────────────────────────────────────────────────────────

  const handleCancelOrder = async () => {
    if (!currentOrder) return
    setIsSubmitting(true)
    setActionFeedback(null)

    try {
      const res = await cancelOrderAction({
        orderId: currentOrder.id,
        reason: cancelReason,
        notes: cancelNotes,
      })

      if (res.success) {
        setActionFeedback({
          type: 'success',
          text: res.message || (locale === 'ar' ? 'تم إلغاء الطلب بنجاح.' : 'Order cancelled successfully.'),
        })
        setShowCancelModal(false)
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

  const handleOpenRefundModal = () => {
    if (!currentOrder) return
    setShowRefundModal(true)
    setRefundType('partial')
    setRefundReason('damaged_defective')
    setRefundCustomerNotes('')

    const initialChecked: Record<string, boolean> = {}
    const initialQty: Record<string, number> = {}
    ;(currentOrder.items || []).forEach((item) => {
      initialChecked[item.id] = true
      initialQty[item.id] = item.quantity || 1
    })
    setSelectedReturnItems(initialChecked)
    setReturnQuantities(initialQty)
  }

  const handleSubmitRefund = async () => {
    if (!currentOrder) return
    setIsSubmitting(true)
    setActionFeedback(null)

    const returnItems = (currentOrder.items || [])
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
        ? currentOrder.amount
        : returnItems.reduce((acc, it) => acc + it.price * it.returnQuantity, 0)

    try {
      const res = await submitOrderRefundAction({
        transactionId: currentOrder.id,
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
        setShowRefundModal(false)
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

  const handleSubmitIssue = async () => {
    if (!currentOrder) return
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
        orderId: currentOrder.id,
        category: issueCategory,
        subject: issueSubject,
        message: issueMessage,
      })

      if (res.success) {
        setActionFeedback({
          type: 'success',
          text: res.message || (locale === 'ar' ? 'تم استلام تذكرتك بنجاح.' : 'Support ticket received.'),
        })
        setShowIssueModal(false)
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

  // ── Render Guard ──────────────────────────────────────────────────────────
  if (sessionLoading || loading) {
    return (
      <section
        className={cn('py-12 sm:py-16 transition-colors', alternateBgColor ? 'theme-alt-bg' : 'bg-background')}
        dir={dir}
      >
        <div className="container mx-auto max-w-4xl px-4 sm:px-6">
          <div className="rounded-3xl border border-border bg-card p-12 text-center shadow-sm">
            <Loader2 className="size-8 animate-spin mx-auto text-primary" />
            <p className="mt-3 text-sm text-muted-foreground font-medium">
              {locale === 'ar' ? 'جاري تحميل تفاصيل الطلب...' : 'Loading order details...'}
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
                {locale === 'ar' ? 'تفاصيل الطلب' : 'Order Details'}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {locale === 'ar'
                  ? 'يرجى تسجيل الدخول إلى حسابك لعرض تفاصيل هذا الطلب.'
                  : 'Please sign in to view the complete details of your order.'}
              </p>
            </div>
            <AsaasButton
              href="/login"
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

  if (!currentOrder) {
    return (
      <section
        className={cn('py-12 sm:py-16 transition-colors', alternateBgColor ? 'theme-alt-bg' : 'bg-background')}
        dir={dir}
      >
        <div className="container mx-auto max-w-xl px-4 sm:px-6 text-center">
          <div className="rounded-3xl border border-border bg-card p-10 shadow-sm flex flex-col items-center gap-4">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <Package className="size-7 opacity-50" />
            </div>
            <h3 className="text-lg font-bold text-foreground">
              {locale === 'ar' ? 'لم يتم العثور على الطلب' : 'Order Not Found'}
            </h3>
            <p className="text-xs text-muted-foreground">
              {locale === 'ar'
                ? 'يرجى التأكد من رقم الطلب أو الانتقال إلى صفحة سجل الطلبات.'
                : 'Please check your order reference or browse your order history.'}
            </p>
            <AsaasButton
              href="/my-orders"
              variant="outline"
              size="small"
              label={locale === 'ar' ? 'عرض كافة الطلبات' : 'View All Orders'}
              dir={dir}
            />
          </div>
        </div>
      </section>
    )
  }

  const orderRef = currentOrder.reference || `ORD-${currentOrder.id.slice(-8)}`
  const isCancellable = currentOrder.status === 'pending'
  const isCancelled = currentOrder.status === 'cancelled'

  return (
    <section
      className={cn('py-12 sm:py-16 transition-colors', alternateBgColor ? 'theme-alt-bg' : 'bg-background')}
      dir={dir}
    >
      <div className="container mx-auto max-w-4xl px-4 sm:px-6">
        {bannerNode}
        {/* ── Header Bar ─────────────────────────────────────────────────── */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link
                href="/my-orders"
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                {isRtl ? <ChevronRight className="size-3.5" /> : <ChevronLeft className="size-3.5" />}
                {locale === 'ar' ? 'العودة لسجل الطلبات' : 'Back to orders'}
              </Link>
            </div>
            {titleNode || (
              <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
                {locale === 'ar' ? `طلب #${orderRef}` : `Order #${orderRef}`}
              </h1>
            )}
            {subtitleNode || (
              <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
                {locale === 'ar' ? 'تم تقديم الطلب بتاريخ:' : 'Placed on:'} {formatDate(currentOrder.createdAt)}
              </p>
            )}
          </div>

          {/* Quick Actions in Header */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-all shadow-sm"
            >
              <Printer className="size-3.5" />
              <span>{locale === 'ar' ? 'طباعة الإيصال' : 'Print Receipt'}</span>
            </button>
            {allowReportIssue && (
              <button
                onClick={() => setShowIssueModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-primary hover:bg-primary/5 transition-all shadow-sm"
              >
                <LifeBuoy className="size-3.5" />
                <span>{locale === 'ar' ? 'مساعدة / بلاغ' : 'Get Help'}</span>
              </button>
            )}
          </div>
        </div>

        {/* ── Action Feedback ─────────────────────────────────────────────── */}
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

        {/* ── Status Lifecycle Stepper / Cancelled Banner ─────────────────── */}
        {isCancelled ? (
          <div className="mb-8 rounded-2xl border border-red-500/20 bg-red-500/10 p-5 flex items-center gap-4 text-red-700 dark:text-red-300">
            <XCircle className="size-8 shrink-0 text-red-600 dark:text-red-400" />
            <div>
              <div className="text-sm font-bold">
                {locale === 'ar' ? 'هذا الطلب تم إلغاؤه' : 'This Order Has Been Cancelled'}
              </div>
              <div className="text-xs text-red-600/80 dark:text-red-400/80 mt-0.5">
                {locale === 'ar'
                  ? 'تم إيقاف معالجة الشحنة واستعادة المنتجات إلى المخزن.'
                  : 'Shipment processing was halted and items returned to stock.'}
              </div>
            </div>
          </div>
        ) : (
          <div className="mb-8 rounded-2xl border border-border bg-card p-6 shadow-sm">
            <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-6">
              {locale === 'ar' ? 'حالة الطلب ومسار الشحن' : 'Order & Shipment Progress'}
            </div>
            <div className="grid grid-cols-4 gap-2 relative">
              {[
                { key: 'placed', label: locale === 'ar' ? 'تم الطلب' : 'Placed', icon: ShoppingBag, done: true },
                {
                  key: 'processing',
                  label: locale === 'ar' ? 'قيد التجهيز' : 'Processing',
                  icon: Package,
                  done: currentOrder.status === 'completed' || currentOrder.status === 'pending',
                },
                {
                  key: 'shipped',
                  label: locale === 'ar' ? 'في الطريق' : 'Shipped',
                  icon: Truck,
                  done: currentOrder.status === 'completed',
                },
                {
                  key: 'delivered',
                  label: locale === 'ar' ? 'تم التوصيل' : 'Delivered',
                  icon: CheckCircle2,
                  done: currentOrder.status === 'completed',
                },
              ].map((step, idx) => {
                const Icon = step.icon
                return (
                  <div key={step.key} className="flex flex-col items-center text-center">
                    <div
                      className={cn(
                        'size-10 rounded-full flex items-center justify-center transition-all',
                        step.done
                          ? 'bg-primary text-primary-foreground shadow-sm'
                          : 'bg-muted text-muted-foreground border border-border',
                      )}
                    >
                      <Icon className="size-4" />
                    </div>
                    <span
                      className={cn(
                        'mt-2 text-xs font-semibold',
                        step.done ? 'text-foreground' : 'text-muted-foreground',
                      )}
                    >
                      {step.label}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* ── Main Order Details Card ─────────────────────────────────────── */}
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-sm space-y-6">
          {/* Section: Items Ordered */}
          <div>
            <h2 className="text-base font-bold text-foreground mb-4">
              {locale === 'ar' ? 'المنتجات المطلوبة' : 'Items in this Order'}
            </h2>
            <div className="space-y-3">
              {(currentOrder.items || []).map((item, idx) => (
                <div
                  key={item.id || idx}
                  className="flex items-center justify-between gap-4 p-4 rounded-2xl border border-border bg-muted/20"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="size-14 rounded-xl bg-muted overflow-hidden shrink-0 border border-border">
                      {item.thumbnail ? (
                        <MediaRenderer src={item.thumbnail} className="size-full object-cover" />
                      ) : (
                        <div className="size-full flex items-center justify-center text-muted-foreground">
                          <Package className="size-6 opacity-40" />
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-foreground">{item.title}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {locale === 'ar' ? 'الكمية:' : 'Quantity:'} {item.quantity} · {formatCurrency(item.price)}
                      </div>
                    </div>
                  </div>
                  <div className="text-sm font-extrabold text-foreground">
                    {formatCurrency(item.price * (item.quantity || 1))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section: Grid of Addresses & Financial Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6 border-t border-border">
            {/* Shipping Address */}
            <div className="rounded-2xl border border-border bg-muted/20 p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-foreground mb-3">
                <MapPin className="size-4 text-primary" />
                <span>{locale === 'ar' ? 'عنوان الشحن والتسليم' : 'Shipping & Delivery'}</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {currentOrder.metadata?.recipientName && (
                  <span className="font-semibold text-foreground block mb-0.5">
                    {currentOrder.metadata.recipientName}
                  </span>
                )}
                {currentOrder.metadata?.shippingAddress && <span>{currentOrder.metadata.shippingAddress}<br /></span>}
                {currentOrder.metadata?.city && <span>{currentOrder.metadata.city}, </span>}
                {currentOrder.metadata?.country && <span>{currentOrder.metadata.country}<br /></span>}
                {currentOrder.metadata?.phone && (
                  <span className="block mt-1">{locale === 'ar' ? 'الهاتف:' : 'Phone:'} {currentOrder.metadata.phone}</span>
                )}
              </p>
            </div>

            {/* Payment Summary */}
            <div className="rounded-2xl border border-border bg-muted/20 p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-foreground mb-3">
                  <CreditCard className="size-4 text-primary" />
                  <span>{locale === 'ar' ? 'ملخص الدفع والرسوم' : 'Payment & Summary'}</span>
                </div>
                <div className="space-y-1.5 text-xs text-muted-foreground">
                  <div className="flex justify-between">
                    <span>{locale === 'ar' ? 'طريقة الدفع' : 'Payment Method'}</span>
                    <span className="text-foreground capitalize font-medium">
                      {currentOrder.paymentGateway || currentOrder.paymentMethod || 'Online'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>{locale === 'ar' ? 'الشحن' : 'Shipping'}</span>
                    <span className="text-foreground font-medium">
                      {currentOrder.metadata?.deliveryMethodTitle || (locale === 'ar' ? 'مجاني / قياسي' : 'Standard')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 mt-3 border-t border-border flex justify-between items-center">
                <span className="text-sm font-bold text-foreground">
                  {locale === 'ar' ? 'المجموع الإجمالي' : 'Total Paid'}
                </span>
                <span className="text-lg font-black text-foreground">
                  {formatCurrency(currentOrder.amount)}
                </span>
              </div>
            </div>
          </div>

          {/* Customer Action Buttons Footer */}
          <div className="pt-6 border-t border-border flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {allowCancellation && isCancellable && (
                <AsaasButton
                  onClick={() => setShowCancelModal(true)}
                  variant="ghost"
                  size="small"
                  label={locale === 'ar' ? 'إلغاء الطلب' : 'Cancel Order'}
                  className="text-red-600 hover:text-red-700 hover:bg-red-500/10"
                  dir={dir}
                />
              )}
              {allowRefundRequest && currentOrder.status === 'completed' && (
                <AsaasButton
                  onClick={handleOpenRefundModal}
                  variant="outline"
                  size="small"
                  label={locale === 'ar' ? 'طلب استرداد / إرجاع' : 'Request Return / Refund'}
                  dir={dir}
                />
              )}
            </div>

            <div className="flex items-center gap-2">
              <AsaasButton
                href="/products"
                variant="primary"
                size="small"
                label={locale === 'ar' ? 'متابعة التسوق' : 'Continue Shopping'}
                dir={dir}
              />
            </div>
          </div>
        </div>

        {/* ── Cancel Confirmation Dialog ──────────────────────────────────── */}
        <Dialog open={showCancelModal} onOpenChange={setShowCancelModal}>
          <DialogContent className="max-w-md bg-card border-border rounded-3xl p-6 sm:p-8" dir={dir}>
            <DialogHeader>
              <div className="flex size-12 items-center justify-center rounded-2xl bg-red-500/10 text-red-600 mb-3">
                <XCircle className="size-6" />
              </div>
              <DialogTitle className="text-lg font-bold text-foreground">
                {locale === 'ar' ? 'تأكيد إلغاء الطلب' : 'Confirm Cancellation'}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-1">
                {locale === 'ar'
                  ? 'سيتم إلغاء معالجة هذا الطلب واسترجاع المخزون.'
                  : 'Processing will be stopped and items returned to stock.'}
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
                  <option value="ordered_by_mistake">{locale === 'ar' ? 'طلبت بالخطأ' : 'Ordered by mistake'}</option>
                  <option value="shipping_too_slow">{locale === 'ar' ? 'الشحن بطيء' : 'Shipping too slow'}</option>
                  <option value="found_better_price">{locale === 'ar' ? 'سعر أفضل في مكان آخر' : 'Found better price'}</option>
                  <option value="changed_mind">{locale === 'ar' ? 'غيرت رأيي' : 'Changed mind'}</option>
                  <option value="other">{locale === 'ar' ? 'سبب آخر' : 'Other'}</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground block mb-1.5">
                  {locale === 'ar' ? 'ملاحظات (اختياري)' : 'Notes (Optional)'}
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
                onClick={() => setShowCancelModal(false)}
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
          </DialogContent>
        </Dialog>

        {/* ── Refund Modal ────────────────────────────────────────────────── */}
        <Dialog open={showRefundModal} onOpenChange={setShowRefundModal}>
          <DialogContent className="max-w-lg bg-card border-border rounded-3xl p-6 sm:p-8" dir={dir}>
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-foreground">
                {locale === 'ar' ? 'طلب استرداد / إرجاع منتج' : 'Request Return / Refund'}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-1">
                {locale === 'ar'
                  ? 'حدد المنتجات وسبب الإرجاع لإرسال الطلب لفريق الدعم.'
                  : 'Select items and specify your return reason.'}
              </DialogDescription>
            </DialogHeader>

            <div className="py-4 space-y-4">
              <div className="flex gap-4">
                <label className="flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer">
                  <input
                    type="radio"
                    name="detailRefundType"
                    checked={refundType === 'partial'}
                    onChange={() => setRefundType('partial')}
                    className="text-primary"
                  />
                  <span>{locale === 'ar' ? 'إرجاع منتجات محددة' : 'Partial Return'}</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer">
                  <input
                    type="radio"
                    name="detailRefundType"
                    checked={refundType === 'full'}
                    onChange={() => setRefundType('full')}
                    className="text-primary"
                  />
                  <span>{locale === 'ar' ? 'إرجاع كامل الطلب' : 'Full Order Refund'}</span>
                </label>
              </div>

              {refundType === 'partial' && (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {(currentOrder.items || []).map((item) => (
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
                      <div className="font-bold text-foreground">{formatCurrency(item.price)}</div>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-foreground block mb-1.5">
                  {locale === 'ar' ? 'سبب الإرجاع' : 'Return Reason'}
                </label>
                <select
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  className="w-full h-10 rounded-xl border border-border bg-background px-3 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
                >
                  <option value="damaged_defective">{locale === 'ar' ? 'المنتج تالف أو معيب' : 'Damaged or defective'}</option>
                  <option value="wrong_item_received">{locale === 'ar' ? 'استلمت منتجاً مختلفاً' : 'Wrong item received'}</option>
                  <option value="not_as_described">{locale === 'ar' ? 'لا يطابق الوصف' : 'Not as described'}</option>
                  <option value="changed_mind">{locale === 'ar' ? 'لم أعد بحاجة له' : 'No longer needed'}</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground block mb-1.5">
                  {locale === 'ar' ? 'تفاصيل إضافية' : 'Additional Notes'}
                </label>
                <textarea
                  value={refundCustomerNotes}
                  onChange={(e) => setRefundCustomerNotes(e.target.value)}
                  rows={2}
                  className="w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary focus:outline-none"
                  placeholder={locale === 'ar' ? 'أضف أي تفاصيل...' : 'Add details...'}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 border-t border-border">
              <AsaasButton
                onClick={() => setShowRefundModal(false)}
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
                      : 'Submit Refund'
                }
                dir={dir}
              />
            </div>
          </DialogContent>
        </Dialog>

        {/* ── Issue / Ticket Modal ────────────────────────────────────────── */}
        <Dialog open={showIssueModal} onOpenChange={setShowIssueModal}>
          <DialogContent className="max-w-md bg-card border-border rounded-3xl p-6 sm:p-8" dir={dir}>
            <DialogHeader>
              <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-3">
                <LifeBuoy className="size-6" />
              </div>
              <DialogTitle className="text-lg font-bold text-foreground">
                {locale === 'ar' ? 'الإبلاغ عن مشكلة في الطلب' : 'Report an Order Issue'}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-1">
                {locale === 'ar'
                  ? `تقديم بلاغ مباشر لخدمة العملاء بخصوص الطلب #${orderRef}`
                  : `Open a support ticket for order #${orderRef}`}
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
                  <option value="delivery_delay">{locale === 'ar' ? 'تأخر الشحنة' : 'Delivery delay'}</option>
                  <option value="damaged_goods">{locale === 'ar' ? 'منتج تالف' : 'Damaged goods'}</option>
                  <option value="missing_items">{locale === 'ar' ? 'نقص في المحتويات' : 'Missing items'}</option>
                  <option value="wrong_item">{locale === 'ar' ? 'منتج غير صحيح' : 'Wrong item'}</option>
                  <option value="billing_question">{locale === 'ar' ? 'استفسار مالي' : 'Billing question'}</option>
                  <option value="other">{locale === 'ar' ? 'استفسار آخر' : 'Other'}</option>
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
                  placeholder={locale === 'ar' ? 'اكتب عنواناً مختصراً...' : 'Brief subject...'}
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
                onClick={() => setShowIssueModal(false)}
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
          </DialogContent>
        </Dialog>
      </div>
    </section>
  )
}
