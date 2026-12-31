import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { Track } from 'livekit-client'
import { lkTheme } from '../components/theme'
import { LIVEKIT_RESPONSIVE_CSS } from '../components/responsiveStyles'
import { ParticipantTile } from '../components/primitives/ParticipantTile'
import { ParticipantListSheet } from '../components/primitives/ParticipantListSheet'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '..')
const demoDir = path.resolve(__dirname, '../../../../dev/livekit-demo/src/app/(frontend)')

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(srcDir, relPath), 'utf8')
}

function readDemo(relPath: string): string {
  return fs.readFileSync(path.join(demoDir, relPath), 'utf8')
}

function makeParticipant(options: {
  identity: string
  name: string
  isLocal?: boolean
  metadata?: string
}) {
  return {
    identity: options.identity,
    name: options.name,
    isLocal: options.isLocal ?? false,
    metadata: options.metadata,
    getTrackPublication: vi.fn((source: Track.Source) => {
      if (source === Track.Source.Microphone) {
        return { trackSid: `TR_${options.identity}`, isMuted: true }
      }
      return undefined
    }),
    on: vi.fn(),
    off: vi.fn(),
  } as any
}

describe('LiveKit Asaas theme integration & high-contrast colors', () => {
  it('maps lkTheme to full Asaas semantic CSS variable pairs with contrast-safe fallbacks', () => {
    expect(lkTheme.bg).toContain('--background')
    expect(lkTheme.surface).toContain('--card')
    expect(lkTheme.surfaceText).toContain('--card-foreground')
    expect(lkTheme.surfaceElevated).toContain('--popover')
    expect(lkTheme.surfaceElevatedText).toContain('--popover-foreground')
    expect(lkTheme.surfaceSubtle).toContain('--muted')
    expect(lkTheme.text).toContain('--foreground')
    expect(lkTheme.textMuted).toContain('--muted-foreground')
    expect(lkTheme.primary).toContain('--primary')
    expect(lkTheme.primaryText).toContain('--primary-foreground')
    expect(lkTheme.secondary).toContain('--secondary')
    expect(lkTheme.secondaryText).toContain('--secondary-foreground')
    expect(lkTheme.accent).toContain('--accent')
    expect(lkTheme.accentText).toContain('--accent-foreground')
    expect(lkTheme.border).toContain('--border')
    expect(lkTheme.input).toContain('--input')
    expect(lkTheme.radius).toContain('--radius')
    expect(lkTheme.fontSans).toContain('--font-sans')
    expect(lkTheme.danger).toContain('--destructive')
    expect(lkTheme.dangerText).toContain('--destructive-foreground')
    expect(lkTheme.overlayText).toBe('var(--lk-overlay-fg, #ffffff)')
    // Never bind success to pastel light-mode Asaas --success
    expect(lkTheme.success).not.toContain('var(--success')
  })

  it('uses white-on-dark overlayText for participant names and Asaas primary tokens for Host badge', () => {
    const host = makeParticipant({
      identity: 'user_h1',
      name: 'Mahmoud',
      isLocal: true,
      metadata: '{"role":"host"}',
    })

    const tileHtml = renderToStaticMarkup(
      React.createElement(ParticipantTile, {
        participant: host,
        onToggleExpand: vi.fn(),
        locale: 'en',
      }),
    )
    expect(tileHtml).toContain('color:var(--lk-overlay-fg, #ffffff)')
    expect(tileHtml).toContain('color:var(--lk-overlay-muted, rgba(255, 255, 255, 0.8))')
    expect(tileHtml).toContain('background-color:var(--lk-primary, var(--primary, #4f46e5))')
    expect(tileHtml).toContain('color:var(--lk-primary-fg, var(--primary-foreground, #ffffff))')
    expect(tileHtml).not.toContain('background-color:#f59e0b')

    const sheetHtml = renderToStaticMarkup(
      React.createElement(ParticipantListSheet, {
        participants: [host],
        isHost: true,
        hostId: 'h1',
        locale: 'en',
      }),
    )
    expect(sheetHtml).toContain('background-color:var(--lk-primary, var(--primary, #4f46e5))')
    expect(sheetHtml).toContain('color:var(--lk-primary-fg, var(--primary-foreground, #ffffff))')

    expect(LIVEKIT_RESPONSIVE_CSS).toContain('var(--lk-overlay, rgba(15, 23, 42, 0.78))')
    expect(LIVEKIT_RESPONSIVE_CSS).toContain('var(--lk-surface-elevated, var(--popover')
  })

  it('pairs danger/secondary buttons with contrast-safe foreground tokens across controls', () => {
    const filesToCheck = [
      'components/primitives/MicToggle.tsx',
      'components/primitives/CameraToggle.tsx',
      'components/primitives/ScreenShareToggle.tsx',
      'components/primitives/LeaveButton.tsx',
      'components/primitives/ParticipantListSheet.tsx',
      'components/composite/LiveConference.tsx',
      'components/composite/LiveAudioRoom.tsx',
      'components/composite/LiveStreamStudio.tsx',
    ]

    for (const rel of filesToCheck) {
      const src = readSrc(rel)
      if (src.includes('lkTheme.danger')) {
        expect(src, `${rel} should use lkTheme.dangerText`).toContain('lkTheme.dangerText')
      }
      if (src.includes('lkTheme.secondary')) {
        expect(src, `${rel} should use lkTheme.secondaryText`).toContain('lkTheme.secondaryText')
      }
    }
  })

  it('applies Asaas semantic theme classes across all @asaas/livekit-demo views', () => {
    const roomClient = readDemo('rooms/[slug]/RoomClientView.tsx')
    expect(roomClient).not.toContain('bg-slate-950')
    expect(roomClient).toContain('bg-background text-foreground')
    expect(roomClient).toContain('bg-primary')
    expect(roomClient).toContain('text-primary-foreground')

    const createForm = readDemo('CreateRoomForm.tsx')
    expect(createForm).toContain('bg-card')
    expect(createForm).toContain('bg-primary')
    expect(createForm).toContain('border-input')

    const homePage = readDemo('page.tsx')
    expect(homePage).toContain('bg-primary')
    expect(homePage).toContain('text-primary-foreground')
    expect(homePage).toContain('bg-card')
    expect(homePage).not.toContain('bg-slate-950')

    const callsView = readDemo('calls/CallsClientView.tsx')
    expect(callsView).toContain('bg-card')
    expect(callsView).toContain('text-muted-foreground')

    const copyBtn = readDemo('CopyInviteButton.tsx')
    expect(copyBtn).toContain('border-border')
    expect(copyBtn).toContain('bg-card')
  })
})
