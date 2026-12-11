'use client'

import React, { useMemo } from 'react'
import { Check } from 'lucide-react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { cn } from '@/core'

export interface PasswordRequirementsProps {
  password?: string
  className?: string
  showStrengthBar?: boolean
}

export interface PasswordRule {
  id: string
  labelKey: string
  fallback: string
  validator: (password: string) => boolean
}

export const PASSWORD_RULES: PasswordRule[] = [
  {
    id: 'length',
    labelKey: 'auth.reqMinLength',
    fallback: 'At least 8 characters',
    validator: (p: string) => p.length >= 8,
  },
  {
    id: 'uppercase',
    labelKey: 'auth.reqUppercase',
    fallback: 'At least one uppercase letter (A-Z)',
    validator: (p: string) => /[A-Z]/.test(p),
  },
  {
    id: 'lowercase',
    labelKey: 'auth.reqLowercase',
    fallback: 'At least one lowercase letter (a-z)',
    validator: (p: string) => /[a-z]/.test(p),
  },
  {
    id: 'number',
    labelKey: 'auth.reqNumber',
    fallback: 'At least one number (0-9)',
    validator: (p: string) => /\d/.test(p),
  },
  {
    id: 'special',
    labelKey: 'auth.reqSpecialChar',
    fallback: 'At least one special character (!@#$%^&*)',
    validator: (p: string) => /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(p),
  },
]

export function checkAllPasswordRules(password: string): boolean {
  return PASSWORD_RULES.every((rule) => rule.validator(password))
}

export const PasswordRequirements: React.FC<PasswordRequirementsProps> = ({
  password = '',
  className = '',
  showStrengthBar = true,
}) => {
  const { t } = useLocale()

  const evaluatedRules = useMemo(() => {
    return PASSWORD_RULES.map((rule) => ({
      ...rule,
      met: rule.validator(password),
    }))
  }, [password])

  const metCount = useMemo(() => {
    return evaluatedRules.filter((r) => r.met).length
  }, [evaluatedRules])

  const strengthInfo = useMemo(() => {
    if (!password) {
      return {
        label: '',
        barClass: 'bg-border',
        badgeClass: 'text-transparent bg-transparent',
      }
    }
    if (metCount <= 2) {
      return {
        label: t('auth.strengthWeak') || 'Weak',
        barClass: 'bg-destructive',
        badgeClass: 'text-destructive bg-destructive/10',
      }
    }
    if (metCount === 3) {
      return {
        label: t('auth.strengthFair') || 'Fair',
        barClass: 'bg-orange-500',
        badgeClass: 'text-orange-600 dark:text-orange-400 bg-orange-500/10',
      }
    }
    if (metCount === 4) {
      return {
        label: t('auth.strengthGood') || 'Good',
        barClass: 'bg-amber-500',
        badgeClass: 'text-amber-600 dark:text-amber-400 bg-amber-500/15',
      }
    }
    return {
      label: t('auth.strengthStrong') || 'Strong',
      barClass: 'bg-emerald-500',
      badgeClass: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10',
    }
  }, [password, metCount, t])

  return (
    <div
      className={cn(
        'mt-2 rounded-xl border border-border/70 bg-muted/40 p-3 text-xs transition-colors',
        className,
      )}
      aria-live="polite"
    >
      {/* Password Strength Meter */}
      {showStrengthBar && (
        <div className="mb-2.5">
          <div className="flex items-center justify-between gap-2 min-h-[1.25rem]">
            <span className="text-[11px] font-semibold text-muted-foreground">
              {t('auth.passwordStrength') || 'Password strength'}
            </span>
            <span
              className={cn(
                'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide transition-colors',
                strengthInfo.badgeClass,
              )}
            >
              {strengthInfo.label || '\u00A0'}
            </span>
          </div>
          <div className="mt-1.5 flex h-1.5 w-full gap-1">
            {[1, 2, 3, 4, 5].map((level) => {
              const isFilled = metCount >= level
              return (
                <div
                  key={level}
                  className={cn(
                    'h-full flex-1 rounded-full transition-colors duration-300',
                    isFilled ? strengthInfo.barClass : 'bg-border/80',
                  )}
                />
              )
            })}
          </div>
        </div>
      )}

      {/* Checklist Header */}
      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {t('auth.passwordRequirements') || 'Password requirements:'}
      </div>

      {/* Interactive Rules Checklist */}
      <ul className="grid grid-cols-1 gap-x-3 gap-y-1 sm:grid-cols-2" role="list">
        {evaluatedRules.map((rule) => {
          const isMet = rule.met
          const label = t(rule.labelKey as any) || rule.fallback
          return (
            <li
              key={rule.id}
              className={cn(
                'flex items-center gap-2 text-xs transition-colors',
                isMet ? 'text-foreground font-medium' : 'text-muted-foreground',
              )}
              role="listitem"
            >
              <span
                className={cn(
                  'flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition-colors',
                  isMet
                    ? 'bg-emerald-500 text-white'
                    : 'bg-border/80 text-transparent',
                )}
                aria-hidden="true"
              >
                <Check size={10} strokeWidth={3} />
              </span>
              <span className="leading-snug">{label}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
