'use client'
import React, { useState } from 'react'
import { useLiveRoomContext } from './LiveRoomProvider'

export interface LiveRoomLobbyProps {
  slug: string
  onJoin: (name: string) => void
  defaultName?: string
  className?: string
}

export function LiveRoomLobby({ slug, onJoin, defaultName = '', className }: LiveRoomLobbyProps) {
  const [name, setName] = useState(defaultName)
  const ctx = useLiveRoomContext()

  const handleJoin = async () => {
    if (!name.trim()) return
    const res = await fetch('/api/livekit/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ roomSlug: slug, participantName: name.trim() }),
    })
    const data = await res.json()
    if (data.token && data.serverUrl) {
      await ctx.connect(data.token, data.serverUrl)
      onJoin(name.trim())
    }
  }

  return (
    <div
      className={className}
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        minHeight: 300, padding: 32, gap: 16, backgroundColor: '#0f172a', borderRadius: 16, color: '#fff',
      }}
    >
      <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Ready to join?</h2>
      <p style={{ margin: 0, color: '#94a3b8', fontSize: 14 }}>Enter your display name before joining</p>
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') void handleJoin() }}
        placeholder="Your name"
        maxLength={40}
        style={{
          width: '100%', maxWidth: 320, padding: '10px 14px',
          borderRadius: 10, border: '1px solid rgba(255,255,255,0.15)',
          backgroundColor: 'rgba(255,255,255,0.06)', color: '#fff', fontSize: 15, outline: 'none',
        }}
      />
      <button
        type="button"
        onClick={() => void handleJoin()}
        disabled={!name.trim()}
        style={{
          width: '100%', maxWidth: 320, padding: '12px',
          backgroundColor: '#4f46e5', color: '#fff', border: 'none',
          borderRadius: 10, cursor: 'pointer', fontWeight: 700, fontSize: 15,
          opacity: name.trim() ? 1 : 0.5,
        }}
      >
        Join Room
      </button>
    </div>
  )
}
