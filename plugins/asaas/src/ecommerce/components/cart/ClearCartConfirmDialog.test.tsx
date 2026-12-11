import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n } from '@/essentials/i18n'

const localeState = {
  locale: 'en',
  dir: 'ltr' as 'ltr' | 'rtl',
}

const capturedHandlers: {
  buttons: Record<string, { onClick?: () => void; variant?: string; label?: React.ReactNode }>
  onOpenChange?: (open: boolean) => void
  onOpenAutoFocus?: (e: { preventDefault: () => void }) => void
} = {
  buttons: {},
}

function resolveKey(dict: Record<string, any>, key: string): string | undefined {
  const [ns, ...rest] = key.split('.')
  const section = dict?.[ns]
  if (typeof section === 'string') return section
  if (section && typeof section === 'object' && rest.length) {
    const val = section[rest.join('.')]
    if (typeof val === 'string') return val
  }
  return undefined
}

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    locale: localeState.locale,
    dir: localeState.dir,
    t: (key: string, fallback?: string) => {
      const activeDict = (i18n[localeState.locale] || {}) as Record<string, any>
      const enDict = (i18n.en || {}) as Record<string, any>
      return resolveKey(activeDict, key) ?? resolveKey(enDict, key) ?? fallback ?? key
    },
  }),
}))

vi.mock('@/ui', () => ({
  AlertDialog: ({ open, onOpenChange, children }: any) => {
    capturedHandlers.onOpenChange = onOpenChange
    return open ? <div data-slot="alert-dialog">{children}</div> : null
  },
  AlertDialogContent: ({ children, dir, onOpenAutoFocus, className }: any) => {
    capturedHandlers.onOpenAutoFocus = onOpenAutoFocus
    return (
      <div role="alertdialog" aria-modal="true" dir={dir} className={className}>
        {children}
      </div>
    )
  },
  AlertDialogHeader: ({ children, className }: any) => (
    <div data-slot="alert-dialog-header" className={className}>
      {children}
    </div>
  ),
  AlertDialogTitle: ({ children, className }: any) => (
    <h2 data-slot="alert-dialog-title" className={className}>
      {children}
    </h2>
  ),
  AlertDialogDescription: ({ children, className }: any) => (
    <p data-slot="alert-dialog-description" className={className}>
      {children}
    </p>
  ),
  AlertDialogFooter: ({ children, className }: any) => (
    <div data-slot="alert-dialog-footer" className={className}>
      {children}
    </div>
  ),
  AsaasButton: React.forwardRef<HTMLButtonElement, any>(
    ({ onClick, label, variant, dir, 'data-testid': testId }, _ref) => {
      if (testId) {
        capturedHandlers.buttons[testId] = { onClick, variant, label }
      }
      return (
        <button
          type="button"
          data-testid={testId}
          data-variant={variant}
          dir={dir}
          onClick={onClick}
        >
          {label}
        </button>
      )
    },
  ),
}))

import { ClearCartConfirmDialog } from './ClearCartConfirmDialog'

describe('ClearCartConfirmDialog', () => {
  beforeEach(() => {
    localeState.locale = 'en'
    localeState.dir = 'ltr'
    capturedHandlers.buttons = {}
    capturedHandlers.onOpenChange = undefined
    capturedHandlers.onOpenAutoFocus = undefined
  })

  it('renders nothing when closed', () => {
    const html = renderToStaticMarkup(
      <ClearCartConfirmDialog
        open={false}
        onOpenChange={vi.fn()}
        itemCount={3}
        onConfirm={vi.fn()}
      />,
    )

    expect(html).toBe('')
  })

  it('renders English LTR confirmation dialog copy, item count, cancel and destructive confirm buttons', () => {
    const html = renderToStaticMarkup(
      <ClearCartConfirmDialog
        open={true}
        onOpenChange={vi.fn()}
        itemCount={3}
        onConfirm={vi.fn()}
      />,
    )

    expect(html).toContain('role="alertdialog"')
    expect(html).toContain('dir="ltr"')
    expect(html).toContain('Empty your cart?')
    expect(html).toContain(
      'Are you sure you want to remove all items from your shopping cart? This action cannot be undone.',
    )
    expect(html).toContain('3 items')
    expect(html).toContain('Keep Items')
    expect(html).toContain('Yes, Clear Cart')
    expect(capturedHandlers.buttons['clear-cart-cancel-button']?.variant).toBe('outline')
    expect(capturedHandlers.buttons['clear-cart-confirm-button']?.variant).toBe('destructive')
  })

  it('renders Arabic RTL confirmation copy and singular item label', () => {
    localeState.locale = 'ar'
    localeState.dir = 'rtl'

    const html = renderToStaticMarkup(
      <ClearCartConfirmDialog
        open={true}
        onOpenChange={vi.fn()}
        itemCount={1}
        onConfirm={vi.fn()}
      />,
    )

    expect(html).toContain('dir="rtl"')
    expect(html).toContain('تفريغ سلة المشتريات؟')
    expect(html).toContain('منتج واحد')
    expect(html).toContain('الاحتفاظ بالمنتجات')
    expect(html).toContain('نعم، تفريغ السلة')
  })

  it('closes without calling onConfirm when cancelled, and closes + calls onConfirm when confirmed', () => {
    const onOpenChange = vi.fn()
    const onConfirm = vi.fn()

    renderToStaticMarkup(
      <ClearCartConfirmDialog
        open={true}
        onOpenChange={onOpenChange}
        itemCount={2}
        onConfirm={onConfirm}
      />,
    )

    // Cancel path
    capturedHandlers.buttons['clear-cart-cancel-button']?.onClick?.()
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onConfirm).not.toHaveBeenCalled()

    onOpenChange.mockReset()
    onConfirm.mockReset()

    // Confirm path
    capturedHandlers.buttons['clear-cart-confirm-button']?.onClick?.()
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })
})
