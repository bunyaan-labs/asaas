/**
 * Tax Settings Global
 *
 * Payload CMS global for configuring tax settings.
 * Supports multiple tax configurations, each with its own rates,
 * classes, exemptions, and application rules.
 */

import type { GlobalConfig } from 'payload'
import { allTaxSettingsFields } from './taxSettingsFields'
import { taxSettingsLocales as t } from './taxSettingsLocales'
import { payloadOfficialLocales } from '@/payload-config/plugins/payloadOfficial.locales'

export const TAX_SETTINGS_SLUG = 'tax-settings'

/**
 * Tax Settings global configuration.
 *
 * Provides comprehensive tax configuration including:
 * - Master tax enable toggle
 * - Multiple tax configurations (VAT, GST, Sales Tax, etc.)
 * - Per-tax settings: rate, calculation mode, application rules
 * - Per-tax regional rates, tax classes, and exemptions
 * - Business tax identification
 * - Display and rounding options
 */
export const TaxSettings: GlobalConfig = {
  slug: TAX_SETTINGS_SLUG,
  label: t.globalLabel,
  admin: {
    group: payloadOfficialLocales.groupEcommerce,
    description: t.globalDescription,
  },
  access: {
    read: () => true, // Public read for checkout calculations
    update: ({ req }) => {
      // Only admins can update tax settings
      const user = req.user as { role?: string; roles?: string[] } | null
      if (!user) return false
      if (user.role === 'admin') return true
      if (Array.isArray(user.roles) && user.roles.includes('admin')) return true
      return false
    },
  },
  fields: allTaxSettingsFields,
  hooks: {
    beforeChange: [
      async ({ data }) => {
        // Validate taxes array
        if (data?.taxes && Array.isArray(data.taxes)) {
          const slugs = new Set<string>()

          for (const tax of data.taxes) {
            // Ensure tax slugs are unique
            if (tax.slug && slugs.has(tax.slug)) {
              throw new Error(`Duplicate tax slug: ${tax.slug}`)
            }
            if (tax.slug) {
              slugs.add(tax.slug)
            }

            // Validate tax classes within each tax
            if (tax.taxClasses && Array.isArray(tax.taxClasses)) {
              const classSlugs = new Set<string>()
              const defaultClasses = tax.taxClasses.filter(
                (c: { isDefault?: boolean }) => c.isDefault === true,
              )

              if (defaultClasses.length > 1) {
                throw new Error(`Tax "${tax.name}" can only have one default tax class`)
              }

              for (const taxClass of tax.taxClasses) {
                if (taxClass.slug && classSlugs.has(taxClass.slug)) {
                  throw new Error(`Duplicate tax class slug in "${tax.name}": ${taxClass.slug}`)
                }
                if (taxClass.slug) {
                  classSlugs.add(taxClass.slug)
                }
              }
            }

            // Validate regional rates within each tax
            if (tax.regionalRates && Array.isArray(tax.regionalRates)) {
              const defaults = tax.regionalRates.filter(
                (r: { isDefault?: boolean }) => r.isDefault === true,
              )
              if (defaults.length > 1) {
                throw new Error(`Tax "${tax.name}" can only have one default regional rate`)
              }
            }
          }
        }

        return data
      },
    ],
  },
}

export default TaxSettings
