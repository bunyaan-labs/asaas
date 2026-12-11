'use client'

import React from 'react'
import Link from 'next/link'
import { CMSLink } from '@/ui'
import { AsaasButton } from '@/ui'
import { resolveButtonFieldProps } from '@/core'
import { BrandLogo } from '@/content/globals/shared/BrandLogo'
import { CurrencyMenu } from './CurrencyMenu'
import { LanguageMenu } from './LanguageMenu'
import { HeaderMenuDrawer } from './HeaderMenuDrawer'
import {
  getHrefFromLink,
  isActiveHref,
  getLocalizedLabel,
  resolveHeaderCtaButtonProps,
} from './shared'
import type { HeaderNavVariantProps } from './types'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { HeaderSearch } from '@/content/globals/header/HeaderSearch'
import { ThemeSwitcher } from '../ThemeSwitcher'
import { HeaderCartButton } from '@/ecommerce/components/cart/HeaderCartButton'
import { HeaderNotificationBell } from '@/accounts/components/account/HeaderNotificationBell'

export const HeaderNavVariantC: React.FC<HeaderNavVariantProps> = ({
  logoURL,
  darkLogoURL,
  siteTitle,
  showSiteTitle,
  pathname,
  navItems,
  ctas,
  showSearch,
  showLanguage,
  showCurrency,
  showCart = true,
  showThemeModes,
  showNotifications = true,
  languages,
  currencies,
  isLoggedIn,
}) => {
  const { locale, dir, t } = useLocale()
  return (
    <nav className="bg-transparent text-inherit w-full transition-colors duration-300">
      <div className="container">
        <div className="flex items-center h-16 bg-transparent text-inherit xl:hidden justify-between transition-colors duration-300">
          <Link className="flex items-center gap-2.5 sm:gap-3" href="/">
            <BrandLogo
              surface="header"
              logoURL={logoURL}
              darkLogoURL={darkLogoURL}
              siteName={siteTitle}
              showSiteName={showSiteTitle}
            />
          </Link>
          <div className="flex items-center gap-1 xl:hidden">
            {showNotifications && isLoggedIn ? <HeaderNotificationBell isLoggedIn={isLoggedIn} /> : null}
            {showCart ? <HeaderCartButton /> : null}
            <HeaderMenuDrawer
              pathname={pathname}
              navItems={navItems}
              ctas={ctas}
              showSearch={showSearch}
              showLanguage={showLanguage}
              showCurrency={showCurrency}
              showCart={showCart}
              showThemeModes={showThemeModes}
              languages={languages}
              currencies={currencies}
              isLoggedIn={isLoggedIn}
              menuTitle={t('common.menu')}
              searchPlaceholder={t('search.inputPlaceholder', t('common.search'))}
              locale={locale}
            />
          </div>
        </div>

        <div className="hidden xl:flex h-16 items-center gap-4 relative">
          <div className="flex flex-1 items-center gap-6">
            {navItems.map(({ link }, i) => {
              const href = getHrefFromLink(link)
              const active = href ? isActiveHref(pathname, href) : false

              return (
                <span key={i} className="relative group">
                  {href ? (
                    <CMSLink
                      {...link}
                      appearance="inline"
                      className={`text-[14px] text-current transition-opacity ${
                        active ? 'opacity-100 font-semibold' : 'font-medium opacity-85 hover:opacity-100'
                      }`}
                    />
                  ) : (
                    <span className="text-[14px] font-medium text-current opacity-80">
                      {link?.label}
                    </span>
                  )}
                  {href ? (
                    <span
                      className={`absolute -bottom-1 left-0 h-0.5 rounded-full bg-current transition-all duration-200 ${
                        active ? 'w-full' : 'w-0 group-hover:w-full'
                      }`}
                    />
                  ) : null}
                </span>
              )
            })}
          </div>

          <div className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center">
            <Link className="flex items-center gap-2.5 sm:gap-3" href="/">
              <BrandLogo
                surface="header"
                logoURL={logoURL}
                darkLogoURL={darkLogoURL}
                siteName={siteTitle}
                showSiteName={showSiteTitle}
              />
            </Link>
          </div>

          <div className="flex flex-1 items-center justify-end gap-2">
            {showLanguage || showCurrency || showCart || showThemeModes || (showNotifications && isLoggedIn) ? (
              <div className="hidden sm:flex items-center justify-center gap-1 mr-1">
                {showLanguage ? (
                  <span className="px-1.5 py-1 rounded-full hover:bg-current/15 transition-colors">
                    <LanguageMenu languages={languages} />
                  </span>
                ) : null}
                {showCurrency ? (
                  <span className="px-1.5 py-1 rounded-full hover:bg-current/15 transition-colors">
                    <CurrencyMenu currencies={currencies} />
                  </span>
                ) : null}
                {showNotifications && isLoggedIn ? (
                  <span className="flex items-center justify-center">
                    <HeaderNotificationBell isLoggedIn={isLoggedIn} />
                  </span>
                ) : null}
                {showCart ? (
                  <span className="flex items-center justify-center">
                    <HeaderCartButton />
                  </span>
                ) : null}
                {showThemeModes ? (
                  <span className="flex items-center justify-center">
                    <ThemeSwitcher />
                  </span>
                ) : null}
              </div>
            ) : null}

            {showSearch ? (
              <div className="hidden sm:block w-64">
                <HeaderSearch
                  placeholder={t('search.inputPlaceholder', t('common.search'))}
                  isRTL={dir === 'rtl'}
                  variant="desktop"
                />
              </div>
            ) : null}

            {ctas.length
              ? ctas.map((cta: any, idx) => {
                  const href = getHrefFromLink(cta.button?.link)
                  const label = getLocalizedLabel(cta.button?.link?.label, locale)
                  const buttonProps = resolveHeaderCtaButtonProps(
                    resolveButtonFieldProps(cta.button, {
                      variant: 'primary',
                      size: 'medium',
                    }),
                  )

                  return href ? (
                    <AsaasButton
                      key={idx}
                      href={href}
                      label={label}
                      {...buttonProps}
                    />
                  ) : (
                    <AsaasButton
                      key={idx}
                      onClick={cta.button?.link?.onClick}
                      label={label}
                      {...buttonProps}
                    />
                  )
                })
              : null}
          </div>
        </div>
      </div>
    </nav>
  )
}
