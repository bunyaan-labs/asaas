import { commonBlockFields, defineBlock } from '@bunyaan/asaas/sdk/schema'
import { platformBookingLocales } from './config.locales'

export const PlatformBookingBlock = defineBlock({
  slug: 'platformBooking',
  labels: {
    singular: platformBookingLocales.singular,
    plural: platformBookingLocales.plural,
  },
  group: 'Reservations',
  includeAlternateBg: true,
  fields: [
    ...commonBlockFields.sectionHeader({
      includeEyebrow: true,
      includeSubtitle: true,
    }),
    {
      name: 'defaultService',
      type: 'relationship',
      relationTo: 'services',
      label: platformBookingLocales.defaultServiceLabel,
      admin: {
        description: platformBookingLocales.defaultServiceDescription,
      },
    },
    {
      name: 'allowResourceSelection',
      type: 'checkbox',
      defaultValue: true,
      label: platformBookingLocales.allowResourceSelectionLabel,
      admin: {
        description: platformBookingLocales.allowResourceSelectionDescription,
      },
    },
    {
      name: 'showSearchFilter',
      type: 'checkbox',
      defaultValue: true,
      label: platformBookingLocales.showSearchFilterLabel,
    },
    {
      name: 'checkoutSlug',
      type: 'text',
      defaultValue: 'platform-checkout',
      label: platformBookingLocales.checkoutSlugLabel,
      admin: {
        description: platformBookingLocales.checkoutSlugDescription,
      },
    },
    {
      name: 'confirmationSlug',
      type: 'text',
      label: platformBookingLocales.confirmationSlugLabel,
      admin: {
        description: platformBookingLocales.confirmationSlugDescription,
      },
    },
  ],
})
