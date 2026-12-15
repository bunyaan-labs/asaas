import { commonBlockFields, defineBlock } from '@bunyaan/asaas/sdk/schema'
import { platformCheckoutLocales } from './config.locales'

export const PlatformCheckoutBlock = defineBlock({
  slug: 'platformCheckout',
  labels: {
    singular: platformCheckoutLocales.singular,
    plural: platformCheckoutLocales.plural,
  },
  group: 'eCommerce',
  includeAlternateBg: true,
  fields: [
    ...commonBlockFields.sectionHeader({
      includeEyebrow: true,
      includeSubtitle: true,
    }),
    {
      name: 'returnBookingSlug',
      type: 'text',
      defaultValue: 'platform-booking',
      label: platformCheckoutLocales.returnBookingSlugLabel,
      admin: {
        description: platformCheckoutLocales.returnBookingSlugDescription,
      },
    },
    {
      name: 'confirmationSlug',
      type: 'text',
      label: platformCheckoutLocales.confirmationSlugLabel,
    },
    {
      name: 'showPromoCode',
      type: 'checkbox',
      defaultValue: true,
      label: platformCheckoutLocales.showPromoCodeLabel,
    },
    {
      name: 'showTrustStrip',
      type: 'checkbox',
      defaultValue: true,
      label: platformCheckoutLocales.showTrustStripLabel,
    },
  ],
})
