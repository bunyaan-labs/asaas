import type { Block } from 'payload'
import { notFoundBlockLocales } from './config.locales'

export const NotFound: Block = {
  slug: 'notFound',
  imageURL: 'https://cloud.bunyaan.co.uk/not-found.png',
  labels: {
    singular: notFoundBlockLocales.singular,
    plural: notFoundBlockLocales.plural,
  },
  interfaceName: 'NotFoundBlockProps',
  admin: {
    group: 'Essentials',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      label: notFoundBlockLocales.labelTitle,
      defaultValue: ({ locale }: any) =>
        locale === 'ar' ? 'الصفحة غير موجودة' : 'Page Not Found',
    },
    {
      name: 'subtitle',
      type: 'textarea',
      localized: true,
      label: notFoundBlockLocales.labelSubtitle,
      defaultValue: ({ locale }: any) =>
        locale === 'ar'
          ? 'الصفحة التي تبحث عنها قد تم نقلها أو تغيير اسمها أو إزالتها.'
          : 'The page you are looking for might have been moved, renamed, or removed.',
    },
    {
      name: 'image',
      type: 'upload',
      relationTo: 'page-media',
      label: notFoundBlockLocales.labelImage,
      required: false,
    },
    {
      name: 'buttonLabel',
      type: 'text',
      localized: true,
      label: notFoundBlockLocales.labelButtonLabel,
      defaultValue: ({ locale }: any) =>
        locale === 'ar' ? 'الصفحة الرئيسية' : 'Go Home',
    },
    {
      name: 'buttonLink',
      type: 'text',
      label: notFoundBlockLocales.labelButtonLink,
      defaultValue: '/',
    },
  ],
}
