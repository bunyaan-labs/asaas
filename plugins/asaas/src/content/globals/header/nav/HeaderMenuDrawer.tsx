'use client'

import type { Header as HeaderType } from '@/payload-types'
import React, { useState } from 'react'
import { Menu, X } from 'lucide-react'
import { CMSLink } from '@/ui'
import { Button } from '@/ui'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/ui'
import { CurrencyMenu } from './CurrencyMenu'
import { LanguageMenu } from './LanguageMenu'
import { getHrefFromLink, isActiveHref, getLocalizedLabel } from './shared'
import type { HeaderNavItemLink } from './shared'
import { AsaasButton } from '@/ui'
import { resolveButtonFieldProps } from '@/core'
import { HeaderSearch } from '@/content/globals/header/HeaderSearch'
import { ThemeSwitcher } from '../ThemeSwitcher'

type Props = {
  backgroundColorStyle?: string | null
  textColorStyle?: string | null
  pathname: string
  navItems: { link: HeaderNavItemLink }[]
  ctas: NonNullable<HeaderType['ctas']>
  showSearch: boolean
  showLanguage: boolean
  showCurrency: boolean
  showCart?: boolean
  showThemeModes: boolean
  languages: string[]
  currencies: string[]
  isLoggedIn: boolean
  menuTitle: string
  searchPlaceholder: string
  locale: string
}

export const HeaderMenuDrawer: React.FC<Props> = ({
  pathname,
  navItems,
  ctas,
  showSearch,
  showLanguage,
  showCurrency,
  showCart = true,
  showThemeModes,
  languages,
  currencies,
  menuTitle,
  searchPlaceholder,
  locale,
  isLoggedIn,
}) => {
  const [open, setOpen] = useState(false)
  const isRTL = locale === 'ar'

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="text-current opacity-85 hover:opacity-100 hover:bg-current/15 hover:text-current"
        >
          <Menu className="w-5 h-5" />
        </Button>
      </DrawerTrigger>
      <DrawerContent
        data-vaul-drawer-direction={isRTL ? 'left' : 'right'}
        className="p-0 bg-background text-foreground border-border"
      >
        <DrawerHeader className="flex-row items-center justify-between">
          <DrawerTitle className="sr-only">{menuTitle}</DrawerTitle>
          <div className="flex-1 flex justify-start">{showThemeModes && <ThemeSwitcher />}</div>
          <DrawerClose asChild>
            <Button variant="ghost" size="icon" className="opacity-80 hover:opacity-100">
              <X className="w-5 h-5" />
            </Button>
          </DrawerClose>
        </DrawerHeader>

        <div className="p-4 flex flex-col gap-3">
          {showSearch && (
            <div className="flex flex-col gap-2">
              <HeaderSearch
                placeholder={searchPlaceholder}
                isRTL={isRTL}
                variant="mobile"
                onResultClick={() => setOpen(false)}
              />
            </div>
          )}

          <div className="flex flex-col mt-2">
            {navItems.map(({ link }, i) => {
              const href = getHrefFromLink(link)
              const active = href ? isActiveHref(pathname, href) : false

              return (
                <div key={i} className="border-b border-current/10 last:border-none">
                  {href ? (
                    <CMSLink
                      {...link}
                      appearance="inline"
                      onClick={() => setOpen(false)}
                      className="flex items-center w-full py-2 text-sm font-medium opacity-80 hover:opacity-100 transition-opacity"
                    />
                  ) : (
                    <span className="flex items-center w-full py-2 text-sm font-medium opacity-50">
                      {link?.label}
                    </span>
                  )}
                </div>
              )
            })}
          </div>

          {showLanguage || showCurrency ? (
            <div className="pt-2 border-t grid grid-cols-2 gap-2">
              {showLanguage ? (
                <LanguageMenu
                  languages={languages}
                  triggerClassName="w-full justify-between px-3 py-2 rounded-lg border bg-background/50 h-10 "
                  contentClassName="w-[var(--radix-dropdown-menu-trigger-width)]"
                  onSelect={() => setOpen(false)}
                />
              ) : null}
              {showCurrency ? (
                <CurrencyMenu
                  currencies={currencies}
                  triggerClassName="w-full justify-between px-3 py-2 rounded-lg border bg-background/50 h-10"
                  contentClassName="w-[var(--radix-dropdown-menu-trigger-width)]"
                  onSelect={() => setOpen(false)}
                />
              ) : null}
            </div>
          ) : null}

          {ctas.length ? (
            <div className="pt-2 border-t w-full flex flex-col gap-4">
              {ctas.map((cta: any, idx) => {
                const href = getHrefFromLink(cta.button?.link)

                if (href) {
                  const primaryProps = resolveButtonFieldProps(cta.button, {
                    variant: 'primary',
                    size: 'medium',
                  })
                  const fallbackIcon = !primaryProps.icon
                    ? resolveButtonFieldProps({ icon: cta.icon }).icon
                    : undefined
                  return (
                    <AsaasButton
                      key={idx}
                      label={getLocalizedLabel(cta.button?.link?.label, locale) || getLocalizedLabel(cta.button?.label, locale)}
                      {...primaryProps}
                      {...(fallbackIcon ? { icon: fallbackIcon } : {})}
                      href={href}
                      className="w-full justify-center"
                      onClick={() => setOpen(false)}
                    />
                  )
                }
                return null
              })}
            </div>
          ) : null}
        </div>
      </DrawerContent>
    </Drawer>
  )
}
