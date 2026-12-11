import type { Block } from 'payload'
import { publicProfileBlockLocales } from './config.locales'

export const PublicProfile: Block = {
  slug: 'publicProfile',
  imageURL: 'https://cloud.bunyaan.co.uk/public-profile.png',
  labels: {
    singular: publicProfileBlockLocales.singular,
    plural: publicProfileBlockLocales.plural,
  },
  interfaceName: 'PublicProfileBlockProps',
  admin: {
    group: 'Accounts',
  },
  fields: [
    {
      name: 'showBadges',
      type: 'checkbox',
      label: publicProfileBlockLocales.labelShowBadges,
      defaultValue: true,
    },
    {
      name: 'showActivity',
      type: 'checkbox',
      label: publicProfileBlockLocales.labelShowActivity,
      defaultValue: true,
    },
    {
      name: 'showBio',
      type: 'checkbox',
      label: publicProfileBlockLocales.labelShowBio,
      defaultValue: true,
    },
  ],
}
