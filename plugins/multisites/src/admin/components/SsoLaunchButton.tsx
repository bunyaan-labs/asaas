'use client'

import React, { useState } from 'react'
import { getMultisitesTranslations } from '../../i18n'

export interface SsoLaunchButtonProps {
  siteIdOrDocId: string | number
  targetPath?: string
  disabled?: boolean
  locale?: string
  apiBase?: string
  label?: string
}

export const SsoLaunchButton: React.FC<SsoLaunchButtonProps> = ({
  siteIdOrDocId,
  targetPath = '/admin',
  disabled = false,
  locale,
  apiBase = '/api',
  label,
}) => {
  const [busy, setBusy] = useState(false)
  const [errMsg, setErrMsg] = useState<string | null>(null)
  const t = getMultisitesTranslations(locale).dashboard

  const handleLaunch = async () => {
    if (busy || disabled) return
    setBusy(true)
    setErrMsg(null)

    try {
      const normalized = apiBase.replace(/\/+$/, '')
      const res = await fetch(
        `${normalized}/multisites/hub/sites/${encodeURIComponent(String(siteIdOrDocId))}/sso`,
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetPath }),
        },
      )

      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.callbackUrl || !data?.ticket) {
        throw new Error(data?.error || `SSO launch failed (HTTP ${res.status})`)
      }

      // Ephemeral hidden POST form keeps the 30s SSO ticket strictly out of URLs & logs
      const form = document.createElement('form')
      form.method = 'POST'
      form.action = data.callbackUrl
      form.target = '_blank'
      form.rel = 'noopener'
      form.style.display = 'none'

      const ticketInput = document.createElement('input')
      ticketInput.type = 'hidden'
      ticketInput.name = 'ticket'
      ticketInput.value = data.ticket
      form.appendChild(ticketInput)

      document.body.appendChild(form)
      form.submit()
      document.body.removeChild(form)
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'SSO launch failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
      <button
        type="button"
        disabled={disabled || busy}
        onClick={() => void handleLaunch()}
        className="btn btn--style-primary btn--size-small"
        style={{ cursor: disabled || busy ? 'not-allowed' : 'pointer' }}
      >
        {busy ? '…' : `${label || t.openAdmin} ↗`}
      </button>
      {errMsg ? (
        <span style={{ color: 'var(--theme-error-500)', fontSize: '0.75rem' }}>{errMsg}</span>
      ) : null}
    </span>
  )
}
