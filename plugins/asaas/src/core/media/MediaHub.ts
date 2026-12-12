import type { GlobalConfig } from 'payload'
import { adminOrEditor } from '../access/adminOrEditor'

export const MediaHub: GlobalConfig = {
  slug: 'media-hub',
  label: {
    en: 'Media',
    ar: 'الوسائط',
  },
  access: {
    read: adminOrEditor,
  },
  admin: {
    group: {
      en: 'Content',
      ar: 'المحتوى',
    },
    components: {
      views: {
        edit: {
          root: {
            Component: '@bunyaan/asaas/admin/MediaHubView#MediaHubView',
          },
        },
      },
    },
  },
  fields: [],
}

export default MediaHub
