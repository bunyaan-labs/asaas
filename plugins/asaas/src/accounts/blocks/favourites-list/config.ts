import type { Block } from 'payload'

export const FavouritesList: Block = {
  slug: 'favouritesList',
  imageURL: 'https://cloud.bunyaan.co.uk/favourites-list.png',
  labels: {
    singular: { en: 'Favourites List', ar: 'قائمة المفضلة' },
    plural: { en: 'Favourites Lists', ar: 'قوائم المفضلة' },
  },
  interfaceName: 'FavouritesListBlockType',
  admin: {
    group: 'Auth & Accounts',
  },
  fields: [
    {
      name: 'layout',
      type: 'select',
      label: { en: 'Layout', ar: 'التخطيط' },
      defaultValue: 'grid',
      options: [
        { label: { en: 'Grid', ar: 'شبكة' }, value: 'grid' },
        { label: { en: 'List', ar: 'قائمة' }, value: 'list' },
      ],
    },
    {
      name: 'columns',
      type: 'select',
      label: { en: 'Columns', ar: 'الأعمدة' },
      defaultValue: '3',
      options: [
        { label: { en: '2 Columns', ar: 'عمودان' }, value: '2' },
        { label: { en: '3 Columns', ar: '3 أعمدة' }, value: '3' },
        { label: { en: '4 Columns', ar: '4 أعمدة' }, value: '4' },
      ],
    },
  ],
}
