import type { Payload } from 'payload'
import type { Theme as ThemeGlobal } from '../payload-types'
import { getCachedGlobal } from '../export/payload'
import { resolveThemeData } from './resolveThemeData'
import type { ThemeGlobalData } from './types'

export interface GetThemeDataOptions {
  payload?: Payload
  fallbackPreset?: string
}

/**
 * Server-side helper to fetch and resolve ThemeGlobalData from the CMS theme global.
 * Ideal for custom layouts and pages:
 *
 * @example
 * ```tsx
 * import { getThemeData, ThemeProvider, ThemeVariables } from '@bunyaan/asaas/theme'
 *
 * export default async function CustomLayout({ children }: { children: React.ReactNode }) {
 *   const themeData = await getThemeData()
 *   return (
 *     <ThemeProvider themeData={themeData}>
 *       <ThemeVariables themeData={themeData} />
 *       {children}
 *     </ThemeProvider>
 *   )
 * }
 * ```
 */
export async function getThemeData(options: GetThemeDataOptions = {}): Promise<ThemeGlobalData> {
  const { payload, fallbackPreset = 'default_monochrome' } = options
  let themeDoc: ThemeGlobal | undefined

  if (payload) {
    try {
      themeDoc = (await payload.findGlobal({ slug: 'theme' })) as ThemeGlobal
    } catch {
      themeDoc = undefined
    }
  } else {
    try {
      themeDoc = await getCachedGlobal('theme', 1)()
    } catch {
      themeDoc = undefined
    }
  }

  return resolveThemeData(themeDoc, fallbackPreset)
}
