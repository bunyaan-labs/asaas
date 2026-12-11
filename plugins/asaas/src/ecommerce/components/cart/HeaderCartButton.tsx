'use client'

import React from 'react'
import Link from 'next/link'
import { ShoppingCart } from 'lucide-react'
import { useCart } from '@/ecommerce/providers/Cart.provider'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { cn } from '@/core'
import { usePageUrl } from '@/core/hooks/usePageUrls'

export const HeaderCartButton: React.FC<{ className?: string }> = ({ className }) => {
  const { settings } = useAppSettings()
  const { totalCount, isLoaded } = useCart()
  const { dir, t } = useLocale()
  const isRtl = dir === 'rtl'
  const cartUrl = usePageUrl('cart')

  if (settings?.enableEcommerce === false) {
    return null
  }

  return (
    <Link
      href={cartUrl}
      dir={dir}
      className={cn(
        'relative inline-flex items-center justify-center rounded-full p-2 text-current opacity-85 transition-all hover:opacity-100 hover:bg-current/15 active:scale-95',
        className,
      )}
      aria-label={`Shopping cart with ${isLoaded ? totalCount : 0} items`}
      title={t('cart.title') ?? 'Shopping Cart'}
    >
      <ShoppingCart className="size-5" aria-hidden />
      {isLoaded && totalCount > 0 && (
        <span
          className={cn(
            'absolute -top-0.5 flex min-w-4 h-4 items-center justify-center rounded-full bg-header-foreground px-1 text-[10px] font-extrabold text-header-bg ring-2 ring-header-bg animate-in fade-in zoom-in duration-200',
            isRtl ? '-left-0.5' : '-right-0.5',
          )}
        >
          {totalCount > 99 ? '99+' : totalCount}
        </span>
      )}
    </Link>
  )
}

export default HeaderCartButton
