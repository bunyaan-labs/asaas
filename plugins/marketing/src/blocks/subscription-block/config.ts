import type { Block, Field } from 'payload'
import { categoryField } from '@bunyaan/payload-categorization'
import { isRtlLocale } from '@bunyaan/locale-utils'
import { subscriptionblockLocales } from './config.locales'

export interface SubscriptionBlockOptions {
  /**
   * Whether to include category selection fields (requires @bunyaan/payload-categorization).
   * @default true
   */
  enableCategories?: boolean
}

export function createSubscriptionBlock(options: SubscriptionBlockOptions = {}): Block {
  const { enableCategories = true } = options

  const fields: Field[] = [
    {
      name: 'alternateBgColor',
      type: 'checkbox',
      label: subscriptionblockLocales.labelAlternateBgColor,
      defaultValue: false,
    },
    {
      name: 'title',
      type: 'text',
      label: subscriptionblockLocales.labelTitle,
      localized: true,
      defaultValue: ({ locale }: any) =>
        isRtlLocale(locale) ? 'اشترك في النشرة البريدية' : 'Stay Updated! 🚀',
    },
    {
      name: 'description',
      type: 'textarea',
      label: subscriptionblockLocales.labelDescription,
      localized: true,
      defaultValue: ({ locale }: any) =>
        isRtlLocale(locale)
          ? 'اشترك لتصلك أحدث العروض والأخبار أولاً بأول'
          : 'Be the first to know about our latest news and updates.',
    },
    {
      name: 'enableNameField',
      type: 'checkbox',
      label: subscriptionblockLocales.labelEnableNameField,
      defaultValue: false,
    },
  ]

  if (enableCategories) {
    fields.push(
      {
        name: 'enableCategorySelection',
        type: 'checkbox',
        label: subscriptionblockLocales.labelEnableCategorySelection,
        defaultValue: false,
        admin: {
          description: subscriptionblockLocales.descEnableCategorySelection,
        },
      },
      categoryField({
        rootSlug: 'newsletter',
        name: 'categories',
        hasMany: true,
        label: subscriptionblockLocales.labelCategories,
        admin: {
          description: subscriptionblockLocales.descCategories,
        },
      }),
    )
  }

  return {
    slug: 'subscriptionBlock',
    imageURL: '/admin/thumbnails/subscription-block.png',
    labels: {
      singular: subscriptionblockLocales.singularSubscriptionSection,
      plural: subscriptionblockLocales.pluralSubscriptionSection,
    },
    interfaceName: 'SubscriptionBlockProps',
    admin: {
      group: 'Marketing',
    },
    fields,
  }
}

export const SubscriptionBlock: Block = createSubscriptionBlock({ enableCategories: true })
