'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useLocale } from '@/essentials/providers/Locale.provider'
import type { Footer, Setting } from '@/payload-types'
import { CMSLink, MultilineText } from '@/ui'
import { Mail, MapPin, Phone, MessageCircle } from 'lucide-react'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { resolveSocialLinkItem, SocialLinkIcon } from './socialLinks'

type FooterClientProps = {
  footerData: Footer
  logoURL: string | null
  darkLogoURL?: string | null
  siteName: string | null
  settingsSocialLinks?: Setting['socialLinks']
  contactInfo?: {
    phone?: string | null
    email?: string | null
    whatsapp?: string | null
    address?: string | null
  }
}

type FooterMenuSection = {
  id?: string | null
  blockType: 'menu'
  title?: string | null
  items?: Array<{
    id?: string | null
    link: React.ComponentProps<typeof CMSLink>
  }> | null
}

type FooterContactSection = {
  id?: string | null
  blockType: 'contact'
  title?: string | null
}

type FooterSocialSection = {
  id?: string | null
  blockType: 'social'
  title?: string | null
}

type FooterSection = FooterMenuSection | FooterContactSection | FooterSocialSection

const SECTIONS_GRID_COLS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-2 lg:grid-cols-4',
}

export function FooterClient({
  footerData,
  logoURL,
  darkLogoURL,
  siteName,
  settingsSocialLinks,
  contactInfo,
}: FooterClientProps) {
  const { t, locale } = useLocale()
  const { settings } = useAppSettings()

  if ((footerData as any)?.hideFooter === true) {
    return null
  }

  const about = footerData?.about || null

  // Both Contact Block and Footer strictly read contact details from Website Settings (Contact Info tab)
  const contact = {
    address: settings?.address || contactInfo?.address || null,
    phone: settings?.phone || contactInfo?.phone || null,
    whatsapp: settings?.whatsapp || contactInfo?.whatsapp || null,
    email: settings?.email || contactInfo?.email || null,
  }
  const hasContactInfo = Boolean(
    contact.address || contact.phone || contact.whatsapp || contact.email,
  )
  const socialLinks = settingsSocialLinks || []
  const copyrightText = footerData?.copyright || null
  const showSiteName = footerData?.showSiteName ?? true

  const rawSections: FooterSection[] = Array.isArray((footerData as any)?.sections)
    ? (footerData as any).sections
    : []

  const visibleSections = rawSections.filter((section) => {
    if (section.blockType === 'menu') return Boolean(section.items?.length)
    if (section.blockType === 'contact') return hasContactInfo
    if (section.blockType === 'social') return socialLinks.length > 0
    return false
  })

  const sectionGridClass =
    SECTIONS_GRID_COLS[Math.min(visibleSections.length, 4)] || 'grid-cols-2 lg:grid-cols-4'

  const year = new Date().getFullYear()

  const hasBothLogos = Boolean(logoURL && darkLogoURL)

  return (
    <footer
      className="border-t border-footer-foreground/15 bg-footer-bg text-footer-foreground transition-colors duration-300"
      style={{
        backgroundColor: 'var(--footer-bg, var(--primary))',
        color: 'var(--footer-foreground, var(--primary-foreground))',
      }}
    >
      <div className="container py-14">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="flex flex-col items-center space-y-4 text-center lg:col-span-4 lg:items-start lg:text-start">
            <Link className="inline-flex items-center gap-3" href="/">
              {logoURL ? (
                <Image
                  alt={showSiteName && siteName ? '' : siteName || 'Site logo'}
                  src={logoURL}
                  width={156}
                  height={48}
                  style={
                    hasBothLogos ? { display: 'var(--footer-logo-light-display, none)' } : undefined
                  }
                  className="w-auto h-auto max-h-10 sm:max-h-11 max-w-[140px] object-contain"
                />
              ) : null}
              {darkLogoURL ? (
                <Image
                  alt={showSiteName && siteName ? '' : siteName || 'Dark Site logo'}
                  src={darkLogoURL}
                  width={156}
                  height={48}
                  style={
                    hasBothLogos ? { display: 'var(--footer-logo-dark-display, block)' } : undefined
                  }
                  className="w-auto h-auto max-h-10 sm:max-h-11 max-w-[140px] object-contain"
                />
              ) : null}

              {showSiteName && siteName ? (
                <span className="text-xl sm:text-2xl font-bold tracking-tight text-inherit whitespace-nowrap leading-none">
                  {siteName}
                </span>
              ) : null}
            </Link>

            {about ? (
              <MultilineText
                element="p"
                text={about}
                className="text-[14px] leading-6 text-footer-foreground/80"
              />
            ) : null}
          </div>

          {visibleSections.length > 0 ? (
            <div
              data-testid="footer-sections-grid"
              className={`lg:col-span-8 grid gap-x-6 gap-y-10 sm:gap-10 ${sectionGridClass}`}
            >
              {visibleSections.map((section, idx) => {
                const key = section.id || `${section.blockType}-${idx}`

                if (section.blockType === 'menu') {
                  return (
                    <div
                      key={key}
                      data-testid="footer-section-menu"
                      className="flex min-w-0 flex-col items-center space-y-4 text-center"
                    >
                      <h3 className="text-[16px] font-semibold text-inherit">
                        {section.title || t('footer.navigationItems')}
                      </h3>
                      <nav className="flex flex-col items-center gap-2 text-center">
                        {section.items?.map(({ link }, i) => (
                          <CMSLink
                            key={i}
                            {...link}
                            className="text-[14px] text-center text-footer-foreground/80 transition-colors hover:text-footer-foreground hover:underline underline-offset-4"
                          />
                        ))}
                      </nav>
                    </div>
                  )
                }

                if (section.blockType === 'contact') {
                  return (
                    <div
                      key={key}
                      data-testid="footer-section-contact"
                      className="flex min-w-0 flex-col items-center space-y-4 text-center"
                    >
                      <h3 className="text-[16px] font-semibold text-inherit">
                        {section.title || t('footer.contactInfo')}
                      </h3>

                      <div className="flex max-w-full flex-col items-center gap-3 text-center">
                        {contact.address ? (
                          <div className="flex max-w-full items-start justify-center gap-2">
                            <MapPin className="h-4 w-4 mt-1 shrink-0 text-footer-foreground/80" />
                            <MultilineText
                              element="div"
                              text={contact.address}
                              className="text-[14px] leading-6 text-footer-foreground/80 break-words"
                            />
                          </div>
                        ) : null}

                        {contact.phone ? (
                          <div className="flex max-w-full items-center justify-center gap-2">
                            <Phone className="h-4 w-4 shrink-0 text-footer-foreground/80" />
                            <a
                              href={`tel:${contact.phone.replace(/\s+/g, '')}`}
                              className="text-[14px] leading-6 text-footer-foreground/80 break-all transition-colors hover:text-footer-foreground hover:underline underline-offset-4"
                            >
                              {contact.phone}
                            </a>
                          </div>
                        ) : null}

                        {contact.whatsapp ? (
                          <div className="flex max-w-full items-center justify-center gap-2">
                            <MessageCircle className="h-4 w-4 shrink-0 text-footer-foreground/80" />
                            <a
                              href={`https://wa.me/${contact.whatsapp.replace(/\+/g, '')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[14px] leading-6 text-footer-foreground/80 break-all transition-colors hover:text-footer-foreground hover:underline underline-offset-4"
                            >
                              {contact.whatsapp}
                            </a>
                          </div>
                        ) : null}

                        {contact.email ? (
                          <div className="flex max-w-full items-center justify-center gap-2">
                            <Mail className="h-4 w-4 shrink-0 text-footer-foreground/80" />
                            <a
                              href={`mailto:${contact.email}`}
                              className="text-[14px] leading-6 text-footer-foreground/80 break-all transition-colors hover:text-footer-foreground hover:underline underline-offset-4"
                            >
                              {contact.email}
                            </a>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  )
                }

                if (section.blockType === 'social') {
                  return (
                    <div
                      key={key}
                      data-testid="footer-section-social"
                      className="flex min-w-0 flex-col items-center space-y-3 text-center"
                    >
                      <h3 className="text-[16px] font-semibold text-inherit">
                        {section.title || t('footer.followUs')}
                      </h3>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {socialLinks.map((item, i) => {
                          const resolved = resolveSocialLinkItem(item as any, locale)
                          if (!resolved) return null
                          const newTabProps = resolved.newTab
                            ? { target: '_blank', rel: 'noopener noreferrer' }
                            : {}
                          return (
                            <a
                              key={item?.id || i}
                              href={resolved.href}
                              {...newTabProps}
                              data-testid="footer-social-link"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-footer-foreground/20 bg-footer-foreground/15 text-footer-foreground transition-colors hover:border-footer-foreground hover:bg-footer-foreground hover:text-footer-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-footer-foreground/60"
                              aria-label={resolved.label}
                              title={resolved.label}
                            >
                              <SocialLinkIcon
                                iconName={resolved.iconName}
                                fallbackLabel={resolved.label}
                                className="h-4 w-4"
                              />
                            </a>
                          )
                        })}
                      </div>
                    </div>
                  )
                }

                return null
              })}
            </div>
          ) : null}
        </div>

        <div className="mt-10 border-t border-footer-foreground/15 pt-6 text-center text-[14px] text-footer-foreground/80">
          {copyrightText
            ? `© ${copyrightText}`
            : `© ${year}${siteName ? ` ${siteName}` : ''}. ${t('footer.allRightsReserved')}`}
        </div>
      </div>
    </footer>
  )
}
