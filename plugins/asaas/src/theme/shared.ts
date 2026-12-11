import type { ThemeMode } from './types'

export { themeLocalStorageKey, defaultTheme } from './types'

export const getImplicitPreference = (): ThemeMode | null => {
  const mediaQuery = '(prefers-color-scheme: dark)'
  const mql = window.matchMedia(mediaQuery)
  const hasImplicitPreference = typeof mql.matches === 'boolean'

  if (hasImplicitPreference) {
    return mql.matches ? 'dark' : 'light'
  }

  return null
}
