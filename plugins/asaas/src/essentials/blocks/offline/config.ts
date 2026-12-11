import type { Block } from 'payload'
import { offlineBlockLocales } from './config.locales'

export const Offline: Block = {
  slug: 'offline',
  imageURL: 'https://cloud.bunyaan.co.uk/offline.png',
  labels: {
    singular: offlineBlockLocales.singular,
    plural: offlineBlockLocales.plural,
  },
  interfaceName: 'OfflineBlockProps',
  admin: {
    group: 'Essentials',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: offlineBlockLocales.labelTitle,
      defaultValue: ({ locale }: any) =>
        locale === 'ar' ? 'أنت غير متصل بالإنترنت' : 'You Are Offline',
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: offlineBlockLocales.labelSubtitle,
      defaultValue: ({ locale }: any) =>
        locale === 'ar'
          ? 'تحقق من اتصالك بالإنترنت وحاول مجدداً.'
          : 'Check your internet connection and try again.',
    },
    {
      name: 'image',
      type: 'upload',
      relationTo: 'page-media',
      label: offlineBlockLocales.labelImage,
      required: false,
    },
    {
      name: 'buttonLabel',
      type: 'text',
      localized: true,
      label: offlineBlockLocales.labelButtonLabel,
      defaultValue: ({ locale }: any) =>
        locale === 'ar' ? 'حاول مجدداً' : 'Try Again',
    },
  ],
}
