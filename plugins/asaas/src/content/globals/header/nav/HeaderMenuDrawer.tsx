'use client'

import type { Header as HeaderType } from '@/payload-types'
import React, { useState } from 'react'
import { ChevronDown, Menu, X } from 'lucide-react'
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
import {
  getHrefFromLink,
  getLocalizedLabel,
  hasHeaderDrawerContent,
  isActiveHref,
  isHeaderDropdownItem,
  isHeaderNavItemActive,
} from './shared'
import type { HeaderNavItem } from './shared'
import { AsaasButton } from '@/ui'
import { resolveButtonFieldProps } from '@/core'
import { HeaderSearch } from '@/content/globals/header/HeaderSearch'
import { ThemeSwitcher } from '../ThemeSwitcher'

type Props = {
  backgroundColorStyle?: string | null
  textColorStyle?: string | null
  pathname: string
  navItems: HeaderNavItem[]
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
  showThemeModes,
  languages,
  currencies,
  menuTitle,
  searchPlaceholder,
  locale,
}) => {
  const [open, setOpen] = useState(false)
  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>({})
  const isRTL = locale === 'ar'

  const hasDrawerContent = hasHeaderDrawerContent({
    navItems,
    ctas,
    showSearch,
    showLanguage,
    showCurrency,
    showThemeModes,
    languages,
    currencies,
  })

  if (!hasDrawerContent) {
    return null
  }

  const hasLanguageAndCurrency = Boolean(showLanguage && showCurrency)

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          data-testid="header-mobile-menu-trigger"
          aria-label={menuTitle}
          className="text-header-foreground opacity-90 hover:opacity-100 hover:bg-header-foreground/15 hover:text-header-foreground"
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

          {navItems.length > 0 ? (
            <div className="flex flex-col mt-2 gap-1.5">
              {navItems.map((item, i) => {
                const { link, children } = item
                const itemKey = item.id || `nav-${i}`
                const isMenu = isHeaderDropdownItem(item)
                const href = getHrefFromLink(link)
                const itemLabel = getLocalizedLabel(link?.label, locale)
                const itemActive = isHeaderNavItemActive(pathname, item)

                if (isMenu) {
                  const isExpanded =
                    expandedMenus[itemKey] !== undefined ? expandedMenus[itemKey] : itemActive

                  return (
                    <div key={itemKey} className="pb-1.5 border-b border-border last:border-none">
                      <button
                        type="button"
                        data-nav-item-type="menu"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedMenus((prev) => ({
                            ...prev,
                            [itemKey]: !isExpanded,
                          }))
                        }
                        className={`flex items-center justify-between w-full rounded-lg border px-3 py-2.5 text-sm transition-colors cursor-pointer ${
                          itemActive
                            ? 'bg-primary/10 text-primary border-primary/25 font-semibold'
                            : 'bg-surface/70 text-foreground border-border/70 hover:bg-accent hover:text-accent-foreground font-medium'
                        }`}
                      >
                        <span className="truncate">{itemLabel || 'Menu'}</span>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                            itemActive ? 'text-primary' : 'text-muted-foreground'
                          } ${isExpanded ? 'rotate-180' : ''}`}
                        />
                      </button>

                      {isExpanded ? (
                        <div className="border-s-2 border-primary/35 ps-3 ms-2.5 mt-1.5 mb-1 flex flex-col gap-1">
                          {href && !children.some((c) => getHrefFromLink(c.link) === href) ? (
                            <CMSLink
                              {...link}
                              appearance="inline"
                              onClick={() => setOpen(false)}
                              className={`block rounded-md px-2.5 py-1.5 text-sm transition-colors border-b border-border/60 mb-0.5 ${
                                isActiveHref(pathname, href)
                                  ? 'bg-primary/10 text-primary font-semibold'
                                  : 'text-foreground font-medium hover:bg-accent hover:text-accent-foreground'
                              }`}
                            />
                          ) : null}
                          {children.map((child, childIdx) => {
                            const childHref = getHrefFromLink(child.link)
                            const childActive = childHref ? isActiveHref(pathname, childHref) : false
                            const childDescription = getLocalizedLabel(child.description, locale)
                            return (
                              <div key={child.id || `child-${childIdx}`}>
                                {childHref ? (
                                  <CMSLink
                                    {...child.link}
                                    appearance="inline"
                                    onClick={() => setOpen(false)}
                                    className={`block rounded-md px-2.5 py-1.5 text-sm transition-colors ${
                                      childActive
                                        ? 'bg-primary/10 text-primary font-semibold'
                                        : 'text-foreground/90 font-normal hover:bg-accent hover:text-accent-foreground'
                                    }`}
                                  />
                                ) : (
                                  <span className="block px-2.5 py-1.5 text-sm text-muted-foreground">
                                    {getLocalizedLabel(child.link?.label, locale)}
                                  </span>
                                )}
                                {childDescription ? (
                                  <p className="text-xs text-muted-foreground px-2.5 pb-1 leading-snug">
                                    {childDescription}
                                  </p>
                                ) : null}
                              </div>
                            )
                          })}
                        </div>
                      ) : null}
                    </div>
                  )
                }

                const active = href ? isActiveHref(pathname, href) : false

                return (
                  <div key={itemKey} className="pb-1 border-b border-border last:border-none">
                    {href ? (
                      <CMSLink
                        {...link}
                        data-nav-item-type="link"
                        appearance="inline"
                        onClick={() => setOpen(false)}
                        className={`flex items-center w-full rounded-md px-2 py-2.5 text-sm transition-colors ${
                          active
                            ? 'text-primary font-semibold'
                            : 'text-foreground/90 font-medium hover:bg-accent/60 hover:text-accent-foreground'
                        }`}
                      />
                    ) : (
                      <span
                        data-nav-item-type="link"
                        className="flex items-center w-full px-2 py-2.5 text-sm font-medium text-muted-foreground"
                      >
                        {itemLabel}
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          ) : null}

          {showLanguage || showCurrency ? (
            <div
              className={`pt-2 border-t grid gap-2 ${
                hasLanguageAndCurrency ? 'grid-cols-2' : 'grid-cols-1'
              }`}
            >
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
                      label={
                        getLocalizedLabel(cta.button?.link?.label, locale) ||
                        getLocalizedLabel(cta.button?.label, locale)
                      }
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
