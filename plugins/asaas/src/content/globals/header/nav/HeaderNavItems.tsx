'use client'

import React from 'react'
import { ChevronDown } from 'lucide-react'
import {
  CMSLink,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/ui'
import { useHeaderTheme } from '@/theme/providers/HeaderTheme.provider'
import {
  getHrefFromLink,
  getLocalizedLabel,
  isActiveHref,
  isHeaderDropdownItem,
  isHeaderNavItemActive,
  type HeaderNavItem,
} from './shared'

type HeaderNavItemsProps = {
  navItems: HeaderNavItem[]
  pathname: string
  locale: string
  dir: 'ltr' | 'rtl'
}

export const HeaderNavItems: React.FC<HeaderNavItemsProps> = ({
  navItems,
  pathname,
  locale,
  dir,
}) => {
  const { headerTheme } = useHeaderTheme()

  const menuContentStyle: React.CSSProperties = {
    backgroundColor: 'color-mix(in srgb, var(--header-bg, var(--primary)) 96%, transparent)',
    color: 'var(--header-foreground, var(--primary-foreground))',
    borderColor:
      'color-mix(in srgb, var(--header-foreground, var(--primary-foreground)) 18%, transparent)',
  }

  return (
    <>
      {navItems.map((item, i) => {
        const key = item.id || `nav-${i}`
        const { link, children } = item
        const href = getHrefFromLink(link)
        const label = getLocalizedLabel(link?.label, locale)

        // 1-level dropdown menu — clearly distinguished from direct links and styled with Header theme tokens
        if (isHeaderDropdownItem(item)) {
          const active = isHeaderNavItemActive(pathname, item)
          const showParentOverview =
            Boolean(href) && !children.some((child) => getHrefFromLink(child.link) === href)

          return (
            <DropdownMenu key={key}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  data-nav-item-type="menu"
                  aria-haspopup="menu"
                  className={`group inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[14px] text-header-foreground transition-colors cursor-pointer ${
                    active
                      ? 'bg-header-foreground/20 border-header-foreground/35 font-semibold opacity-100'
                      : 'bg-header-foreground/10 border-header-foreground/20 hover:bg-header-foreground/15 hover:border-header-foreground/30 data-[state=open]:bg-header-foreground/20 data-[state=open]:border-header-foreground/35 font-medium opacity-95 hover:opacity-100'
                  }`}
                >
                  <span>{label || 'Menu'}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className="w-3.5 h-3.5 shrink-0 opacity-85 transition-transform duration-200 group-data-[state=open]:rotate-180"
                  />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align={dir === 'rtl' ? 'end' : 'start'}
                sideOffset={8}
                data-slot="header-nav-menu-content"
                style={menuContentStyle}
                {...(headerTheme ? { 'data-theme': headerTheme } : {})}
                className="w-auto min-w-[14rem] max-w-[19rem] p-1.5 bg-header-bg/95 text-header-foreground border border-header-foreground/20 rounded-xl shadow-xl backdrop-blur-md ring-0 transition-colors duration-200"
              >
                {showParentOverview && link ? (
                  <>
                    <DropdownMenuItem asChild>
                      <CMSLink
                        {...link}
                        appearance="inline"
                        className={`flex w-full flex-col items-start rounded-lg px-3 py-2 text-[14px] transition-colors cursor-pointer focus:bg-header-foreground/15 focus:text-header-foreground data-[highlighted]:bg-header-foreground/15 data-[highlighted]:text-header-foreground ${
                          href && isActiveHref(pathname, href)
                            ? 'font-semibold bg-header-foreground/20 text-header-foreground'
                            : 'font-medium text-header-foreground/95'
                        }`}
                      />
                    </DropdownMenuItem>
                    <DropdownMenuSeparator className="my-1 bg-header-foreground/15" />
                  </>
                ) : null}

                {children.map((child, childIdx) => {
                  const childKey = child.id || `child-${childIdx}`
                  const childHref = getHrefFromLink(child.link)
                  const childActive = childHref ? isActiveHref(pathname, childHref) : false
                  const childLabel = getLocalizedLabel(child.link?.label, locale)
                  const childDescription = getLocalizedLabel(child.description, locale)

                  if (!childHref) {
                    return (
                      <div
                        key={childKey}
                        className="px-3 py-2 text-[13px] text-header-foreground/65 cursor-default"
                      >
                        <div className="font-medium">{childLabel}</div>
                        {childDescription ? (
                          <div className="text-xs text-header-foreground/55 mt-0.5 line-clamp-2">
                            {childDescription}
                          </div>
                        ) : null}
                      </div>
                    )
                  }

                  return (
                    <DropdownMenuItem key={childKey} asChild>
                      <CMSLink
                        {...child.link}
                        appearance="inline"
                        className={`flex w-full flex-col items-start rounded-lg px-3 py-2 text-[14px] transition-colors cursor-pointer focus:bg-header-foreground/15 focus:text-header-foreground data-[highlighted]:bg-header-foreground/15 data-[highlighted]:text-header-foreground ${
                          childActive
                            ? 'font-semibold bg-header-foreground/20 text-header-foreground'
                            : 'font-medium text-header-foreground/90'
                        }`}
                      >
                        {childDescription ? (
                          <span className="text-xs font-normal text-header-foreground/75 mt-0.5 line-clamp-2">
                            {childDescription}
                          </span>
                        ) : null}
                      </CMSLink>
                    </DropdownMenuItem>
                  )
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }

        // Direct link — clean inline text with hover/active bottom underline
        const active = href ? isActiveHref(pathname, href) : false
        return (
          <span key={key} data-nav-item-type="link" className="relative group">
            {href ? (
              <CMSLink
                {...link}
                appearance="inline"
                className={`text-[14px] text-header-foreground transition-opacity ${
                  active ? 'opacity-100 font-semibold' : 'font-medium opacity-85 hover:opacity-100'
                }`}
              />
            ) : (
              <span className="text-[14px] font-medium text-header-foreground opacity-80">
                {label}
              </span>
            )}
            {href ? (
              <span
                className={`absolute -bottom-1 left-0 h-0.5 rounded-full bg-header-foreground transition-all duration-200 ${
                  active ? 'w-full' : 'w-0 group-hover:w-full'
                }`}
              />
            ) : null}
          </span>
        )
      })}
    </>
  )
}
