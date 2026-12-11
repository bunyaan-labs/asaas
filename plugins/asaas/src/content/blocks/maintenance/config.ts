import type { Block } from 'payload'
import { maintenanceLocales } from './config.locales'

export const Maintenance: Block = {
  slug: 'maintenance',
  imageURL: 'https://cloud.bunyaan.co.uk/maintenance.png',
  labels: {
    singular: maintenanceLocales.singularMaintenance,
    plural: maintenanceLocales.pluralMaintenance,
  },
  interfaceName: 'MaintenanceBlockProps',
  admin: {
    group: 'Support',
  },
  fields: [
    {
      name: 'title',
      label: maintenanceLocales.labelTitle,
      type: 'text',
      localized: true,
    },
    {
      name: 'description',
      label: maintenanceLocales.labelDescription,
      type: 'text',
      localized: true,
    },
  ],
}
