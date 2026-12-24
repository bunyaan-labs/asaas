export const THEME_PRESET_STORAGE_KEY = 'asaas-demo-theme-preset'
export const THEME_CSS_STORAGE_KEY = 'asaas-demo-theme-override-css'
export const THEME_OVERRIDE_STYLE_ID = 'demo-theme-override'

export interface DemoThemePreset {
  key: string
  label: string
  lightColors: [string, string, string, string, string]
  darkColors: [string, string, string, string, string]
  css: string
}
