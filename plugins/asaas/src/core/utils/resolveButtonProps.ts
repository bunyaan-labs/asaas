export type ButtonFieldVariant =
  | 'primary'
  | 'secondary'
  | 'destructive'
  | 'outline'
  | 'ghost'
  | 'link'
  | 'custom'

export type ButtonFieldSize = 'small' | 'medium' | 'large' | 'sm' | 'default' | 'lg' | 'icon'

export interface ButtonFieldValue {
  variant?: ButtonFieldVariant | string | null
  size?: ButtonFieldSize | string | null
  bgColour?: string | null
  textColour?: string | null
  customColors?: {
    background?: string | null
    foreground?: string | null
    border?: string | null
  } | null
  icon?: any
  iconPosition?: 'left' | 'right' | null
  [key: string]: any
}

export interface ButtonFieldDefaults {
  variant?: ButtonFieldVariant
  size?: ButtonFieldSize
  backgroundColor?: string
  textColor?: string
  borderColor?: string
  iconPosition?: 'left' | 'right'
}

export interface ResolvedButtonFieldProps {
  variant: ButtonFieldVariant
  size: ButtonFieldSize
  backgroundColor?: string
  textColor?: string
  borderColor?: string
  icon?: any
  iconPosition?: 'left' | 'right'
}

function cleanColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

function resolveButtonIcon(icon: unknown): any {
  if (!icon) return undefined
  if (typeof icon !== 'object') return icon
  const iconObj = icon as Record<string, any>
  // React elements are valid icons as-is
  if ('$$typeof' in iconObj || 'type' in iconObj && typeof iconObj.type === 'function') {
    return icon
  }
  if (iconObj.type === 'none') return undefined
  if (iconObj.type === 'media') {
    return iconObj.media ? icon : undefined
  }
  if (typeof iconObj.name === 'string' && iconObj.name.trim().length > 0) {
    return {
      ...iconObj,
      type: iconObj.type || 'name',
    }
  }
  return undefined
}

/**
 * Resolves rendering props (`variant`, `size`, colors, `icon`, `iconPosition`) for `<AsaasButton />`
 * from a Payload `buttonField` object with safe caller defaults.
 */
export function resolveButtonFieldProps(
  button: ButtonFieldValue | null | undefined,
  defaults: ButtonFieldDefaults = {},
): ResolvedButtonFieldProps {
  const variant = ((button?.variant && String(button.variant).trim()) ||
    defaults.variant ||
    'primary') as ButtonFieldVariant

  const size = ((button?.size && String(button.size).trim()) ||
    defaults.size ||
    'default') as ButtonFieldSize

  const backgroundColor =
    cleanColor(button?.customColors?.background) ??
    cleanColor(button?.bgColour) ??
    cleanColor(defaults.backgroundColor)

  const textColor =
    cleanColor(button?.customColors?.foreground) ??
    cleanColor(button?.textColour) ??
    cleanColor(defaults.textColor)

  const borderColor =
    cleanColor(button?.customColors?.border) ?? cleanColor(defaults.borderColor)

  const icon = resolveButtonIcon(button?.icon)
  const iconPosition =
    button?.iconPosition === 'right' || button?.iconPosition === 'left'
      ? button.iconPosition
      : defaults.iconPosition

  return {
    variant,
    size,
    ...(backgroundColor !== undefined ? { backgroundColor } : {}),
    ...(textColor !== undefined ? { textColor } : {}),
    ...(borderColor !== undefined ? { borderColor } : {}),
    ...(icon !== undefined ? { icon } : {}),
    ...(iconPosition !== undefined ? { iconPosition } : {}),
  }
}
