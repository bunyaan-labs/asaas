'use client'
import React, { useState } from 'react'
import { useLiveRoomContext } from './LiveRoomProvider'
import { useLiveKitClient } from './LiveKitClientProvider'
import type { LiveKitApiClient } from '../../sdk/client'
import { useLiveKitLocale } from '../i18n'
import type { LiveKitLocale } from '../i18n'
import { lkTheme } from '../theme'

export interface LiveRoomLobbyProps {
  slug: string
  onJoin: (name: string) => void
  defaultName?: string
  className?: string
  locale?: LiveKitLocale
  client?: LiveKitApiClient
}

export function LiveRoomLobby({
  slug,
  onJoin,
  defaultName = '',
  className,
  locale,
  client: clientOverride,
}: LiveRoomLobbyProps) {
  const [name, setName] = useState(defaultName)
  const ctx = useLiveRoomContext()
  const client = useLiveKitClient(clientOverride)
  const { t, dir } = useLiveKitLocale(locale)

  const handleJoin = async () => {
    if (!name.trim()) return
    const data = await client.getToken({
      roomSlug: slug,
      participantName: name.trim(),
    })
    if (data.token && data.serverUrl) {
      await ctx.connect(data.token, data.serverUrl)
      onJoin(name.trim())
    }
  }

  return (
    <div
      dir={dir}
      className={className}
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        minHeight: 300, padding: 32, gap: 16, backgroundColor: lkTheme.surface, border: `1px solid ${lkTheme.border}`, borderRadius: 16, color: lkTheme.surfaceText, fontFamily: lkTheme.fontSans,
      }}
    >
      <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>{t.readyToJoin}</h2>
      <p style={{ margin: 0, color: lkTheme.textMuted, fontSize: 14 }}>{t.enterName}</p>
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') void handleJoin() }}
        placeholder={t.yourName}
        aria-label={t.yourName}
        maxLength={40}
        style={{
          width: '100%', maxWidth: 320, padding: '10px 14px',
          borderRadius: 10, border: `1px solid ${lkTheme.input}`,
          backgroundColor: lkTheme.bg, color: lkTheme.text, fontSize: 15, outline: 'none',
        }}
      />
      <button
        type="button"
        onClick={() => void handleJoin()}
        disabled={!name.trim()}
        style={{
          width: '100%', maxWidth: 320, padding: '12px',
          backgroundColor: lkTheme.primary, color: lkTheme.primaryText, border: 'none',
          borderRadius: 10, cursor: 'pointer', fontWeight: 700, fontSize: 15,
          opacity: name.trim() ? 1 : 0.5,
        }}
      >
        {t.joinRoom}
      </button>
    </div>
  )
}
