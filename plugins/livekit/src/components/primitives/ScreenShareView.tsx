'use client'
import React, { useState, useEffect } from 'react'
import type { LocalVideoTrack, Participant, RemoteVideoTrack } from 'livekit-client'
import { ParticipantEvent, Track } from 'livekit-client'
import { VideoTrackView } from './VideoTrackView'
import { lkTheme } from '../theme'
import { useLiveKitLocale, type LiveKitLocale } from '../i18n'

export interface ScreenShareViewProps {
  participant: Participant
  fitMode?: 'cover' | 'contain'
  className?: string
  style?: React.CSSProperties
  locale?: LiveKitLocale
  onStopSharing?: () => void
}

interface ScreenTrackSnapshot {
  hasPublication: boolean
  videoTrack: LocalVideoTrack | RemoteVideoTrack | null
  trackKey: string
}

function readScreenTrack(participant: Participant): ScreenTrackSnapshot {
  const screenPub = participant.getTrackPublication(Track.Source.ScreenShare)
  const hasPublication = Boolean(screenPub && !screenPub.isMuted)
  const rawTrack = hasPublication
    ? ((screenPub?.videoTrack ??
        (screenPub?.track?.kind === Track.Kind.Video ? screenPub.track : undefined)) as
        | LocalVideoTrack
        | RemoteVideoTrack
        | undefined)
    : undefined
  return {
    hasPublication,
    videoTrack: rawTrack ?? null,
    trackKey: rawTrack ? screenPub?.trackSid || rawTrack.sid || 'screenshare' : '',
  }
}

export function ScreenShareView({
  participant,
  fitMode = 'contain',
  className,
  style,
  locale,
  onStopSharing,
}: ScreenShareViewProps) {
  const { t, dir } = useLiveKitLocale(locale)
  const [snapshot, setSnapshot] = useState<ScreenTrackSnapshot>(() => readScreenTrack(participant))
  const [hidePreview, setHidePreview] = useState(false)

  useEffect(() => {
    const ensureSubscribed = () => {
      if (participant.isLocal) return
      const screenPub = participant.getTrackPublication(Track.Source.ScreenShare) as
        | { isSubscribed?: boolean; setSubscribed?: (subscribed: boolean) => void }
        | undefined
      if (
        screenPub &&
        screenPub.isSubscribed === false &&
        typeof screenPub.setSubscribed === 'function'
      ) {
        try {
          screenPub.setSubscribed(true)
        } catch {
          // Ignore transient SFU subscription errors
        }
      }
    }

    const update = () => {
      ensureSubscribed()
      const next = readScreenTrack(participant)
      setSnapshot((prev) =>
        prev.hasPublication === next.hasPublication &&
        prev.videoTrack === next.videoTrack &&
        prev.trackKey === next.trackKey
          ? prev
          : next,
      )
    }

    update()
    const events = [
      ParticipantEvent.TrackPublished,
      ParticipantEvent.TrackUnpublished,
      ParticipantEvent.TrackSubscribed,
      ParticipantEvent.TrackUnsubscribed,
      ParticipantEvent.TrackMuted,
      ParticipantEvent.TrackUnmuted,
      ParticipantEvent.TrackStreamStateChanged,
      ParticipantEvent.LocalTrackPublished,
      ParticipantEvent.LocalTrackUnpublished,
      ParticipantEvent.LocalTrackSubscribed,
    ] as const

    for (const ev of events) {
      participant.on(ev as any, update)
    }
    return () => {
      for (const ev of events) {
        participant.off(ev as any, update)
      }
    }
  }, [participant])

  if (!snapshot.hasPublication && !snapshot.videoTrack) return null

  const isLocalSharer = Boolean(participant.isLocal)
  const displayName = participant.name ?? participant.identity

  return (
    <div
      dir={dir}
      data-testid="lk-screenshare-view"
      className={className}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: lkTheme.surface,
        color: lkTheme.surfaceText,
        border: `1px solid ${lkTheme.border}`,
        borderRadius: lkTheme.radius,
        fontFamily: lkTheme.fontSans,
        overflow: 'hidden',
        ...style,
      }}
    >
      {!snapshot.videoTrack ? (
        <div
          data-testid="lk-screenshare-loading"
          role="status"
          aria-live="polite"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            padding: 20,
            textAlign: 'center',
            color: lkTheme.textMuted,
            fontSize: 14,
          }}
        >
          <span>{t.connectingScreenShare}</span>
        </div>
      ) : isLocalSharer && hidePreview ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
            padding: 24,
            textAlign: 'center',
            color: lkTheme.textMuted,
            fontSize: 14,
          }}
        >
          <span>{t.screenSharePreviewHidden}</span>
          <button
            type="button"
            onClick={() => setHidePreview(false)}
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              border: 'none',
              backgroundColor: lkTheme.secondary,
              color: lkTheme.secondaryText,
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {t.showPreview}
          </button>
        </div>
      ) : (
        <VideoTrackView
          key={snapshot.trackKey}
          track={snapshot.videoTrack}
          fitMode={fitMode}
          style={{ width: '100%', height: '100%' }}
        />
      )}

      <div
        style={{
          position: 'absolute',
          top: 8,
          insetInlineStart: 8,
          insetInlineEnd: 8,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          pointerEvents: 'none',
          zIndex: 2,
        }}
      >
        <div
          style={{
            padding: '4px 10px',
            backgroundColor: lkTheme.overlay,
            color: lkTheme.overlayText,
            borderRadius: 6,
            fontSize: 12,
            fontWeight: 600,
            pointerEvents: 'auto',
          }}
        >
          {isLocalSharer ? t.youAreSharingScreen : `${displayName} ${t.sharingScreen}`}
        </div>

        {isLocalSharer && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, pointerEvents: 'auto' }}>
            <button
              type="button"
              data-testid="lk-screenshare-toggle-preview"
              onClick={() => setHidePreview((prev) => !prev)}
              style={{
                padding: '4px 10px',
                borderRadius: 6,
                border: `1px solid ${lkTheme.border}`,
                backgroundColor: lkTheme.secondary,
                color: lkTheme.secondaryText,
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                touchAction: 'manipulation',
              }}
            >
              {hidePreview ? t.showPreview : t.hidePreview}
            </button>
            {onStopSharing && (
              <button
                type="button"
                data-testid="lk-screenshare-stop-btn"
                onClick={onStopSharing}
                style={{
                  padding: '4px 10px',
                  borderRadius: 6,
                  border: 'none',
                  backgroundColor: lkTheme.danger,
                  color: lkTheme.dangerText,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  touchAction: 'manipulation',
                }}
              >
                {t.stopShare}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
