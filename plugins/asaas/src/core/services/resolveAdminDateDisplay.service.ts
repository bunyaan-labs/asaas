import 'only-server'
import type { Payload } from 'payload'
import {
  ADMIN_DATE_DISPLAY_PREFERENCE_KEY,
  normalizeAdminDateDisplayPref,
} from '../utils/adminDateDisplay'

/**
 * Creates a server-side resolver callback for sibling plugins (e.g. `@bunyaan/payload-ai`)
 * to read the current user's saved admin date locale & display format from
 * Payload's `payload-preferences` collection without hardcoding any Asaas imports
 * inside sibling plugins.
 */
export function createAsaasDateDisplayResolver(
  preferenceKey: string = ADMIN_DATE_DISPLAY_PREFERENCE_KEY,
): (args: {
  payload: Payload
  userId?: string | number
}) => Promise<{ dateLocale?: string; dateFormat?: string } | null> {
  return async ({ payload, userId }) => {
    if (!userId || typeof payload.find !== 'function') return null

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- internal payload collection slug
      const result = await payload.find({
        collection: 'payload-preferences' as any,
        where: {
          and: [
            { key: { equals: preferenceKey } },
            { 'user.value': { equals: userId } },
          ],
        },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })

      const doc = result?.docs?.[0] as { value?: unknown } | undefined
      if (!doc || doc.value === null || doc.value === undefined) {
        return null
      }

      return normalizeAdminDateDisplayPref(doc.value)
    } catch {
      return null
    }
  }
}
