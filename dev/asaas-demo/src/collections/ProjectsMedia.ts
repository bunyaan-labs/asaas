import path from 'path'
import { fileURLToPath } from 'url'
import { createAsaasUploadCollection } from '@bunyaan/asaas'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

/**
 * ProjectsMedia upload collection created using the Asaas upload collection factory (`createAsaasUploadCollection`).
 *
 * Integrates standard Asaas media features:
 * - Folder hierarchy enabled (`folders: true`)
 * - Clean Admin UI grouping (`admin: { group: false }`) integrated into Media Hub
 * - Alt text (with automatic filename fallback) & caption richText fields
 * - URL normalization hook (`formatMediaUrl`)
 * - Role-based access control (Admins/Editors manage, public read)
 */
export const ProjectsMedia = createAsaasUploadCollection({
  slug: 'projects-media',
  labels: {
    singular: {
      en: 'Project Media',
      ar: 'وسائط المشروع',
    },
    plural: {
      en: 'Projects Media',
      ar: 'وسائط المشاريع',
    },
  },
  staticDir: path.resolve(dirname, '../../public/media'),
})

export default ProjectsMedia
