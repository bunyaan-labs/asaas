'use client'

import React, { useCallback, useId } from 'react'
import { useField, useTranslation } from '@payloadcms/ui'
import type { SelectFieldClientComponent } from 'payload'
import { palettes } from '@/theme/admin/preset-picker-field/palettes'
import { i18n } from '@/essentials/i18n'

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = {
  wrapper: {
    fontFamily: 'inherit',
    width: '100%',
    maxWidth: '100%',
  } as React.CSSProperties,
  label: {
    display: 'block',
    marginBottom: '0.75rem',
    fontSize: '0.8125rem',
    fontWeight: 600,
    color: 'var(--theme-text)',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.04em',
  } as React.CSSProperties,
  card: (selected: boolean): React.CSSProperties => ({
    cursor: 'pointer',
    borderRadius: '10px',
    border: selected
      ? '2px solid var(--theme-success-500, #3b82f6)'
      : '2px solid var(--theme-elevation-200, transparent)',
    background: selected ? 'var(--theme-elevation-100)' : 'var(--theme-elevation-50)',
    transition: 'border-color 0.15s ease, transform 0.1s ease, box-shadow 0.15s ease',
    boxShadow: selected ? '0 0 0 3px rgba(59,130,246,0.25)' : '0 1px 3px rgba(0,0,0,0.08)',
    outline: 'none',
    transform: selected ? 'translateY(-1px)' : 'none',
    minWidth: 0,
    boxSizing: 'border-box',
  }),
  swatchContainer: {
    borderRadius: '6px',
    overflow: 'hidden',
    marginBottom: '0.5rem',
    border: '1px solid rgba(0,0,0,0.08)',
    width: '100%',
  } as React.CSSProperties,
  swatch: (color: string, flex: number): React.CSSProperties => ({
    backgroundColor: color,
    flex,
    minWidth: 0,
    transition: 'flex 0.2s ease',
  }),
  cardLabel: (selected: boolean): React.CSSProperties => ({
    fontWeight: selected ? 700 : 500,
    color: selected ? 'var(--theme-success-500, #3b82f6)' : 'var(--theme-text)',
  }),
  checkmark: {
    display: 'inline-block',
    marginLeft: '4px',
    color: 'var(--theme-success-500, #3b82f6)',
  } as React.CSSProperties,
}

// ── Component ─────────────────────────────────────────────────────────────────
export const PresetPickerField: SelectFieldClientComponent = ({ field, path }) => {
  const pathString = path ?? (field as { name?: string })?.name ?? 'preset'
  const { value, setValue } = useField<string>({ path: pathString })
  const labelId = useId()

  const { i18n: payloadI18n } = useTranslation()
  const locale = (payloadI18n?.language || 'en') as keyof typeof i18n
  const t = (i18n[locale]?.adminDashboard || i18n.en.adminDashboard) as Record<string, string>
  const isArabic = payloadI18n?.language === 'ar' || payloadI18n?.language === 'ar-SA'

  const handleSelect = useCallback(
    (key: string) => {
      setValue(key === value ? '' : key)
    },
    [value, setValue],
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent, key: string) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        handleSelect(key)
      }
    },
    [handleSelect],
  )

  return (
    <div style={styles.wrapper} id="preset-picker-field">
      <style>{`
        .preset-picker-grid {
          display: grid;
          grid-template-columns: repeat(6, 1fr);
          gap: 1rem;
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
        }
        .preset-picker-card {
          padding: 0.625rem;
        }
        .preset-picker-swatch-light {
          display: flex;
          height: 36px;
          width: 100%;
        }
        .preset-picker-swatch-dark {
          display: flex;
          height: 18px;
          width: 100%;
          border-top: 1px solid rgba(255, 255, 255, 0.1);
        }
        .preset-picker-card-label {
          font-size: 0.75rem;
          margin-top: 0.25rem;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          text-align: center;
        }
        @media (max-width: 1024px) {
          .preset-picker-grid {
            grid-template-columns: repeat(4, 1fr) !important;
            gap: 0.75rem;
          }
          .preset-picker-card {
            padding: 0.5rem;
          }
          .preset-picker-swatch-light {
            height: 30px;
          }
          .preset-picker-swatch-dark {
            height: 15px;
          }
          .preset-picker-card-label {
            font-size: 0.71875rem;
          }
        }
        @media (max-width: 640px) {
          .preset-picker-grid {
            grid-template-columns: repeat(4, 1fr) !important;
            gap: 0.375rem;
          }
          .preset-picker-card {
            padding: 0.375rem;
            border-radius: 8px !important;
          }
          .preset-picker-swatch-light {
            height: 24px;
          }
          .preset-picker-swatch-dark {
            height: 12px;
          }
          .preset-picker-card-label {
            font-size: 0.625rem !important;
          }
        }
      `}</style>

      <span id={labelId} style={styles.label}>
        {t.presetPalette}
      </span>

      <div className="preset-picker-grid" role="radiogroup" aria-labelledby={labelId}>
        {Object.entries(palettes).map(([key, { label, colors, darkColors }]) => {
          const selected = value === key
          // The shared palettes store colors as bare hex (without #), so prefix them.
          const cssColors = colors.map((c) => (c.startsWith('#') ? c : `#${c}`))
          const cssDarkColors = darkColors?.map((c) => (c.startsWith('#') ? c : `#${c}`))
          return (
            <div
              key={key}
              role="radio"
              aria-checked={selected}
              tabIndex={0}
              title={label}
              className="preset-picker-card"
              style={styles.card(selected)}
              onClick={() => handleSelect(key)}
              onKeyDown={(e) => handleKeyDown(e, key)}
              onMouseEnter={(e) => {
                const el = e.currentTarget as HTMLElement
                el.style.boxShadow = selected
                  ? '0 0 0 3px rgba(59,130,246,0.25)'
                  : '0 4px 12px rgba(0,0,0,0.15)'
                el.style.transform = 'translateY(-2px)'
              }}
              onMouseLeave={(e) => {
                const el = e.currentTarget as HTMLElement
                el.style.boxShadow = selected
                  ? '0 0 0 3px rgba(59,130,246,0.25)'
                  : '0 1px 3px rgba(0,0,0,0.08)'
                el.style.transform = selected ? 'translateY(-1px)' : 'none'
              }}
            >
              {/* Color swatches: Light mode on top, Dark mode underneath */}
              <div style={styles.swatchContainer} aria-hidden="true">
                <div className="preset-picker-swatch-light" title="Light mode colors">
                  {cssColors.map((color, i) => (
                    <div key={i} style={styles.swatch(color, i === 0 ? 2 : 1)} />
                  ))}
                </div>
                {cssDarkColors ? (
                  <div className="preset-picker-swatch-dark" title="Dark mode colors">
                    {cssDarkColors.map((color, i) => (
                      <div key={i} style={styles.swatch(color, i === 0 ? 2 : 1)} />
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Palette name */}
              <div className="preset-picker-card-label" style={styles.cardLabel(selected)}>
                {label}
                {selected && (
                  <span style={styles.checkmark} aria-label="selected">
                    ✓
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default PresetPickerField
