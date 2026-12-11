/**
 * AsaasModal — A versatile modal/dialog component with variant support, confirmation actions, and smooth animations.
 *
 * Features:
 * - Multiple semantic variants: 'default', 'info', 'success', 'warning', 'danger' (each with its own icon).
 * - Configurable sizes: 'sm', 'md', 'lg', 'xl'.
 * - Optional confirm/cancel action buttons using AsaasButton.
 * - Backdrop blur overlay with click-to-close.
 * - Automatically disables body scroll when open.
 *
 * @example Basic modal with custom content:
 * ```tsx
 * <AsaasModal isOpen={isOpen} onClose={() => setIsOpen(false)} title="My Modal">
 *   <p>Modal content goes here.</p>
 * </AsaasModal>
 * ```
 *
 * @example Confirmation dialog (e.g. delete action):
 * ```tsx
 * <AsaasModal
 *   isOpen={showConfirm}
 *   onClose={() => setShowConfirm(false)}
 *   title="Delete Item"
 *   description="Are you sure you want to delete this item? This action cannot be undone."
 *   variant="danger"
 *   onConfirm={handleDelete}
 *   confirmLabel="Delete"
 *   cancelLabel="Cancel"
 *   confirmVariant="destructive"
 *   isLoading={deleting}
 * >
 *   {null}
 * </AsaasModal>
 * ```
 *
 * @prop {boolean}  isOpen          - Controls modal visibility.
 * @prop {function} onClose         - Callback when the modal is dismissed (backdrop click or close button).
 * @prop {string}   title           - Optional header title.
 * @prop {ReactNode} children       - Modal body content.
 * @prop {'default'|'info'|'success'|'warning'|'danger'} variant - Semantic variant with matching icon. Defaults to 'default'.
 * @prop {'sm'|'md'|'lg'|'xl'} size - Modal width. Defaults to 'md'.
 * @prop {boolean}  showCloseButton - Show the X close button. Defaults to `true`.
 * @prop {string}   className       - Additional CSS classes for the modal panel.
 * @prop {ReactNode} description    - Optional description text below the title.
 * @prop {function} onConfirm       - If provided, renders confirm/cancel buttons at the bottom.
 * @prop {string}   confirmLabel    - Label for the confirm button. Defaults to 'Confirm'.
 * @prop {string}   cancelLabel     - Label for the cancel button. Defaults to 'Cancel'.
 * @prop {string}   confirmVariant  - AsaasButton variant for the confirm button. Defaults to 'primary'.
 * @prop {boolean}  isLoading       - Shows loading state on the confirm button. Defaults to `false`.
 */
'use client'

import React, { useEffect } from 'react'
import {
  X,
  AlertTriangle,
  CheckCircle,
  Info,
  AlertCircle,
} from 'lucide-react'
import { cn } from '@/core'
import { AsaasButton } from '../components/AsaasButton'

interface AsaasModalProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  children: React.ReactNode
  variant?: 'default' | 'info' | 'success' | 'warning' | 'danger'
  size?: 'sm' | 'md' | 'lg' | 'xl'
  showCloseButton?: boolean
  className?: string
  description?: React.ReactNode
  onConfirm?: () => void | Promise<void>
  confirmLabel?: string
  cancelLabel?: string
  confirmVariant?: 'primary' | 'secondary' | 'destructive' | 'outline' | 'ghost' | 'link'
  isLoading?: boolean
}

export const AsaasModal: React.FC<AsaasModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  variant = 'default',
  size = 'md',
  showCloseButton = true,
  className,
  description,
  onConfirm,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmVariant = 'primary',
  isLoading = false,
}) => {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [isOpen])

  if (!isOpen) return null

  const sizeClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-2xl',
  }

  const iconColors = {
    default: 'text-primary',
    info: 'text-blue-500',
    success: 'text-emerald-500',
    warning: 'text-amber-500',
    danger: 'text-destructive',
  }

  const getVariantIcon = () => {
    switch (variant) {
      case 'info':
        return <Info className={cn('h-6 w-6', iconColors.info)} />
      case 'success':
        return <CheckCircle className={cn('h-6 w-6', iconColors.success)} />
      case 'warning':
        return <AlertTriangle className={cn('h-6 w-6', iconColors.warning)} />
      case 'danger':
        return <AlertCircle className={cn('h-6 w-6', iconColors.danger)} />
      default:
        return null
    }
  }

  return (
    <div className="!fixed !inset-0 !z-[9999] flex min-h-screen w-screen items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="absolute inset-0 cursor-default" onClick={onClose} />

      <div
        className={cn(
          'relative w-full rounded-3xl border border-border/80 bg-card p-6 shadow-2xl transition-all duration-300 md:p-8 animate-in scale-in-95 duration-200 flex flex-col',
          sizeClasses[size],
          className,
        )}
      >
        {showCloseButton && (
          <button
            onClick={onClose}
            className="absolute right-4 top-4 rounded-full bg-muted/60 p-2 text-muted-foreground hover:bg-destructive hover:text-white transition-all duration-200"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        {(title || variant !== 'default') && (
          <div className="flex items-center gap-3 mb-4 pr-8">
            {getVariantIcon()}
            {title && (
              <h4 className="text-xl font-bold text-foreground leading-tight tracking-tight">
                {title}
              </h4>
            )}
          </div>
        )}

        <div className="text-sm text-muted-foreground flex-grow">
          {description ? <div className="mb-6 leading-relaxed">{description}</div> : null}
          {children}
        </div>

        {onConfirm ? (
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <AsaasButton
              type="button"
              variant="outline"
              size="medium"
              label={cancelLabel}
              onClick={onClose}
              disabled={isLoading}
            />
            <AsaasButton
              type="button"
              variant={confirmVariant}
              size="medium"
              label={confirmLabel}
              onClick={() => void onConfirm()}
              loading={isLoading}
            />
          </div>
        ) : null}
      </div>
    </div>
  )
}

export default AsaasModal
