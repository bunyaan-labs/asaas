import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export {
  readEmailTemplate,
  renderEmailTemplate,
} from '@bunyaan/payload-realtime'

let cachedAsaasTemplate: string | null = null

export function getAsaasEmailTemplate(): string {
  if (cachedAsaasTemplate) return cachedAsaasTemplate

  try {
    const currentDir = path.dirname(fileURLToPath(import.meta.url))
    const templatePath = path.join(currentDir, 'emailTemplate.ejs')
    if (fs.existsSync(templatePath)) {
      cachedAsaasTemplate = fs.readFileSync(templatePath, 'utf8')
      return cachedAsaasTemplate
    }
  } catch {
    // Fallback if import.meta.url is unavailable
  }

  try {
    const cwdTemplatePath = path.join(
      process.cwd(),
      'plugins/asaas/src/notifications/emails/emailTemplate.ejs',
    )
    if (fs.existsSync(cwdTemplatePath)) {
      cachedAsaasTemplate = fs.readFileSync(cwdTemplatePath, 'utf8')
      return cachedAsaasTemplate
    }
  } catch {
    // Ignore fallback failure
  }

  return ''
}
