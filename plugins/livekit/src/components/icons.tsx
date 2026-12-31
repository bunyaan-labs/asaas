'use client'
import React from 'react'

export type LiveKitIconSlot = React.ReactNode | (() => React.ReactNode)

export interface LiveKitIconSet {
  micOn: LiveKitIconSlot
  micOff: LiveKitIconSlot
  cameraOn: LiveKitIconSlot
  cameraOff: LiveKitIconSlot
  screenShare: LiveKitIconSlot
  screenShareStop: LiveKitIconSlot
  leave: LiveKitIconSlot
  chat: LiveKitIconSlot
  people: LiveKitIconSlot
  settings: LiveKitIconSlot
  reactions: LiveKitIconSlot
  handRaise: LiveKitIconSlot
  close: LiveKitIconSlot
  expand: LiveKitIconSlot
  collapse: LiveKitIconSlot
  hostBadge: LiveKitIconSlot
  muteParticipant: LiveKitIconSlot
  audioOn: LiveKitIconSlot
  audioMuted: LiveKitIconSlot
  record: LiveKitIconSlot
  stopRecord: LiveKitIconSlot
}

export type LiveKitIconOverrides = Partial<LiveKitIconSet>

export function renderLiveKitIcon(slot: LiveKitIconSlot): React.ReactNode {
  return typeof slot === 'function' ? slot() : slot
}

export const defaultLiveKitIcons: LiveKitIconSet = {
  micOn: (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
    </svg>
  ),
  micOff: (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="1" y1="1" x2="23" y2="23" />
      <path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6" />
      <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
    </svg>
  ),
  cameraOn: (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polygon points="23 7 16 12 23 17 23 7" />
      <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
    </svg>
  ),
  cameraOff: (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="1" y1="1" x2="23" y2="23" />
      <path d="M21 21H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3m3-3h6l2 3h4a2 2 0 0 1 2 2v9.34m-7.72-2.06a4 4 0 1 1-5.56-5.56" />
    </svg>
  ),
  screenShare: (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
      <line x1="8" y1="21" x2="16" y2="21" />
      <line x1="12" y1="17" x2="12" y2="21" />
    </svg>
  ),
  screenShareStop: (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
      <line x1="8" y1="21" x2="16" y2="21" />
      <line x1="12" y1="17" x2="12" y2="21" />
      <line x1="9" y1="7" x2="15" y2="13" />
      <line x1="15" y1="7" x2="9" y2="13" />
    </svg>
  ),
  leave: (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  ),
  chat: <span aria-hidden="true">💬</span>,
  people: <span aria-hidden="true">👥</span>,
  settings: <span aria-hidden="true">⚙️</span>,
  reactions: <span aria-hidden="true">👍</span>,
  handRaise: <span aria-hidden="true">✋</span>,
  close: <span aria-hidden="true">✕</span>,
  expand: (
    <svg
      aria-hidden="true"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="15 3 21 3 21 9" />
      <polyline points="9 21 3 21 3 15" />
      <line x1="21" y1="3" x2="14" y2="10" />
      <line x1="3" y1="21" x2="10" y2="14" />
    </svg>
  ),
  collapse: (
    <svg
      aria-hidden="true"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="4 14 10 14 10 20" />
      <polyline points="20 10 14 10 14 4" />
      <line x1="14" y1="10" x2="21" y2="3" />
      <line x1="3" y1="21" x2="10" y2="14" />
    </svg>
  ),
  hostBadge: <span aria-hidden="true">★</span>,
  muteParticipant: <span aria-hidden="true">🔇</span>,
  audioOn: <span aria-hidden="true">🎤</span>,
  audioMuted: <span aria-hidden="true">🔇</span>,
  record: <span aria-hidden="true">⏺</span>,
  stopRecord: <span aria-hidden="true">⏹</span>,
}
