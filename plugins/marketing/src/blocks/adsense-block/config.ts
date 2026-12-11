import type { Block } from 'payload'
import { adsenseblockLocales } from './config.locales'

export const AdsenseBlock: Block = {
  slug: 'adsenseBlock',
  interfaceName: 'AdsenseBlockProps',
  imageURL: '/admin/thumbnails/adsense-block.png',
  labels: {
    singular: adsenseblockLocales.singularAdsenseBlock,
    plural: adsenseblockLocales.pluralAdsenseBlocks,
  },
  admin: {
    group: 'Ads',
  },
  fields: [
    {
      name: 'dataAdSlot',
      type: 'text',
      label: adsenseblockLocales.labelDataAdSlot,
      required: true,
      admin: {
        description: adsenseblockLocales.descriptionTheNumericIdOfTh,
      },
    },
    {
      name: 'dataAdFormat',
      type: 'select',
      label: adsenseblockLocales.labelDataAdFormat,
      defaultValue: 'auto',
      options: [
        { label: adsenseblockLocales.labelAuto, value: 'auto' },
        { label: adsenseblockLocales.labelRectangle, value: 'rectangle' },
        { label: adsenseblockLocales.labelVertical, value: 'vertical' },
        { label: adsenseblockLocales.labelHorizontal, value: 'horizontal' },
      ],
      required: true,
    },
    {
      name: 'dataAdLayout',
      type: 'select',
      label: adsenseblockLocales.labelDataAdLayout,
      defaultValue: '',
      options: [
        { label: adsenseblockLocales.labelNone_Default, value: '' },
        { label: adsenseblockLocales.labelInArticle, value: 'in-article' },
        { label: adsenseblockLocales.labelInFeed, value: 'in-feed' },
        { label: adsenseblockLocales.labelCustom, value: 'custom' },
      ],
      admin: {
        description: adsenseblockLocales.descriptionUsedForInFeedOr,
      },
    },
    {
      name: 'dataAdLayoutCustom',
      type: 'text',
      label: adsenseblockLocales.labelDataAdLayoutCustom,
      admin: {
        condition: (data, siblingData) => siblingData?.dataAdLayout === 'custom',
        description: adsenseblockLocales.descriptionEnterTheCustomLay,
      },
    },
  ],
}
