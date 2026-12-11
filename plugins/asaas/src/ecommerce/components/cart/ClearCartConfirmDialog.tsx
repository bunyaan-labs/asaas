'use client'

import React, { useRef } from 'react'
import { AlertTriangle, Trash2 } from 'lucide-react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AsaasButton,
} from '@/ui'

export interface ClearCartConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  itemCount: number
  onConfirm: () => void
}

/**
 * Confirmation modal shown before emptying the shopping cart so accidental
 * clicks on "Clear Cart" cannot immediately discard all items.
 */
export const ClearCartConfirmDialog: React.FC<ClearCartConfirmDialogProps> = ({
  open,
  onOpenChange,
  itemCount,
  onConfirm,
}) => {
  const { t, dir } = useLocale()
  const isRtl = dir === 'rtl'
  const cancelButtonRef = useRef<HTMLButtonElement>(null)

  const title = t('cart.clearCartConfirmTitle', isRtl ? 'تفريغ سلة المشتريات؟' : 'Empty your cart?')
  const description = t(
    'cart.clearCartConfirmDescription',
    isRtl
      ? 'هل أنت متأكد من رغبتك في إزالة جميع المنتجات من سلة المشتريات؟ لا يمكن التراجع عن هذا الإجراء.'
      : 'Are you sure you want to remove all items from your shopping cart? This action cannot be undone.',
  )
  const cancelLabel = t(
    'cart.clearCartCancelAction',
    t('common.cancel', isRtl ? 'الاحتفاظ بالمنتجات' : 'Keep Items'),
  )
  const confirmLabel = t(
    'cart.clearCartConfirmAction',
    t('cart.clearCart', isRtl ? 'نعم، تفريغ السلة' : 'Yes, Clear Cart'),
  )
  const itemsLabel =
    itemCount === 1
      ? t('cart.singleItem', isRtl ? 'منتج واحد' : '1 item')
      : t('cart.itemsCount', isRtl ? '{count} منتجات' : '{count} items').replace(
          '{count}',
          String(itemCount),
        )

  const handleConfirm = () => {
    onOpenChange(false)
    onConfirm()
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        dir={dir}
        onOpenAutoFocus={(e) => {
          // Keep initial focus on the safe cancel action so accidental Enter presses do not empty the cart.
          e.preventDefault()
          cancelButtonRef.current?.focus()
        }}
        className="z-[60] w-full max-w-[calc(100%-2rem)] gap-5 rounded-3xl border border-border bg-card p-6 text-card-foreground shadow-2xl sm:max-w-md"
      >
        <AlertDialogHeader className="place-items-start gap-3 text-start sm:group-data-[size=default]/alert-dialog-content:place-items-start sm:group-data-[size=default]/alert-dialog-content:text-start">
          <div className="flex items-center gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
              <AlertTriangle className="size-5" aria-hidden />
            </div>
            <div className="flex flex-col gap-1">
              <AlertDialogTitle className="text-lg font-bold text-foreground">
                {title}
              </AlertDialogTitle>
              {itemCount > 0 && (
                <span className="inline-flex w-fit items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                  {itemsLabel}
                </span>
              )}
            </div>
          </div>

          <AlertDialogDescription className="text-sm leading-relaxed text-muted-foreground">
            {description}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter className="-mx-6 -mb-6 mt-1 flex flex-col-reverse gap-2.5 rounded-b-3xl border-t border-border bg-muted/40 px-6 py-4 sm:flex-row sm:justify-end">
          <AsaasButton
            ref={cancelButtonRef as React.Ref<HTMLButtonElement>}
            type="button"
            variant="outline"
            size="medium"
            onClick={() => onOpenChange(false)}
            label={cancelLabel}
            dir={dir}
            data-testid="clear-cart-cancel-button"
          />
          <AsaasButton
            type="button"
            variant="destructive"
            size="medium"
            onClick={handleConfirm}
            icon={<Trash2 className="size-4" aria-hidden />}
            label={confirmLabel}
            dir={dir}
            data-testid="clear-cart-confirm-button"
          />
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export default ClearCartConfirmDialog
