'use client'

/**
 * AsaasButton — a robust, reusable button component built on top of the
 * Shadcn/UI `Button` primitive.
 *
 * Features:
 *  - Polymorphic: renders as `<a>` (Next.js Link) when `href` is provided,
 *    or as a `<button>` for click/submit actions.
 *  - Three custom sizes: `large`, `medium`, `small`.
 *  - ButtonTheme-aware: reads per-variant colours from `useButtonTheme` which
 *    back gracefully to CSS variable references when the provider is absent.
 *  - Dark-mode-aware: switches palette automatically when `useTheme` reports
 *    the dark mode is active.
 *  - Icon support: optional `icon` rendered before the label with RTL-aware spacing.
 *  - Locale / text-direction: reads the `language` cookie and sets `dir` + `lang`.
 *  - Frontend editing: optional `editable` prop makes button labels inline-editable.
 */

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { cn } from '@/core'
import { buttonVariants } from '@bunyaan/ui'
import { Loader as LoaderIcon } from 'lucide-react'
import { AsaasIcon, AsaasIconProps, hasAsaasIcon } from './AsaasIcon'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'

export type ButtonVariantName =
  | 'primary'
  | 'secondary'
  | 'destructive'
  | 'outline'
  | 'ghost'
  | 'link'
  | 'custom'

export interface ButtonVariantStyle {
  backgroundColor?: string
  color?: string
  borderColor?: string
  border?: string
  hoverBackgroundColor?: string
  hoverColor?: string
}

/** Config for making the button label editable via frontend editor */
export interface AsaasButtonEditableConfig {
  /** ID of the Page document this block belongs to */
  pageId: string | number
  /** ID of the block inside page.layout[] */
  blockId: string
  /** Field path for the button label (e.g. 'primaryButton.link.label') */
  field: string
  /** Locale code */
  locale?: string
  /** Placeholder text shown when label is empty */
  placeholder?: string
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** The named sizes exposed by AsaasButton (accepts both named tokens and Payload buttonField size tokens). */
type AsaasButtonSize = 'large' | 'medium' | 'small' | 'lg' | 'default' | 'sm' | 'icon'

/** Shared props that are always present regardless of rendering mode. */
interface AsaasButtonBaseProps {
  /** Visual variant — drives colour lookup in ButtonThemeContext. */
  variant?: ButtonVariantName
  /** Named size. Mapped to Shadcn size tokens internally. */
  size?: AsaasButtonSize
  /** Additional class names merged via `cn`. */
  className?: string
  /** Inline style overrides applied AFTER theme-derived styles. */
  style?: React.CSSProperties
  /** Human-readable button label. Receives the correct `dir` and `lang`. */
  label?: React.ReactNode
  /**
   * Optional icon component rendered immediately before the label.
   * Pass any React element or AsaasIconProps object.
   */
  icon?: React.ReactNode | AsaasIconProps
  /** Direction of the button. */
  dir?: 'ltr' | 'rtl'
  /**
   * Explicitly override the button background colour.
   * Takes precedence over the ButtonThemeContext value.
   */
  backgroundColor?: string
  /**
   * Explicitly override the button text colour.
   * Takes precedence over the ButtonThemeContext value.
   */
  textColor?: string
  /**
   * Explicitly override the button border.
   * Accepts any CSS border value, e.g. '1px solid #fff'.
   * When set, takes precedence over the variant's border/borderColor from context.
   */
  borderColor?: string
  /** Disabled state forwarded to the underlying element. */
  disabled?: boolean
  /** Whether the button is in a loading state. Displays a loading icon and prevents interaction. */
  loading?: boolean
  /** Position of the icon relative to the label. Defaults to 'left'. */
  iconPosition?: 'left' | 'right'
  /** ARIA label for accessibility. */
  'aria-label'?: string
  /** Standard HTML id attribute. */
  id?: string
  /** Standard ARIA role attribute. */
  role?: React.AriaRole
  /** Optional gamification activity to trigger when the button is clicked */
  triggerActivity?: string | any
  /**
   * Configuration for making the button label editable via frontend editor.
   * When provided, the label becomes inline-editable in edit mode.
   */
  editable?: AsaasButtonEditableConfig
  /** Data attributes passed through via rest spread. */
  [key: `data-${string}`]: unknown
}

/** Props when the button renders as a link (`href` required, `onClick` absent). */
export interface AsaasButtonLinkProps extends AsaasButtonBaseProps {
  href: string
  onClick?: React.MouseEventHandler<HTMLAnchorElement>
  newTab?: boolean
  type?: never
}

/** Props when the button renders as a `<button>` with an explicit click handler. */
export interface AsaasButtonActionProps extends AsaasButtonBaseProps {
  href?: never
  onClick: React.MouseEventHandler<HTMLButtonElement>
  newTab?: never
  type?: 'button'
}

/**
 * Props when the button is a form submit / reset button.
 * No `onClick` or `href` is required — the browser handles form submission.
 */
export interface AsaasButtonSubmitProps extends AsaasButtonBaseProps {
  href?: never
  onClick?: never
  newTab?: never
  type: 'submit' | 'reset'
}

export type AsaasButtonProps =
  | AsaasButtonLinkProps
  | AsaasButtonActionProps
  | AsaasButtonSubmitProps

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Map our named sizes to Shadcn size tokens and responsive extra class overrides.
 *
 * Responsive scale (lowest → highest priority):
 *   mobile (default) → tablet (md:) → desktop (lg:)
 *
 * small  → mobile: ~xs  | tablet: xs   | desktop: sm  (text-xs  / sm)
 * medium → mobile: ~sm  | tablet: sm   | desktop: base (text-sm  / base)
 * large  → mobile: ~sm  | tablet: base | desktop: lg  (text-base / lg)
 */
const smallSize = {
  shadcnSize: 'sm' as const,
  // mobile: very compact | tablet: compact | desktop: small
  extraClass:
    'text-[0.65rem] px-2 py-1 h-6 md:text-xs md:px-3 md:py-1.5 md:h-7 lg:text-xs lg:px-3 lg:py-1.5 lg:h-7',
}

const mediumSize = {
  shadcnSize: 'default' as const,
  // mobile: compact | tablet: small | desktop: medium
  extraClass:
    'text-xs px-3 py-1.5 h-7 md:text-sm md:px-4 md:py-2 md:h-9 lg:text-sm lg:px-4 lg:py-2 lg:h-9',
}

const largeSize = {
  shadcnSize: 'lg' as const,
  // mobile: medium-like | tablet: medium-large | desktop: large
  extraClass:
    'text-sm px-4 py-2 h-9 md:text-base md:px-5 md:py-2.5 md:h-10 lg:text-base lg:px-6 lg:py-3 lg:h-11 lg:font-semibold font-medium',
}

const iconSize = {
  shadcnSize: 'icon' as const,
  extraClass: 'size-9 p-0',
}

const iconSizeMap: Record<AsaasButtonSize, string> = {
  small: 'size-3.5 shrink-0',
  sm: 'size-3.5 shrink-0',
  medium: 'size-4 shrink-0',
  default: 'size-4 shrink-0',
  large: 'size-5 shrink-0',
  lg: 'size-5 shrink-0',
  icon: 'size-5 shrink-0',
}

const sizeMap: Record<
  AsaasButtonSize,
  { shadcnSize: 'sm' | 'default' | 'lg' | 'icon'; extraClass: string }
> = {
  small: smallSize,
  sm: smallSize,
  medium: mediumSize,
  default: mediumSize,
  large: largeSize,
  lg: largeSize,
  icon: iconSize,
}

const normalizeIconProps = (icon: unknown): AsaasIconProps | null => {
  if (!icon) return null
  if (typeof icon === 'string') {
    const trimmed = icon.trim()
    return trimmed && hasAsaasIcon(trimmed)
      ? ({ type: 'name', name: trimmed } as AsaasIconProps)
      : null
  }
  if (typeof icon !== 'object') return null
  const iconObj = icon as Record<string, unknown>
  if (iconObj.type === 'none') return null
  if (iconObj.type === 'media') {
    return iconObj.media ? (icon as AsaasIconProps) : null
  }
  const hasName = typeof iconObj.name === 'string' && iconObj.name.trim().length > 0
  if (iconObj.type === 'name' || (!iconObj.type && hasName)) {
    const trimmedName = hasName ? (iconObj.name as string).trim() : ''
    return trimmedName && hasAsaasIcon(trimmedName)
      ? ({ ...iconObj, type: 'name', name: trimmedName } as AsaasIconProps)
      : null
  }
  return iconObj.type ? (icon as AsaasIconProps) : null
}

const isRenderableIcon = (icon: React.ReactNode | AsaasIconProps | undefined | null): boolean => {
  if (!icon) return false
  if (React.isValidElement(icon)) return true
  if (typeof icon === 'string' || typeof icon === 'object') {
    return normalizeIconProps(icon) !== null
  }
  return true
}

const renderIcon = (icon: React.ReactNode | AsaasIconProps, size: AsaasButtonSize) => {
  if (!icon) return null

  if (React.isValidElement(icon)) return icon

  if (typeof icon === 'string' || typeof icon === 'object') {
    const normalized = normalizeIconProps(icon)
    if (!normalized) return null
    return <AsaasIcon {...normalized} className={iconSizeMap[size] ?? 'size-4 shrink-0'} />
  }

  return icon
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const AsaasButton = React.memo(
  React.forwardRef<HTMLButtonElement | HTMLAnchorElement, AsaasButtonProps>((props, ref) => {
    const {
      href,
      onClick,
      variant = 'primary',
      size = 'medium',
      className,
      style,
      label,
      icon,
      dir = 'ltr',
      backgroundColor,
      textColor,
      borderColor: borderColorProp,
      disabled,
      loading,
      newTab,
      type = 'button',
      iconPosition = 'left',
      'aria-label': ariaLabel,
      triggerActivity,
      editable,
      ...rest
    } = props

    // Frontend editing context
    const { editModeActive } = useFrontendEdit()

    const activityKey = useMemo(() => {
      if (!triggerActivity) return undefined
      if (typeof triggerActivity === 'object' && triggerActivity !== null) {
        return (triggerActivity as { key?: string }).key
      }
      if (typeof triggerActivity === 'string') return triggerActivity
      return undefined
    }, [triggerActivity])

    const handleInteraction = async (
      e: React.MouseEvent<HTMLButtonElement | HTMLAnchorElement>,
    ) => {
      if (triggerActivity && activityKey && typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('asaas:gamification:activity', { detail: { activityKey } }),
        )
      }

      if (onClick) {
        onClick(e as any)
      }
    }

    const fallbackStyles: Record<string, ButtonVariantStyle> = {
      default: {
        backgroundColor: 'var(--primary)',
        color: 'var(--primary-foreground)',
        border: '1px solid transparent',
      },
      primary: {
        backgroundColor: 'var(--primary)',
        color: 'var(--primary-foreground)',
        border: '1px solid transparent',
      },
      secondary: {
        backgroundColor: 'var(--secondary)',
        color: 'var(--secondary-foreground)',
        border: '1px solid transparent',
      },
      outline: {
        backgroundColor: 'transparent',
        color: 'var(--primary)',
        border: '1px solid var(--primary)',
      },
      ghost: {
        backgroundColor: 'transparent',
        color: 'var(--primary)',
        border: '1px solid var(--primary)',
      },
      destructive: {
        backgroundColor: 'var(--destructive)',
        color: '#ffffff',
        border: '1px solid transparent',
      },
      link: {
        backgroundColor: 'transparent',
        color: 'var(--accent, var(--primary))',
        border: 'none',
      },
      custom: { backgroundColor: 'transparent', color: 'inherit', border: 'none' },
    }
    const variantStyle: ButtonVariantStyle = fallbackStyles[variant] ?? fallbackStyles.default

    // Explicit prop overrides take precedence over the context values.
    // Border precedence: explicit borderColor prop > variant border shorthand > variant borderColor.
    const themeStyle: React.CSSProperties = {
      backgroundColor: backgroundColor ?? variantStyle.backgroundColor,
      color: textColor ?? variantStyle.color,
      ...(borderColorProp
        ? { borderColor: borderColorProp }
        : variantStyle.border && !backgroundColor
          ? { border: variantStyle.border }
          : variantStyle.borderColor && !backgroundColor
            ? { borderColor: variantStyle.borderColor }
            : {}),
      ...style,
    }

    // ------------------------------------------------------------------
    // Hover & active interaction state
    // ------------------------------------------------------------------
    const [isHovered, setIsHovered] = useState(false)
    const [isPressed, setIsPressed] = useState(false)
    /**
     * Returns an inset box-shadow that tints the background on hover
     * WITHOUT touching text colour.
     *
     * - Solid variants (default, secondary, destructive): dark overlay → darken bg
     * - Transparent variants (outline, ghost, link): neutral overlay → add subtle fill
     */
    const hoverOverlay = (): string => {
      if (!isHovered || disabled || loading) return ''
      const isTransparent = variant === 'outline' || variant === 'ghost' || variant === 'link'
      // Inset shadow with a large spread fills the entire element surface.
      return isTransparent
        ? 'inset 0 0 0 9999px rgba(128, 128, 128, 0.12)'
        : 'inset 0 0 0 9999px rgba(0, 0, 0, 0.1)'
    }

    const loadingOverlay = (): string => {
      if (!loading) return ''
      const isTransparent = variant === 'outline' || variant === 'ghost' || variant === 'link'
      return isTransparent
        ? 'inset 0 0 0 9999px rgba(128, 128, 128, 0.08)'
        : 'inset 0 0 0 9999px rgba(0, 0, 0, 0.15)'
    }

    const isEffectivelyDisabled = disabled || loading

    const interactionHandlers = isEffectivelyDisabled
      ? {}
      : {
          onMouseEnter: () => setIsHovered(true),
          onMouseLeave: () => {
            setIsHovered(false)
            setIsPressed(false)
          },
          onMouseDown: () => setIsPressed(true),
          onMouseUp: () => setIsPressed(false),
          onFocus: () => setIsHovered(true),
          onBlur: () => {
            setIsHovered(false)
            setIsPressed(false)
          },
        }

    // ------------------------------------------------------------------
    // Sizing
    // ------------------------------------------------------------------
    const hasIcon = isRenderableIcon(icon)
    const isIconOnly = size === 'icon' && hasIcon
    const { shadcnSize, extraClass } = sizeMap[size] ?? sizeMap.medium
    const effectiveSizeClass = size === 'icon' && !hasIcon ? 'w-auto min-w-9 h-9 px-3' : extraClass

    // ------------------------------------------------------------------
    // Shared class string
    // We use buttonVariants for structural/layout classes but rely on
    // inline styles (above) for all colour decisions, so that the CMS
    // theme drives the visual output rather than Tailwind defaults.
    // ------------------------------------------------------------------
    const classes = cn(
      buttonVariants({ variant }),
      'box-border',
      effectiveSizeClass,
      variant === 'link' && 'underline underline-offset-4',
      'active:scale-[0.98] active:translate-y-0 transition-all duration-150',
      'disabled:pointer-events-auto',
      className,
    )

    // ------------------------------------------------------------------
    // Inner content
    // ------------------------------------------------------------------
    // Render the label - either as EditableText (when editable config provided and in edit mode)
    // or as a plain span.
    //
    // IMPORTANT: If `label` is already a React element (e.g., an EditableText passed by the parent),
    // we render it as-is to avoid nested EditableText components which would cause rendering issues.
    // The `editable` prop only applies when `label` is a string or empty.
    //
    // When editable is provided and edit mode is active, we show EditableText even if label is empty,
    // so admins can discover and edit hidden buttons.
    const renderLabel = () => {
      // If label is a React element, render it directly without wrapping
      // This handles cases where the parent already passes an EditableText as the label
      if (React.isValidElement(label)) {
        return (
          <span dir={dir} className={isIconOnly ? 'sr-only' : undefined}>
            {label}
          </span>
        )
      }

      const labelText = typeof label === 'string' ? label : ''

      // Use EditableText when editable config is provided and edit mode is active
      // This allows admins to edit empty/hidden button labels
      if (editable && editModeActive) {
        return (
          <EditableText
            value={labelText}
            pageId={editable.pageId}
            blockId={editable.blockId}
            field={editable.field}
            locale={editable.locale}
            as="span"
            className={isIconOnly ? 'sr-only' : undefined}
            placeholder={editable.placeholder ?? 'Button'}
          />
        )
      }

      // No label and no editable config - render nothing
      if (!label) return null

      return (
        <span dir={dir} className={isIconOnly ? 'sr-only' : undefined}>
          {label}
        </span>
      )
    }

    // In edit mode with editable config, always render the button even without label/href
    // so admins can discover hidden buttons
    const shouldRenderInEditMode = editable && editModeActive

    const innerContent = (
      <span className={cn('flex items-center justify-center gap-2 flex-row')}>
        {loading && iconPosition === 'left' && (
          <span className="inline-flex shrink-0 items-center animate-spin" aria-hidden="true">
            <LoaderIcon />
          </span>
        )}
        {!loading && hasIcon && iconPosition === 'left' && (
          <span className="inline-flex shrink-0 items-center" aria-hidden="true">
            {renderIcon(icon, size)}
          </span>
        )}
        {renderLabel()}
        {loading && iconPosition === 'right' && (
          <span className="inline-flex shrink-0 items-center animate-spin" aria-hidden="true">
            <LoaderIcon />
          </span>
        )}
        {!loading && hasIcon && iconPosition === 'right' && (
          <span className="inline-flex shrink-0 items-center" aria-hidden="true">
            {renderIcon(icon, size)}
          </span>
        )}
      </span>
    )

    // ------------------------------------------------------------------
    // Combined style: base theme → hover/active interaction → caller overrides
    //
    // Layer order (lowest → highest priority):
    //   1. themeStyle     — variant colours from ButtonThemeContext
    //   2. baseInteraction — cursor, transition (always present)
    //   3. hoverInteraction — brightness filter + lift transform (dynamic)
    //   4. style prop      — caller explicit overrides
    // ------------------------------------------------------------------
    const baseInteraction: React.CSSProperties = {
      cursor: disabled ? 'not-allowed' : loading ? 'wait' : 'pointer',
      transition: 'box-shadow 0.18s ease, transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1)',
      userSelect: 'none',
      ...(loading ? { boxShadow: loadingOverlay() } : {}),
    }

    const hoverInteraction: React.CSSProperties =
      isHovered && !isEffectivelyDisabled
        ? {
            boxShadow: isPressed ? 'inset 0 0 0 9999px rgba(0, 0, 0, 0.18)' : hoverOverlay(),
            transform: isPressed ? 'translateY(0px) scale(0.98)' : 'translateY(-2px)',
          }
        : {}

    const combinedStyle: React.CSSProperties = {
      ...themeStyle,
      ...baseInteraction,
      ...hoverInteraction,
      ...style,
    }

    // ------------------------------------------------------------------
    // Render: link mode
    // ------------------------------------------------------------------
    if (href) {
      const linkProps = newTab ? { rel: 'noopener noreferrer', target: '_blank' } : {}
      return (
        <Link
          ref={ref as React.Ref<HTMLAnchorElement>}
          href={href}
          {...linkProps}
          data-slot="button"
          data-variant={variant}
          data-size={shadcnSize}
          dir={dir}
          className={cn(classes, isEffectivelyDisabled && 'opacity-50 pointer-events-none')}
          style={combinedStyle}
          aria-label={ariaLabel}
          onClick={handleInteraction}
          {...interactionHandlers}
          {...(rest as React.AnchorHTMLAttributes<HTMLAnchorElement>)}
        >
          {innerContent}
        </Link>
      )
    }

    // ------------------------------------------------------------------
    // Render: button mode (onClick or type=submit/reset)
    // ------------------------------------------------------------------
    return (
      <button
        ref={ref as React.Ref<HTMLButtonElement>}
        type={type}
        data-slot="button"
        data-variant={variant}
        data-size={shadcnSize}
        dir={dir}
        className={classes}
        style={combinedStyle}
        disabled={isEffectivelyDisabled}
        onClick={handleInteraction}
        aria-label={ariaLabel}
        {...interactionHandlers}
        {...(rest as React.ButtonHTMLAttributes<HTMLButtonElement>)}
      >
        {innerContent}
      </button>
    )
  }),
)

AsaasButton.displayName = 'AsaasButton'
