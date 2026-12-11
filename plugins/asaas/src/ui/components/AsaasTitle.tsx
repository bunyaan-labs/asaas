/**
 * AsaasTitle Component
 *
 * A reusable title component for responsive headings.
 * Supports localization by allowing text direction (`ltr` or `rtl`).
 * Allows customization of heading levels, font size, weight, line height,
 * color and text alignment — all expressed via Tailwind utility classes.
 *
 * @component
 * @example
 * ```tsx
 * // Large heading with right alignment and RTL text direction
 * <AsaasTitle as="h1" titleSize="large" weight="900" lineHeight="large" color="text-primary" dir="rtl">
 *   العنوان باللغة العربية
 * </AsaasTitle>
 *
 * // Small heading with center alignment and LTR text direction
 * <AsaasTitle as="h3" titleSize="small" textAlign="center" color="text-inverted" dir="ltr">
 *   This is a small heading with centered text.
 * </AsaasTitle>
 * ```
 *
 * @param {'h1'|'h2'|'h3'|'h4'|'h5'|'h6'} [as='h2'] - HTML heading level.
 * @param {'small'|'medium'|'large'|'extraLarge'} [titleSize='medium'] - Responsive font size.
 * @param {'500'|'700'|'900'} [weight='700'] - Font weight.
 * @param {'small'|'medium'|'large'|'extraLarge'} [lineHeight='medium'] - Responsive line height.
 * @param {'text-primary'|'text-inverted'|'accent'|'secondary'} [color='text-primary'] - Text colour.
 * @param {Alignment | ResponsiveAlignment} [textAlign='right'] - Text alignment (static or responsive).
 * @param {'ltr'|'rtl'} [dir='rtl'] - Text direction.
 * @param {React.ReactNode} children - Heading content.
 *
 * @returns {React.ReactElement} The rendered heading element.
 */

import React from 'react'
import { cn } from '@/core'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Alignment = 'left' | 'center' | 'right'

type ResponsiveAlignment = {
  base?: Alignment
  md?: Alignment
  lg?: Alignment
  xl?: Alignment
}

interface AsaasTitleProps {
  children: React.ReactNode
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
  dir?: 'ltr' | 'rtl'
  titleSize?: 'small' | 'medium' | 'large' | 'extraLarge'
  weight?: '500' | '700' | '900'
  lineHeight?: 'small' | 'medium' | 'large' | 'extraLarge'
  textAlign?: Alignment | ResponsiveAlignment
  color?: 'text-primary' | 'text-inverted' | 'accent' | 'secondary'
  className?: string
  style?: React.CSSProperties
  id?: string
}

// ---------------------------------------------------------------------------
// Static class maps — all responsive tokens resolved at build time
// ---------------------------------------------------------------------------

/**
 * Font-size maps (mobile → tablet → desktop).
 * Original Chakra values: small 18/20/18, medium 20/25/20, large 25/35/30, extraLarge 25/50/40
 */
const titleSizeClasses: Record<NonNullable<AsaasTitleProps['titleSize']>, string> = {
  small: 'text-[18px] md:text-[20px] xl:text-[18px]',
  medium: 'text-[20px] md:text-[25px] xl:text-[20px]',
  large: 'text-[25px] md:text-[35px] xl:text-[30px]',
  extraLarge: 'text-[25px] md:text-[50px] xl:text-[40px]',
}

/**
 * Line-height maps.
 * Original: small 18/20/18, medium 25/30/25, large 25/35/48, extraLarge 25/50/40
 */
const lineHeightClasses: Record<NonNullable<AsaasTitleProps['lineHeight']>, string> = {
  small: 'leading-[18px] md:leading-[20px] xl:leading-[18px]',
  medium: 'leading-[25px] md:leading-[30px] xl:leading-[25px]',
  large: 'leading-[25px] md:leading-[35px] xl:leading-[48px]',
  extraLarge: 'leading-[25px] md:leading-[50px] xl:leading-[40px]',
}

const weightClasses: Record<NonNullable<AsaasTitleProps['weight']>, string> = {
  '500': 'font-medium',
  '700': 'font-bold',
  '900': 'font-black',
}

/** Maps the semantic colour names to Tailwind colour utilities. */
const colorClasses: Record<NonNullable<AsaasTitleProps['color']>, string> = {
  'text-primary': 'text-foreground',
  'text-inverted': 'text-background',
  accent: 'text-primary',
  secondary: 'text-muted-foreground',
}

const alignClass: Record<Alignment, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
}

/** Resolve static or responsive textAlign to Tailwind class string. */
function resolveTextAlign(textAlign: Alignment | ResponsiveAlignment): string {
  if (typeof textAlign === 'string') return alignClass[textAlign]

  const parts: string[] = []
  if (textAlign.base) parts.push(alignClass[textAlign.base])
  if (textAlign.md) parts.push(`md:${alignClass[textAlign.md].replace('text-', 'text-')}`)
  if (textAlign.lg) parts.push(`lg:${alignClass[textAlign.lg].replace('text-', 'text-')}`)
  if (textAlign.xl) parts.push(`xl:${alignClass[textAlign.xl].replace('text-', 'text-')}`)
  return parts.join(' ')
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

const AsaasTitle: React.FC<AsaasTitleProps> = ({
  children,
  as: Tag = 'h2',
  dir = 'rtl',
  titleSize = 'medium',
  weight = '700',
  lineHeight = 'medium',
  color = 'text-primary',
  textAlign = 'right',
  className,
  style,
  id,
}) => {
  return (
    <Tag
      id={id}
      dir={dir}
      style={style}
      className={cn(
        // Font family — matches original 'Tajawal' declaration
        "font-['Tajawal',serif] not-italic",
        titleSizeClasses[titleSize],
        lineHeightClasses[lineHeight],
        weightClasses[weight],
        colorClasses[color],
        resolveTextAlign(textAlign),
        className,
      )}
    >
      {children}
    </Tag>
  )
}

export { AsaasTitle, AsaasTitle as default }
