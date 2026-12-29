import type { AsaasRoleCheck } from './auth/roleChecks'
import type { MarketingNotifications, ReadEmailTemplate } from './utils/integrations'

export type { MarketingNotifications, ReadEmailTemplate } from './utils/integrations'
export type { AsaasRoleCheck } from './auth/roleChecks'
export type { AnnouncementBarProps } from './components/AnnouncementBar'
export type { CountdownTimerProps } from './components/CountdownTimer'

export interface NewsletterCategoryOption {
  id: string
  title: string
  slug: string
  color?: string | null
}

export interface SubscriptionBlockProps {
  id?: string
  blockType?: 'subscription-block' | 'subscriptionBlock'
  alternateBgColor?: boolean
  locale?: string
  title?: string
  description?: string
  enableNameField?: boolean
  enableCategorySelection?: boolean
  categories?: Array<string | { id: string; title?: string; slug?: string }> | null
  namePlaceholder?: string
  emailPlaceholder?: string
  buttonText?: string
  successMessage?: string
  themeColor?: string
}

export interface AdsenseBlockProps {
  id?: string
  blockType?: 'adsense-block'
  client?: string
  slot?: string
  format?: 'auto' | 'fluid' | 'rectangle' | 'horizontal' | 'vertical'
  responsive?: boolean
}

export interface Announcement {
  id: string
  title: string
  content?: string
  link?: string
  startDate?: string
  endDate?: string
  enabled?: boolean
}

export interface Subscriber {
  id: string
  email: string
  name?: string
  status?: 'active' | 'unsubscribed'
  subscribedAt?: string
  categories?: Array<string | { id: string; title?: string; slug?: string }> | null
}

export interface Newsletter {
  id: string
  subject: string
  content?: any
  status?: 'draft' | 'scheduled' | 'sent'
  sentAt?: string
  categories?: Array<string | { id: string; title?: string; slug?: string }> | null
}

export type CouponType = 'percentage' | 'fixed'

export interface Coupon {
  id: string
  code: string
  type: CouponType
  value: number
  isActive: boolean
  startsAt?: string | null
  expiresAt?: string | null
  maxUses?: number | null
  minOrderAmount?: number | null
  usedCount?: number | null
}

/**
 * Per-currency balance tracking for vouchers.
 * Each supported currency has its own initial value and remaining balance.
 */
export interface VoucherCurrencyBalance {
  id?: string
  /** Currency code (e.g., 'USD', 'GBP') */
  currency: string
  /** Initial value when the voucher was created */
  initialValue: number
  /** Current remaining balance (can go negative due to FX fluctuations) */
  remainingBalance: number
}

/**
 * Snapshot of all currency balances at a point in time.
 * Used in redemption history to track balance changes.
 */
export interface VoucherBalancesSnapshot {
  [currency: string]: number
}

export interface Voucher {
  id: string
  code: string
  /**
   * Per-currency balance tracking.
   * Each entry represents a currency the voucher supports with its own balance.
   */
  currencies: VoucherCurrencyBalance[]
  isActive: boolean
  isUsed: boolean
  startsAt?: string | null
  expiresAt?: string | null
  user?: string | { id: string } | null
  redeemedBy?: string | { id: string } | null
  redemptionHistory?: Array<{
    id?: string
    /** Amount redeemed in the target currency */
    amount: number
    /** Currency used for redemption */
    currency: string
    redeemedAt: string
    orderCollection?: string | null
    orderId?: string | null
    redeemedBy?: string | { id: string } | null
    /** Snapshot of all currency balances before this redemption */
    balancesBefore?: VoucherBalancesSnapshot
    /** Snapshot of all currency balances after this redemption */
    balancesAfter?: VoucherBalancesSnapshot
  }>
  createdAt: string
  updatedAt: string
}

export interface ValidateCouponInput {
  code: string
  subtotal: number
}

export type ValidateCouponResult =
  | {
      valid: true
      couponId: string
      code: string
      type: CouponType
      value: number
      discountAmount: number
      newSubtotal: number
    }
  | {
      valid: false
      error: string
    }

export interface MarketingPluginOptions {
  disabled?: boolean
  licenseKey?: string
  /**
   * Slug of the users collection for relationships (e.g., in contact-media).
   * @default 'users'
   */
  usersCollection?: string
  /**
   * Slug of the contacts collection for contact form submissions.
   * Set to `false` to disable contact form actions entirely.
   * @default 'contacts'
   */
  contactsCollection?: string | false
  /**
   * Static directory for uploaded contact media files.
   * @default Relative to plugin source: '../../public/media'
   */
  mediaStaticDir?: string
  /**
   * Whether to include category fields in collections (announcements, newsletters, subscribers).
   * Requires @bunyaan/payload-categorization to be installed.
   * Set to `false` to disable category fields entirely.
   * @default true
   */
  enableCategories?: boolean
  /**
   * Returns true when the request user holds admin privileges.
   *
   * Used by every marketing-provided collection, endpoint and admin UI gate
   * instead of the built-in role check. Omit to keep the default
   * single-`role` / `roles`-array check against the `admin` role.
   */
  isAdmin?: AsaasRoleCheck
  /**
   * Returns true when the request user holds editor privileges.
   *
   * Used by marketing-provided content/collection gates that allow editors.
   * Omit to keep the default single-`role` / `roles`-array check against the
   * `editor` role.
   */
  isEditor?: AsaasRoleCheck
  /**
   * Optional host-provided notification integrations (email on contact
   * replies, admin alerts on new subscribers). Omit to disable them.
   */
  notifications?: MarketingNotifications
  /**
   * Optional branded email renderer for newsletters. When omitted, a plain
   * fallback template is used.
   */
  readEmailTemplate?: ReadEmailTemplate
  /**
   * Path used for generated unsubscribe links in newsletter emails.
   * @default '/newsletter/unsubscribe'
   */
  unsubscribePath?: string
  collections?: {
    announcements?: boolean
    contactMedia?: boolean
    coupons?: boolean
    vouchers?: boolean
    newsletters?: boolean
    subscribers?: boolean
  }
  blocks?: {
    adsense?: boolean
    subscription?: boolean
  }
  /**
   * Announcement customization options (custom announcement bar component or countdown timer).
   */
  announcement?: MarketingAnnouncementOptions
  /**
   * Direct component overrides for marketing components.
   */
  components?: MarketingComponentOverrides
  /**
   * Cookie consent banner and Payload global configuration.
   * When enabled, adds the CookieConsent global to the Payload config.
   */
  cookieConsent?: {
    /** Enable cookie consent banner and Payload global */
    enabled: boolean
  }
}

export interface MarketingAnnouncementOptions {
  enabled?: boolean
  interval?: number
  /**
   * Collections that announcement internal links can reference.
   * When omitted, the plugin includes whichever of `pages` and `posts` exist in
   * the Payload config (falling back to custom URLs only in standalone apps).
   */
  linkRelationTo?: string[]
  component?: React.ComponentType<any>
  counterComponent?: React.ComponentType<any>
}

export interface MarketingComponentOverrides {
  announcement?: React.ComponentType<any>
  counter?: React.ComponentType<any>
  countdown?: React.ComponentType<any>
}
