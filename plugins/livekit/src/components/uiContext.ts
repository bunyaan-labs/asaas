'use client'
import React from 'react'
import type { LiveKitThemeOverrides } from './theme'
import type { LiveKitIconOverrides } from './icons'
import type { ParticipantTileProps } from './primitives/ParticipantTile'
import type { ScreenShareViewProps } from './primitives/ScreenShareView'
import type { ControlBarProps } from './primitives/ControlBar'
import type { MicToggleProps } from './primitives/MicToggle'
import type { CameraToggleProps } from './primitives/CameraToggle'
import type { ScreenShareToggleProps } from './primitives/ScreenShareToggle'
import type { LeaveButtonProps } from './primitives/LeaveButton'
import type { HandRaiseButtonProps } from './primitives/HandRaiseButton'
import type { RecordButtonProps } from './primitives/RecordButton'
import type { LiveChatBoxProps } from './primitives/LiveChatBox'
import type { ParticipantListSheetProps } from './primitives/ParticipantListSheet'
import type { DeviceSettingsModalProps } from './primitives/DeviceSettingsModal'
import type { WaitingRoomViewProps } from './primitives/WaitingRoomView'
import type { LobbyHostQueueProps } from './primitives/LobbyHostQueue'
import type { ReactionOverlayProps } from './primitives/ReactionOverlay'
import type { AudioVisualizerProps } from './primitives/AudioVisualizer'

export interface LiveKitRoomEndedViewProps {
  title: string
  message: string
  returnLabel: string
  dir: 'ltr' | 'rtl'
  onReturn?: () => void
}

export interface LiveKitRoomLeftViewProps {
  title: string
  message: string
  rejoinLabel: string
  returnLabel: string
  isHost: boolean
  dir: 'ltr' | 'rtl'
  onRejoin: () => void
  onReturn?: () => void
}

export type LiveKitComponentOverrides = Partial<{
  ParticipantTile: React.ComponentType<ParticipantTileProps>
  ScreenShareView: React.ComponentType<ScreenShareViewProps>
  ControlBar: React.ComponentType<ControlBarProps>
  MicToggle: React.ComponentType<MicToggleProps>
  CameraToggle: React.ComponentType<CameraToggleProps>
  ScreenShareToggle: React.ComponentType<ScreenShareToggleProps>
  LeaveButton: React.ComponentType<LeaveButtonProps>
  HandRaiseButton: React.ComponentType<HandRaiseButtonProps>
  RecordButton: React.ComponentType<RecordButtonProps>
  LiveChatBox: React.ComponentType<LiveChatBoxProps>
  ParticipantListSheet: React.ComponentType<ParticipantListSheetProps>
  DeviceSettingsModal: React.ComponentType<DeviceSettingsModalProps>
  WaitingRoomView: React.ComponentType<WaitingRoomViewProps>
  LobbyHostQueue: React.ComponentType<LobbyHostQueueProps>
  ReactionOverlay: React.ComponentType<ReactionOverlayProps>
  AudioVisualizer: React.ComponentType<AudioVisualizerProps>
  RoomEndedView: React.ComponentType<LiveKitRoomEndedViewProps>
  RoomLeftView: React.ComponentType<LiveKitRoomLeftViewProps>
}>

export interface LiveKitUIContextValue {
  theme?: LiveKitThemeOverrides
  icons?: LiveKitIconOverrides
  strings?: Record<string, string>
  locale?: 'en' | 'ar'
  dir?: 'ltr' | 'rtl'
  components?: LiveKitComponentOverrides
}

export const LiveKitUIContext = React.createContext<LiveKitUIContextValue>({})
