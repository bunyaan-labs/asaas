'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useSession, signOut } from '@/auth/client'
import { useOptionalAuthSettings } from '@/auth/AuthSettings.provider'
import {
  fetchClientTwoFactorStatus,
  subscribeTwoFactorStateChange,
  type ClientTwoFactorPolicyStatus,
} from '@/auth/twoFactorClientHelpers'
import { isStaffTwoFactorRole } from '@/auth/twoFactorPolicy'
import { usePageUrls } from '@/core/hooks/usePageUrls'
import { AsaasButton } from '@/ui'
import { GamificationProgress, useDailyLoginListener } from '@bunyaan/payload-gamifications/client'
import {
  ShoppingBag as ShoppingBagIcon,
  CalendarCheck,
  User as UserIcon,
  UserCheck,
  LogOut,
  LayoutGrid,
  ArrowRight,
  ArrowLeft,
  MapPin,
  Heart,
  Star,
  Bell,
  ShieldCheck,
  Truck,
  Gift,
} from 'lucide-react'
import { cn } from '@/core'

export interface UserDashboardProps {
  alternateBgColor?: boolean
  showOrders?: boolean
  ordersLink?: any
  showBookings?: boolean
  bookingsLink?: any
  showFavourites?: boolean
  favouritesLink?: any
  showProfile?: boolean
  profileLink?: any
  showAddresses?: boolean
  addressesLink?: any
  showReviews?: boolean
  reviewsLink?: any
  showOrderTracker?: boolean
  orderTrackerLink?: any
  showNotifications?: boolean
  notificationsLink?: any
  showSecurity?: boolean
  securityLink?: any
  showBookAppointment?: boolean
  bookAppointmentLink?: any
  showServices?: boolean
  servicesLink?: any
  showGamification?: boolean
  showGiftCards?: boolean
  giftCardsLink?: any
  // Legacy props preserved for backward compatibility
  showWishlist?: boolean
  wishlistLink?: any
  title?: React.ReactNode
  enableBookings?: boolean
  enableEcommerce?: boolean
  className?: string
}

function resolveTileLink(
  linkObj: any,
  fallbackHref: string,
): { href: string; target?: string; rel?: string } {
  if (!linkObj || typeof linkObj !== 'object') {
    return { href: fallbackHref }
  }

  let href = ''

  if (linkObj.type === 'custom' && linkObj.url) {
    href = linkObj.url
  } else if (linkObj.type === 'reference' && linkObj.reference) {
    const val = linkObj.reference.value
    if (typeof val === 'object' && val !== null && val.slug) {
      const prefix =
        linkObj.reference.relationTo && linkObj.reference.relationTo !== 'pages'
          ? `/${linkObj.reference.relationTo}`
          : ''
      href = `${prefix}/${val.slug}`
    } else if (typeof val === 'string' && val.trim() !== '') {
      href = val.startsWith('/') ? val : `/${val}`
    }
  } else if (linkObj.url) {
    href = linkObj.url
  }

  if (!href || href.trim() === '') {
    href = fallbackHref
  }

  const target = linkObj.newTab ? '_blank' : undefined
  const rel = linkObj.newTab ? 'noopener noreferrer' : undefined

  return { href, target, rel }
}

interface DashboardTileProps {
  href: string
  target?: string
  rel?: string
  icon: React.ReactNode
  title: string
  description?: string
  badge?: {
    label: string
    tone: 'success' | 'warning' | 'neutral'
  }
  isRtl?: boolean
}

const DashboardTile: React.FC<DashboardTileProps> = ({
  href,
  target,
  rel,
  icon,
  title,
  description,
  badge,
  isRtl,
}) => {
  const router = useRouter()

  return (
    <Link
      href={href}
      target={target}
      rel={rel}
      prefetch={true}
      onMouseEnter={() => {
        if (!target && href.startsWith('/')) {
          router.prefetch(href)
        }
      }}
      className={cn(
        'group relative flex items-center justify-between rounded-3xl border border-border/60 bg-card p-6 shadow-sm transition-all duration-200',
        'hover:-translate-y-0.5 hover:shadow-md hover:border-primary/40 active:scale-[0.98] active:opacity-90 cursor-pointer',
      )}
    >
      <div className="flex items-center gap-4">
        <div
          className="flex size-14 items-center justify-center rounded-2xl shadow-xs group-hover:scale-105 transition-transform shrink-0"
          style={{
            backgroundColor: 'color-mix(in oklch, var(--primary) 15%, transparent)',
          }}
        >
          {icon}
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-extrabold text-foreground group-hover:text-primary transition-colors">
              {title}
            </h2>
            {badge && (
              <span
                className={cn(
                  'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide',
                  badge.tone === 'success'
                    ? 'border-primary/30 bg-primary/10 text-primary'
                    : badge.tone === 'warning'
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                      : 'border-border bg-muted text-muted-foreground',
                )}
              >
                {badge.label}
              </span>
            )}
          </div>
          {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
        </div>
      </div>
      <div className="size-8 rounded-full bg-muted/60 flex items-center justify-center text-muted-foreground group-hover:text-primary group-hover:bg-primary/10 transition-colors shrink-0">
        {isRtl ? <ArrowLeft className="size-4" /> : <ArrowRight className="size-4" />}
      </div>
    </Link>
  )
}

const AccountGamificationSection: React.FC<{ userId: string }> = ({ userId }) => {
  const [hasData, setHasData] = useState<boolean | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const checkGamificationData = async () => {
      try {
        const res = await fetch(`/api/gamification/user/${userId}`, {
          credentials: 'include',
          signal: controller.signal,
        })
        if (!res.ok) {
          setHasData(false)
          return
        }
        const data = await res.json()
        const hasBadges = Boolean(
          data?.success && Array.isArray(data?.progress) && data.progress.length > 0,
        )
        setHasData(hasBadges)
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setHasData(false)
      }
    }

    checkGamificationData()
    return () => controller.abort()
  }, [userId])

  // If no gamification data exists, remove the entire container completely from the DOM
  if (!hasData) {
    return null
  }

  return (
    <div className="mt-6 sm:mt-8 rounded-3xl border border-border/60 bg-card shadow-sm p-6 sm:p-8 backdrop-blur-sm">
      <GamificationProgress userId={userId} />
    </div>
  )
}

export const UserDashboard: React.FC<UserDashboardProps> = ({
  alternateBgColor,
  showOrders,
  ordersLink,
  showBookings,
  bookingsLink,
  showFavourites,
  favouritesLink,
  showProfile,
  profileLink,
  showAddresses,
  addressesLink,
  showReviews,
  reviewsLink,
  showOrderTracker,
  orderTrackerLink,
  showNotifications,
  notificationsLink,
  showSecurity,
  securityLink,
  showBookAppointment,
  bookAppointmentLink,
  showServices,
  servicesLink,
  showGamification,
  showGiftCards,
  giftCardsLink,
  showWishlist,
  wishlistLink,
  enableBookings,
  enableEcommerce,
  className,
}) => {
  const { data: session, isPending } = useSession()
  const authSettings = useOptionalAuthSettings()
  const [securityPolicy, setSecurityPolicy] = useState<ClientTwoFactorPolicyStatus | null>(null)
  const { t, dir } = useLocale()
  const isRtl = dir === 'rtl'
  const pageUrls = usePageUrls()
  useDailyLoginListener()

  useEffect(() => {
    const userId = (session?.user as { id?: string } | undefined)?.id
    if (!userId || typeof window === 'undefined') {
      return
    }
    let cancelled = false
    const loadSecurityStatus = () => {
      void fetchClientTwoFactorStatus().then((data) => {
        if (!cancelled && data && data.signedIn !== false) {
          setSecurityPolicy(data)
        }
      })
    }

    loadSecurityStatus()
    const unsubscribe = subscribeTwoFactorStateChange((detail) => {
      if (detail?.userId && String(detail.userId) !== String(userId)) {
        return
      }
      loadSecurityStatus()
    })

    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [(session?.user as { id?: string } | undefined)?.id])

  if (isPending) {
    return (
      <div
        className={cn(
          'min-h-[40vh] flex items-center justify-center px-4 py-8 sm:py-10',
          alternateBgColor ? 'theme-alt-bg' : 'bg-background',
          className,
        )}
        dir={dir}
      >
        <div className="w-full max-w-md rounded-3xl border border-border/60 bg-card p-8 shadow-sm text-center">
          <div className="text-muted-foreground text-sm font-medium animate-pulse">
            {t('common.loading')}
          </div>
        </div>
      </div>
    )
  }

  if (!session?.user) {
    return (
      <div
        className={cn(
          'min-h-[40vh] flex items-center justify-center px-4 py-8 sm:py-10',
          alternateBgColor ? 'theme-alt-bg' : 'bg-background',
          className,
        )}
        dir={dir}
      >
        <div className="w-full max-w-md rounded-3xl border border-border/60 bg-card p-8 shadow-sm text-center flex flex-col items-center gap-6">
          <div
            className="flex size-16 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'color-mix(in oklch, var(--primary) 15%, transparent)' }}
          >
            <UserIcon className="size-8 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-card-foreground">{t('auth.notLoggedIn')}</h1>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {t('account.pleaseSignIn') ??
                'Please sign in to access your account dashboard and order history.'}
            </p>
          </div>
          <AsaasButton
            href={pageUrls.signIn}
            variant="primary"
            size="medium"
            label={t('auth.signIn') ?? 'Sign In'}
            className="w-full justify-center"
            dir={dir}
          />
        </div>
      </div>
    )
  }

  const user = session.user as typeof session.user & {
    id?: string
    role?: string
    approveStatus?: string
  }

  // Resolve visibility: per-tile toggle with fallback to legacy boolean flags (defaults to true)
  const isOrdersVisible =
    showOrders !== undefined ? showOrders : enableEcommerce !== undefined ? enableEcommerce : true

  const isBookingsVisible =
    showBookings !== undefined ? showBookings : enableBookings !== undefined ? enableBookings : true

  // Support showFavourites or legacy showWishlist
  const isFavouritesVisible =
    showFavourites !== undefined ? showFavourites : showWishlist !== undefined ? showWishlist : true

  const isProfileVisible = showProfile !== undefined ? showProfile : true
  const isAddressesVisible = showAddresses !== undefined ? showAddresses : true
  const isReviewsVisible = showReviews !== undefined ? showReviews : true
  const isOrderTrackerVisible = showOrderTracker !== undefined ? showOrderTracker : true
  const isNotificationsVisible = showNotifications !== undefined ? showNotifications : true

  const isExemptStaffRole = isStaffTwoFactorRole(user as any)
  const fallbackSecurityAllowed = authSettings
    ? isExemptStaffRole
      ? authSettings.enableStaffTwoFactor !== false
      : authSettings.memberTwoFactorMode !== 'disabled'
    : true
  const effectiveSecurityAllowed =
    securityPolicy !== null ? Boolean(securityPolicy.allowedForUser) : fallbackSecurityAllowed
  const isSecurityVisible =
    (showSecurity !== undefined ? showSecurity : true) && effectiveSecurityAllowed

  const isBookAppointmentVisible =
    showBookAppointment !== undefined
      ? showBookAppointment
      : enableBookings !== undefined
        ? enableBookings
        : true

  const isServicesVisible =
    showServices !== undefined ? showServices : enableBookings !== undefined ? enableBookings : true

  const isGamificationVisible = showGamification !== undefined ? showGamification : true

  const isGiftCardsVisible = showGiftCards !== undefined ? showGiftCards : true

  // Resolve tile links with sensible fallbacks
  const ordersLinkData = resolveTileLink(ordersLink, pageUrls.accountOrders)
  const bookingsLinkData = resolveTileLink(bookingsLink, pageUrls.accountBookings)
  const favouritesLinkData = resolveTileLink(
    favouritesLink || wishlistLink,
    pageUrls.accountFavourites,
  )
  const profileLinkData = resolveTileLink(
    profileLink,
    user?.id ? `/my-profile?userId=${user.id}` : '/my-profile',
  )
  const addressesLinkData = resolveTileLink(addressesLink, pageUrls.accountAddresses)
  const reviewsLinkData = resolveTileLink(reviewsLink, pageUrls.accountReviews)
  const orderTrackerLinkData = resolveTileLink(orderTrackerLink, '/my-orders/track')
  const notificationsLinkData = resolveTileLink(notificationsLink, pageUrls.accountNotifications)
  const securityLinkData = resolveTileLink(securityLink, pageUrls.accountSecurity)
  const bookAppointmentLinkData = resolveTileLink(bookAppointmentLink, '/booking')
  const servicesLinkData = resolveTileLink(servicesLink, pageUrls.services)
  const giftCardsLinkData = resolveTileLink(
    giftCardsLink,
    pageUrls.accountGiftCards || '/my-account/gift-cards',
  )

  return (
    <div
      className={cn(
        'w-full pt-8 pb-6 sm:pt-12 sm:pb-8',
        alternateBgColor ? 'theme-alt-bg' : 'bg-background',
        className,
      )}
      dir={dir}
    >
      <div className="container mx-auto max-w-4xl px-4 sm:px-6">
        {/* ── Welcome Header Card ──────────────────────────────────── */}
        <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm p-6 sm:p-8 mb-8 backdrop-blur-md">
          {/* Ambient Glow */}
          <div
            className="absolute -top-20 -end-20 size-72 rounded-full blur-3xl opacity-15 pointer-events-none"
            style={{ backgroundColor: 'var(--primary)' }}
          />

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 relative z-10">
            <div className="flex items-center gap-4">
              <div
                className="flex size-16 sm:size-20 items-center justify-center rounded-2xl border-2 border-primary/20 shadow-xs font-black text-2xl sm:text-3xl text-primary"
                style={{ backgroundColor: 'color-mix(in oklch, var(--primary) 12%, transparent)' }}
              >
                {user.name ? user.name.charAt(0).toUpperCase() : <UserIcon className="size-8" />}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl sm:text-3xl font-black text-foreground tracking-tight">
                    {t('auth.welcome')}, {user.name}!
                  </h1>
                  {user.role && (
                    <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-primary tracking-wider">
                      {user.role}
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">{user.email}</p>
              </div>
            </div>

            <button
              onClick={() => signOut()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border/80 bg-background/80 px-4 py-2 text-xs font-bold text-muted-foreground hover:text-destructive hover:border-destructive/40 transition-colors cursor-pointer"
            >
              <LogOut className="size-3.5" />
              {t('auth.signOut')}
            </button>
          </div>
        </div>

        {/* ── Quick Navigation Grid ─────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Orders History Card */}
          {isOrdersVisible && (
            <DashboardTile
              href={ordersLinkData.href}
              target={ordersLinkData.target}
              rel={ordersLinkData.rel}
              icon={<ShoppingBagIcon className="size-7 text-primary" />}
              title={t('account.myOrders') ?? 'My Orders'}
              description={
                t('account.viewOrdersDesc') ?? 'View purchase receipts and tracking status'
              }
              isRtl={isRtl}
            />
          )}

          {/* Appointments / Bookings History Card */}
          {isBookingsVisible && (
            <DashboardTile
              href={bookingsLinkData.href}
              target={bookingsLinkData.target}
              rel={bookingsLinkData.rel}
              icon={<CalendarCheck className="size-7 text-primary" />}
              title={t('account.myAppointments') ?? 'My Appointments'}
              description={
                t('account.viewBookingsDesc') ?? 'View upcoming sessions and booking history'
              }
              isRtl={isRtl}
            />
          )}

          {/* My Favourites Card */}
          {isFavouritesVisible && (
            <DashboardTile
              href={favouritesLinkData.href}
              target={favouritesLinkData.target}
              rel={favouritesLinkData.rel}
              icon={<Heart className="size-7 text-primary" />}
              title={t('account.myFavourites') ?? t('account.wishlist') ?? 'My Favourites'}
              description={
                t('account.viewFavouritesDesc') ??
                t('account.viewWishlistDesc') ??
                'View and manage your saved favourite products'
              }
              isRtl={isRtl}
            />
          )}

          {/* User Profile Card */}
          {isProfileVisible && user.id && (
            <DashboardTile
              href={profileLinkData.href}
              target={profileLinkData.target}
              rel={profileLinkData.rel}
              icon={<UserCheck className="size-7 text-primary" />}
              title={t('profile.viewMyProfile') ?? 'My Public Profile'}
              description={
                t('account.editProfileDesc') ?? 'Manage your bio, avatar, and social links'
              }
              isRtl={isRtl}
            />
          )}

          {/* Saved Addresses Card */}
          {isAddressesVisible && (
            <DashboardTile
              href={addressesLinkData.href}
              target={addressesLinkData.target}
              rel={addressesLinkData.rel}
              icon={<MapPin className="size-7 text-primary" />}
              title={t('account.addresses') ?? 'Saved Addresses'}
              description={
                t('account.manageAddressesDesc') ?? 'Manage your billing and delivery addresses'
              }
              isRtl={isRtl}
            />
          )}

          {/* My Reviews Card */}
          {isReviewsVisible && (
            <DashboardTile
              href={reviewsLinkData.href}
              target={reviewsLinkData.target}
              rel={reviewsLinkData.rel}
              icon={<Star className="size-7 text-primary" />}
              title={t('account.myReviews') ?? 'My Reviews'}
              description={
                t('account.viewReviewsDesc') ??
                'View and manage your submitted reviews and feedback'
              }
              isRtl={isRtl}
            />
          )}

          {/* Track Order Card */}
          {isOrderTrackerVisible && (
            <DashboardTile
              href={orderTrackerLinkData.href}
              target={orderTrackerLinkData.target}
              rel={orderTrackerLinkData.rel}
              icon={<Truck className="size-7 text-primary" />}
              title={t('account.orderTracker') ?? 'Track an Order'}
              description={
                t('account.orderTrackerDesc') ??
                'Quick live lookup for packages and shipment progress'
              }
              isRtl={isRtl}
            />
          )}

          {/* Notification Preferences Card */}
          {isNotificationsVisible && (
            <DashboardTile
              href={notificationsLinkData.href}
              target={notificationsLinkData.target}
              rel={notificationsLinkData.rel}
              icon={<Bell className="size-7 text-primary" />}
              title={t('account.notifications') ?? 'Notification Preferences'}
              description={
                t('account.notificationsDesc') ??
                'Manage your notification channels and alert preferences'
              }
              isRtl={isRtl}
            />
          )}

          {/* Security & Two-Factor Authentication Card */}
          {isSecurityVisible && (
            <DashboardTile
              href={securityLinkData.href}
              target={securityLinkData.target}
              rel={securityLinkData.rel}
              icon={<ShieldCheck className="size-7 text-primary" />}
              title={t('account.security') ?? 'Security & Two-Factor Auth'}
              description={
                t('account.securityDesc') ??
                'Manage authenticator app two-factor authentication and backup codes'
              }
              badge={
                securityPolicy
                  ? securityPolicy.twoFactorEnabled
                    ? {
                        label: t('account.securityStatusEnabled') ?? '2FA Enabled',
                        tone: 'success',
                      }
                    : securityPolicy.requiredForUser
                      ? {
                          label: t('account.securityStatusRequiredAction') ?? '2FA Required',
                          tone: 'warning',
                        }
                      : {
                          label: t('account.securityStatusOptionalOff') ?? 'Optional · Not Set',
                          tone: 'neutral',
                        }
                  : undefined
              }
              isRtl={isRtl}
            />
          )}

          {/* Book Appointment Card */}
          {isBookAppointmentVisible && (
            <DashboardTile
              href={bookAppointmentLinkData.href}
              target={bookAppointmentLinkData.target}
              rel={bookAppointmentLinkData.rel}
              icon={<CalendarCheck className="size-7 text-primary" />}
              title={t('booking.bookAppointment') ?? 'Book an Appointment'}
              description={
                t('account.scheduleNewDesc') ?? 'Schedule a new service or consultation session'
              }
              isRtl={isRtl}
            />
          )}

          {/* Browse Services Card */}
          {isServicesVisible && (
            <DashboardTile
              href={servicesLinkData.href}
              target={servicesLinkData.target}
              rel={servicesLinkData.rel}
              icon={<LayoutGrid className="size-7 text-primary" />}
              title={t('booking.allServices') ?? 'Browse Services Directory'}
              description={
                t('account.exploreCatalogDesc') ??
                'Explore specialized treatments, staff, and pricing'
              }
              isRtl={isRtl}
            />
          )}

          {/* My Gift Cards Card */}
          {isGiftCardsVisible && (
            <DashboardTile
              href={giftCardsLinkData.href}
              target={giftCardsLinkData.target}
              rel={giftCardsLinkData.rel}
              icon={<Gift className="size-7 text-primary" />}
              title={t('account.myGiftCards') ?? 'My Gift Cards'}
              description={
                t('account.viewGiftCardsDesc') ?? 'View and manage your gift cards and vouchers'
              }
              isRtl={isRtl}
            />
          )}
        </div>

        {/* ── Gamification Progress (renders only when actual gamification data exists) ── */}
        {isGamificationVisible && user.id && <AccountGamificationSection userId={user.id} />}
      </div>
    </div>
  )
}

export default UserDashboard
