'use client'

import React from 'react'
import {
  Users,
  TrendingUp,
  Star,
  Clock,
  Globe,
  Shield,
  Zap,
  Heart,
  Trophy,
  Target,
  Rocket,
} from 'lucide-react'
import { cn } from '@/core'

interface StatItem {
  prefix?: string
  value: string
  suffix?: string
  label: string
  description?: string
  icon?: string
}

interface StatsNode {
  fields: {
    items: StatItem[]
    columns?: 'auto' | '2' | '3' | '4'
    style?: 'default' | 'cards' | 'bordered' | 'minimal' | 'gradient'
    size?: 'small' | 'medium' | 'large'
    alignment?: 'left' | 'center'
    prefixColor?: string
    valueColor?: string
    suffixColor?: string
    animateOnScroll?: boolean
  }
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  users: Users,
  'chart-up': TrendingUp,
  star: Star,
  clock: Clock,
  globe: Globe,
  shield: Shield,
  zap: Zap,
  heart: Heart,
  trophy: Trophy,
  target: Target,
  rocket: Rocket,
}

const sizeClasses = {
  small: {
    value: 'text-2xl md:text-3xl',
    label: 'text-xs',
    description: 'text-xs',
    icon: 'h-5 w-5',
    padding: 'p-3',
  },
  medium: {
    value: 'text-3xl md:text-4xl',
    label: 'text-sm',
    description: 'text-xs',
    icon: 'h-6 w-6',
    padding: 'p-4',
  },
  large: {
    value: 'text-4xl md:text-5xl',
    label: 'text-base',
    description: 'text-sm',
    icon: 'h-8 w-8',
    padding: 'p-6',
  },
}

function StatIcon({ icon, className }: { icon?: string; className?: string }) {
  if (!icon || icon === 'none') return null
  const IconComponent = iconMap[icon]
  if (!IconComponent) return null
  return <IconComponent className={className} />
}

export const StatsConverter = ({ node }: { node: StatsNode }) => {
  const {
    items,
    columns = 'auto',
    style = 'default',
    size = 'medium',
    alignment = 'center',
    prefixColor,
    valueColor,
    suffixColor,
  } = node.fields

  if (!items || items.length === 0) return null

  const sizeConfig = sizeClasses[size]
  const isCenter = alignment === 'center'

  // Normalize hex color - ensure it starts with #
  const normalizeColor = (color?: string): string | undefined => {
    if (!color) return undefined
    const trimmed = color.trim()
    if (!trimmed) return undefined
    // If it's already a valid hex with #, return as-is
    if (/^#[0-9A-Fa-f]{3,8}$/.test(trimmed)) return trimmed
    // If it's hex without #, add it
    if (/^[0-9A-Fa-f]{3,8}$/.test(trimmed)) return `#${trimmed}`
    // Return as-is for other formats (rgb, hsl, named colors)
    return trimmed
  }

  const normalizedPrefixColor = normalizeColor(prefixColor)
  const normalizedValueColor = normalizeColor(valueColor)
  const normalizedSuffixColor = normalizeColor(suffixColor)

  // Determine grid columns
  const getGridCols = () => {
    if (columns !== 'auto') {
      return {
        '2': 'grid-cols-2',
        '3': 'grid-cols-2 md:grid-cols-3',
        '4': 'grid-cols-2 md:grid-cols-4',
      }[columns]
    }
    // Auto: based on item count
    const count = items.length
    if (count === 1) return 'grid-cols-1'
    if (count === 2) return 'grid-cols-2'
    if (count === 3) return 'grid-cols-3'
    if (count === 4) return 'grid-cols-2 md:grid-cols-4'
    if (count <= 6) return 'grid-cols-2 md:grid-cols-3'
    return 'grid-cols-2 md:grid-cols-4'
  }

  const renderStat = (item: StatItem, index: number) => {
    const content = (
      <>
        {item.icon && item.icon !== 'none' && (
          <div className={cn('mb-2', isCenter && 'mx-auto', 'text-foreground')}>
            <StatIcon icon={item.icon} className={sizeConfig.icon} />
          </div>
        )}
        <div className={cn(sizeConfig.value, 'font-bold tracking-tight text-foreground')}>
          {item.prefix && <span style={{ color: normalizedPrefixColor }}>{item.prefix} </span>}
          <span style={{ color: normalizedValueColor }}>{item.value}</span>
          {item.suffix && <span style={{ color: normalizedSuffixColor }}> {item.suffix}</span>}
        </div>
        <div className={cn(sizeConfig.label, 'font-medium text-muted-foreground mt-1')}>
          {item.label}
        </div>
        {item.description && (
          <div className={cn(sizeConfig.description, 'text-muted-foreground/70 mt-1')}>
            {item.description}
          </div>
        )}
      </>
    )

    // Different styles
    switch (style) {
      case 'cards':
        return (
          <div
            key={index}
            className={cn(
              sizeConfig.padding,
              'rounded-xl bg-card border border-border shadow-sm',
              isCenter && 'text-center',
            )}
          >
            {content}
          </div>
        )

      case 'bordered':
        return (
          <div
            key={index}
            className={cn(
              sizeConfig.padding,
              'border-l-4 border-primary pl-4',
              isCenter && 'text-center border-l-0 border-b-4 pb-4 pl-0',
            )}
          >
            {content}
          </div>
        )

      case 'gradient':
        return (
          <div
            key={index}
            className={cn(
              sizeConfig.padding,
              'rounded-xl bg-gradient-to-br from-primary/10 via-primary/5 to-transparent',
              isCenter && 'text-center',
            )}
          >
            {content}
          </div>
        )

      case 'minimal':
        return (
          <div key={index} className={cn(sizeConfig.padding, isCenter && 'text-center')}>
            {content}
          </div>
        )

      case 'default':
      default:
        return (
          <div
            key={index}
            className={cn(sizeConfig.padding, 'rounded-lg bg-muted/30', isCenter && 'text-center')}
          >
            {content}
          </div>
        )
    }
  }

  return (
    <div className="not-prose my-8">
      <div className={cn('grid gap-4 md:gap-6', getGridCols())}>
        {items.map((item, index) => renderStat(item, index))}
      </div>
    </div>
  )
}
