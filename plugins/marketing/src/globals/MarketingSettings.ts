import type { GlobalConfig, Payload } from 'payload'
import { adminOrEditor } from '../auth/roleChecks'

export const MARKETING_SETTINGS_SLUG = 'marketing-settings'

/**
 * Default voucher code length.
 */
export const DEFAULT_VOUCHER_CODE_LENGTH = 8

/**
 * Default delay (in seconds) between rotating announcements.
 */
export const DEFAULT_ANNOUNCEMENT_INTERVAL = 8

/**
 * Localized labels for the Marketing Settings global.
 */
const marketingSettingsLocales = {
  label: { en: 'Marketing Settings', ar: 'إعدادات التسويق' },
  group: { en: 'Marketing', ar: 'التسويق' },

  // Discount Redemption Mode
  labelDiscountRedemptionMode: { en: 'Discount Redemption Mode', ar: 'وضع استرداد الخصم' },
  descriptionDiscountRedemptionMode: {
    en: 'Controls whether customers can apply coupons and gift card vouchers together at checkout, or only one at a time.',
    ar: 'يتحكم في إمكانية تطبيق الكوبونات وقسائم الهدايا معًا عند الدفع، أو واحدة فقط في المرة.',
  },
  optionExclusive: {
    en: 'One at a time (Coupon OR Gift Card)',
    ar: 'واحد فقط (كوبون أو قسيمة هدية)',
  },
  optionVoucherFirst: {
    en: 'Both allowed — Gift Card applied first, then Coupon on remainder',
    ar: 'كلاهما مسموح — قسيمة الهدية أولاً، ثم الكوبون على المتبقي',
  },
  optionCouponFirst: {
    en: 'Both allowed — Coupon applied first, then Gift Card on remainder',
    ar: 'كلاهما مسموح — الكوبون أولاً، ثم قسيمة الهدية على المتبقي',
  },

  // Voucher Code Length
  labelVoucherCodeLength: { en: 'Voucher Code Length', ar: 'طول رمز القسيمة' },
  descriptionVoucherCodeLength: {
    en: 'The number of characters for auto-generated voucher codes (6-16). Longer codes are more secure but harder to type.',
    ar: 'عدد الأحرف لرموز القسائم المولدة تلقائيًا (6-16). الرموز الأطول أكثر أمانًا ولكن أصعب في الكتابة.',
  },

  // Default Orders Collection Slug
  labelDefaultOrdersCollectionSlug: {
    en: 'Orders Collection Slug',
    ar: 'اسم مجموعة الطلبات',
  },
  descriptionDefaultOrdersCollectionSlug: {
    en: 'The slug of your orders collection from @payloadcms/plugin-ecommerce (e.g., "orders", "subscriptions"). Used to link voucher redemptions to orders.',
    ar: 'اسم مجموعة الطلبات من إضافة @payloadcms/plugin-ecommerce (مثل "orders" أو "subscriptions"). يُستخدم لربط استخدامات القسائم بالطلبات.',
  },

  // Announcement Interval
  labelAnnouncementInterval: {
    en: 'Interval between announcements (seconds)',
    ar: 'الفترة بين الإعلانات (بالثواني)',
  },
  descriptionAnnouncementInterval: {
    en: 'Time to wait before showing the next announcement.',
    ar: 'الوقت المستغرق قبل عرض الإعلان التالي.',
  },

  // Tabs
  labelTabAnnouncements: { en: 'Announcements', ar: 'الإعلانات' },
  labelTabDiscounts: { en: 'Discounts', ar: 'الخصومات' },
  labelTabVouchers: { en: 'Gift Cards', ar: 'قسائم الهدايا' },
  labelTabGeneral: { en: 'General', ar: 'عام' },
}

/**
 * Discount redemption mode options.
 */
export type DiscountRedemptionMode = 'exclusive' | 'voucher_first' | 'coupon_first'

/**
 * Marketing Settings data structure.
 */
export interface MarketingSettingsData {
  announcementInterval: number
  discountRedemptionMode: DiscountRedemptionMode
  voucherCodeLength: number
  defaultOrdersCollectionSlug: string
}

/**
 * Marketing Settings Global Configuration.
 *
 * Provides site-wide configuration for marketing features including:
 * - Announcement bar rotation interval
 * - Discount redemption mode (coupon/voucher combination rules)
 * - Gift card voucher settings
 */
export const MarketingSettings: GlobalConfig = {
  slug: MARKETING_SETTINGS_SLUG,
  label: marketingSettingsLocales.label,
  admin: {
    group: marketingSettingsLocales.group,
  },
  access: {
    read: () => true,
    update: adminOrEditor,
  },
  hooks: {
    afterChange: [
      ({ doc }) => {
        clearMarketingSettingsCache()
        return doc
      },
    ],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: marketingSettingsLocales.labelTabAnnouncements,
          fields: [
            {
              name: 'announcementInterval',
              type: 'number',
              label: marketingSettingsLocales.labelAnnouncementInterval,
              defaultValue: DEFAULT_ANNOUNCEMENT_INTERVAL,
              min: 1,
              admin: {
                description: marketingSettingsLocales.descriptionAnnouncementInterval,
                step: 1,
              },
            },
          ],
        },
        {
          label: marketingSettingsLocales.labelTabDiscounts,
          fields: [
            {
              name: 'discountRedemptionMode',
              type: 'select',
              label: marketingSettingsLocales.labelDiscountRedemptionMode,
              defaultValue: 'exclusive',
              required: true,
              options: [
                {
                  label: marketingSettingsLocales.optionExclusive,
                  value: 'exclusive',
                },
                {
                  label: marketingSettingsLocales.optionVoucherFirst,
                  value: 'voucher_first',
                },
                {
                  label: marketingSettingsLocales.optionCouponFirst,
                  value: 'coupon_first',
                },
              ],
              admin: {
                description: marketingSettingsLocales.descriptionDiscountRedemptionMode,
              },
            },
          ],
        },
        {
          label: marketingSettingsLocales.labelTabVouchers,
          fields: [
            {
              name: 'voucherCodeLength',
              type: 'number',
              label: marketingSettingsLocales.labelVoucherCodeLength,
              defaultValue: DEFAULT_VOUCHER_CODE_LENGTH,
              min: 6,
              max: 16,
              admin: {
                description: marketingSettingsLocales.descriptionVoucherCodeLength,
                step: 1,
              },
            },
            {
              name: 'defaultOrdersCollectionSlug',
              type: 'text',
              label: marketingSettingsLocales.labelDefaultOrdersCollectionSlug,
              defaultValue: 'orders',
              admin: {
                description: marketingSettingsLocales.descriptionDefaultOrdersCollectionSlug,
              },
            },
          ],
        },
      ],
    },
  ],
}

/**
 * Cache for marketing settings to avoid repeated database queries.
 */
let settingsCache: { data: MarketingSettingsData; timestamp: number } | null = null
const CACHE_TTL_MS = 60_000 // 1 minute cache

/**
 * Fetches the Marketing Settings global with caching.
 *
 * @param payload - Payload instance
 * @param bypassCache - If true, skip the cache and fetch fresh data
 * @returns Marketing settings data
 */
export async function getMarketingSettings(
  payload: Payload,
  bypassCache = false,
): Promise<MarketingSettingsData> {
  const now = Date.now()

  // Return cached data if still valid
  if (!bypassCache && settingsCache && now - settingsCache.timestamp < CACHE_TTL_MS) {
    return settingsCache.data
  }

  try {
    const settings = await payload.findGlobal({
      slug: MARKETING_SETTINGS_SLUG as any,
      depth: 0,
    })

    const rawInterval = (settings as any)?.announcementInterval
    const announcementInterval =
      typeof rawInterval === 'number' && Number.isFinite(rawInterval) && rawInterval > 0
        ? rawInterval
        : DEFAULT_ANNOUNCEMENT_INTERVAL

    const data: MarketingSettingsData = {
      announcementInterval,
      discountRedemptionMode: (settings as any)?.discountRedemptionMode || 'exclusive',
      voucherCodeLength: (settings as any)?.voucherCodeLength || DEFAULT_VOUCHER_CODE_LENGTH,
      defaultOrdersCollectionSlug: (settings as any)?.defaultOrdersCollectionSlug || 'orders',
    }

    // Update cache
    settingsCache = { data, timestamp: now }

    return data
  } catch (error) {
    console.error('[getMarketingSettings] Error fetching settings:', error)

    // Return defaults on error
    return {
      announcementInterval: DEFAULT_ANNOUNCEMENT_INTERVAL,
      discountRedemptionMode: 'exclusive',
      voucherCodeLength: DEFAULT_VOUCHER_CODE_LENGTH,
      defaultOrdersCollectionSlug: 'orders',
    }
  }
}

/**
 * Clears the marketing settings cache.
 * Call this after updating settings to ensure fresh data on next read.
 */
export function clearMarketingSettingsCache(): void {
  settingsCache = null
}

export default MarketingSettings
