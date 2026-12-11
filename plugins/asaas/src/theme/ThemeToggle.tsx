'use client'

import React, { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { useTheme } from './providers/Theme.provider'
import { cn } from '@/core'

export interface ThemeToggleProps {
  /**
   * Additional custom CSS classes
   */
  className?: string
  /**
   * Visual variant
   * @default 'ghost'
   */
  variant?: 'ghost' | 'outline' | 'default'
  /**
   * Size of the button
   * @default 'default'
   */
  size?: 'sm' | 'default' | 'lg'
  /**
   * Display a text label alongside the icon
   * @default false
   */
  showLabel?: boolean
  /**
   * Custom label for Light mode
   * @default 'Light'
   */
  lightLabel?: string
  /**
   * Custom label for Dark mode
   * @default 'Dark'
   */
  darkLabel?: string
  /**
   * Accessible label for screen readers
   * @default 'Toggle color theme'
   */
  ariaLabel?: string
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  className,
  variant = 'ghost',
  size = 'default',
  showLabel = false,
  lightLabel = 'Light',
  darkLabel = 'Dark',
  ariaLabel = 'Toggle color theme',
}) => {
  const { isDark, toggleTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  // Prevent SSR hydration mismatch
  useEffect(() => {
    setMounted(true)
  }, [])

  const sizeClasses = {
    sm: 'h-8 px-2 text-xs gap-1.5',
    default: 'h-9 px-2.5 text-sm gap-2',
    lg: 'h-10 px-3 text-base gap-2.5',
  }

  const iconSizes = {
    sm: 'w-3.5 h-3.5',
    default: 'w-4 h-4',
    lg: 'w-5 h-5',
  }

  const variantClasses = {
    ghost: 'bg-transparent hover:bg-muted text-foreground',
    outline: 'border border-border bg-background hover:bg-muted text-foreground',
    default: 'bg-primary text-primary-foreground hover:bg-primary/90',
  }

  if (!mounted) {
    return (
      <div
        className={cn(
          'inline-flex items-center justify-center rounded-md pointer-events-none opacity-0',
          sizeClasses[size],
          className,
        )}
        aria-hidden="true"
      >
        <span className={iconSizes[size]} />
        {showLabel && <span>{lightLabel}</span>}
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={cn(
        'inline-flex items-center justify-center rounded-md font-medium transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring select-none',
        sizeClasses[size],
        variantClasses[variant],
        className,
      )}
      aria-label={ariaLabel}
      title={isDark ? lightLabel : darkLabel}
    >
      {isDark ? (
        <Sun className={cn(iconSizes[size], 'transition-transform duration-300 rotate-0')} />
      ) : (
        <Moon className={cn(iconSizes[size], 'transition-transform duration-300 rotate-0')} />
      )}
      {showLabel && <span>{isDark ? darkLabel : lightLabel}</span>}
    </button>
  )
}
