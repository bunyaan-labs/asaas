'use client'

import React, { useCallback, useEffect, useState } from 'react'

export interface CategoryPreferenceRow {
  category: 'orders' | 'bookings' | 'security' | 'marketing' | 'social' | 'gamification' | 'system'
  inApp: boolean
  email: boolean
  push: boolean
  sms: boolean
  whatsapp: boolean
  telegram: boolean
}

export interface QuietHoursState {
  enabled: boolean
  startHour: number
  endHour: number
  timezoneOffsetMinutes: number
}

export interface NotificationPreferencesFormProps {
  /** User ID whose preferences are managed. */
  userId?: string
  /** Optional API base path. @default '/api' */
  apiBase?: string
  /** Callback invoked after preferences are saved. */
  onSaved?: () => void
  className?: string
}

const DEFAULT_CATEGORIES: CategoryPreferenceRow[] = [
  { category: 'orders', inApp: true, email: true, push: true, sms: true, whatsapp: false, telegram: false },
  { category: 'bookings', inApp: true, email: true, push: true, sms: true, whatsapp: false, telegram: false },
  { category: 'security', inApp: true, email: true, push: true, sms: true, whatsapp: false, telegram: false },
  { category: 'marketing', inApp: true, email: false, push: false, sms: false, whatsapp: false, telegram: false },
  { category: 'social', inApp: true, email: true, push: true, sms: false, whatsapp: false, telegram: false },
  { category: 'system', inApp: true, email: true, push: false, sms: false, whatsapp: false, telegram: false },
]

const CHANNELS: Array<{ key: keyof Omit<CategoryPreferenceRow, 'category'>; label: string }> = [
  { key: 'inApp', label: 'In-App' },
  { key: 'email', label: 'Email' },
  { key: 'push', label: 'Push' },
  { key: 'sms', label: 'SMS' },
  { key: 'whatsapp', label: 'WhatsApp' },
  { key: 'telegram', label: 'Telegram' },
]

/**
 * Interactive category × channel preference matrix and quiet hours form backed
 * by Payload's `/api/notification-preferences` REST collection API.
 */
export function NotificationPreferencesForm({
  userId,
  apiBase = '/api',
  onSaved,
  className = '',
}: NotificationPreferencesFormProps) {
  const base = apiBase.replace(/\/+$/, '')
  const [docId, setDocId] = useState<string | null>(null)
  const [categories, setCategories] = useState<CategoryPreferenceRow[]>(DEFAULT_CATEGORIES)
  const [quietHours, setQuietHours] = useState<QuietHoursState>({
    enabled: false,
    startHour: 22,
    endHour: 7,
    timezoneOffsetMinutes: 0,
  })
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const url = userId
      ? `${base}/notification-preferences?where[user][equals]=${encodeURIComponent(userId)}&limit=1`
      : `${base}/notification-preferences?limit=1`

    fetch(url, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: any) => {
        if (!active || !json?.docs?.[0]) return
        const doc = json.docs[0]
        setDocId(String(doc.id))
        if (Array.isArray(doc.categories) && doc.categories.length > 0) {
          setCategories(
            DEFAULT_CATEGORIES.map((def) => {
              const existing = doc.categories.find((c: any) => c.category === def.category)
              return existing ? { ...def, ...existing } : def
            }),
          )
        }
        if (doc.quietHours) {
          setQuietHours({
            enabled: Boolean(doc.quietHours.enabled),
            startHour: doc.quietHours.startHour ?? 22,
            endHour: doc.quietHours.endHour ?? 7,
            timezoneOffsetMinutes: doc.quietHours.timezoneOffsetMinutes ?? 0,
          })
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [base, userId])

  const handleToggle = useCallback(
    (category: CategoryPreferenceRow['category'], channel: keyof Omit<CategoryPreferenceRow, 'category'>) => {
      setCategories((prev) =>
        prev.map((row) =>
          row.category === category ? { ...row, [channel]: !row[channel] } : row,
        ),
      )
    },
    [],
  )

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    setStatusMessage(null)

    try {
      const endpoint = docId
        ? `${base}/notification-preferences/${docId}`
        : `${base}/notification-preferences`
      const method = docId ? 'PATCH' : 'POST'
      const bodyPayload: Record<string, unknown> = {
        categories,
        quietHours,
      }
      if (!docId && userId) {
        bodyPayload.user = userId
      }

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(bodyPayload),
      })

      if (!res.ok) throw new Error(`Save failed (${res.status})`)
      const saved = (await res.json().catch(() => ({}))) as any
      if (saved?.doc?.id || saved?.id) {
        setDocId(String(saved?.doc?.id || saved?.id))
      }
      setStatusMessage('Preferences saved successfully.')
      onSaved?.()
    } catch (err: unknown) {
      setStatusMessage(err instanceof Error ? err.message : 'Could not save preferences')
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return <p style={{ fontSize: '0.875rem', opacity: 0.7 }}>Loading notification preferences…</p>
  }

  return (
    <form onSubmit={handleSave} className={className} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'start' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid rgba(128,128,128,0.25)' }}>
              <th style={{ padding: '0.625rem 0.5rem', textAlign: 'start' }}>Category</th>
              {CHANNELS.map((ch) => (
                <th key={ch.key} style={{ padding: '0.625rem 0.5rem', textAlign: 'center' }}>
                  {ch.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {categories.map((row) => (
              <tr key={row.category} style={{ borderBottom: '1px solid rgba(128,128,128,0.15)' }}>
                <td style={{ padding: '0.625rem 0.5rem', fontWeight: 500, textTransform: 'capitalize' }}>
                  {row.category}
                </td>
                {CHANNELS.map((ch) => (
                  <td key={ch.key} style={{ padding: '0.625rem 0.5rem', textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      aria-label={`${row.category} ${ch.label}`}
                      checked={Boolean(row[ch.key])}
                      onChange={() => handleToggle(row.category, ch.key)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <fieldset style={{ border: '1px solid rgba(128,128,128,0.25)', borderRadius: '0.5rem', padding: '1rem' }}>
        <legend style={{ padding: '0 0.5rem', fontWeight: 600 }}>Quiet Hours (Do Not Disturb)</legend>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
          <input
            type="checkbox"
            checked={quietHours.enabled}
            onChange={(e) => setQuietHours((prev) => ({ ...prev, enabled: e.target.checked }))}
          />
          <span>Suppress Push, SMS, WhatsApp, and Telegram during quiet hours</span>
        </label>

        {quietHours.enabled && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
              <span>Start Hour:</span>
              <input
                type="number"
                min={0}
                max={23}
                value={quietHours.startHour}
                onChange={(e) =>
                  setQuietHours((prev) => ({ ...prev, startHour: Number(e.target.value) || 0 }))
                }
                style={{ width: '4rem', padding: '0.25rem' }}
              />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
              <span>End Hour:</span>
              <input
                type="number"
                min={0}
                max={23}
                value={quietHours.endHour}
                onChange={(e) =>
                  setQuietHours((prev) => ({ ...prev, endHour: Number(e.target.value) || 0 }))
                }
                style={{ width: '4rem', padding: '0.25rem' }}
              />
            </label>
          </div>
        )}
      </fieldset>

      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <button
          type="submit"
          disabled={isSaving}
          style={{
            padding: '0.5rem 1.25rem',
            borderRadius: '0.5rem',
            border: 'none',
            background: 'var(--color-primary, #2563eb)',
            color: '#ffffff',
            fontWeight: 600,
            cursor: isSaving ? 'wait' : 'pointer',
          }}
        >
          {isSaving ? 'Saving…' : 'Save Preferences'}
        </button>
        {statusMessage && (
          <span role="status" style={{ fontSize: '0.875rem' }}>
            {statusMessage}
          </span>
        )}
      </div>
    </form>
  )
}
