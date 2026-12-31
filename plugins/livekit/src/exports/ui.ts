/**
 * @bunyaan/payload-livekit/ui
 * Essential modular UI primitives. Use these to build custom room layouts.
 */
'use client'
// Theme, icons, i18n & UI customization provider
export {
  lkTheme,
  LK_THEME_CSS_VAR_MAP,
  themeToCssVars,
} from '../components/theme'
export type { LiveKitTheme, LiveKitThemeOverrides } from '../components/theme'
export {
  defaultLiveKitIcons,
  renderLiveKitIcon,
} from '../components/icons'
export type {
  LiveKitIconSet,
  LiveKitIconOverrides,
  LiveKitIconSlot,
} from '../components/icons'
export { useLiveKitLocale, LIVEKIT_STRINGS } from '../components/i18n'
export type { LiveKitLocale, LiveKitStrings } from '../components/i18n'
export {
  LiveKitUIProvider,
  useLiveKitUI,
  useLiveKitIcons,
  useLiveKitComponents,
} from '../components/LiveKitUIProvider'
export type {
  LiveKitUIProviderProps,
  LiveKitUICustomizationProps,
} from '../components/LiveKitUIProvider'
export type {
  LiveKitComponentOverrides,
  LiveKitRoomEndedViewProps,
  LiveKitRoomLeftViewProps,
} from '../components/uiContext'
// Context & audio
export {
  LiveKitClientProvider,
  useLiveKitClient,
} from '../components/primitives/LiveKitClientProvider'
export type { LiveKitClientProviderProps } from '../components/primitives/LiveKitClientProvider'
export { LiveRoomProvider, useLiveRoomContext } from '../components/primitives/LiveRoomProvider'
export type {
  LiveRoomProviderProps,
  LiveRoomContextValue,
  LiveRoomE2EEConfig,
} from '../components/primitives/LiveRoomProvider'
export { RoomAudioRenderer } from '../components/primitives/RoomAudioRenderer'
export { LiveCallProvider } from '../components/primitives/LiveCallProvider'
export type {
  LiveCallProviderProps,
  LiveCallContextValue,
} from '../components/primitives/LiveCallProvider'
// Media tiles
export { VideoTrackView } from '../components/primitives/VideoTrackView'
export type { VideoTrackViewProps } from '../components/primitives/VideoTrackView'
export { AudioVisualizer } from '../components/primitives/AudioVisualizer'
export type { AudioVisualizerProps } from '../components/primitives/AudioVisualizer'
export { ParticipantTile } from '../components/primitives/ParticipantTile'
export type { ParticipantTileProps } from '../components/primitives/ParticipantTile'
export { ScreenShareView } from '../components/primitives/ScreenShareView'
export type { ScreenShareViewProps } from '../components/primitives/ScreenShareView'
// Controls
export { ControlBar } from '../components/primitives/ControlBar'
export type { ControlBarProps } from '../components/primitives/ControlBar'
export { MicToggle } from '../components/primitives/MicToggle'
export type { MicToggleProps } from '../components/primitives/MicToggle'
export { CameraToggle } from '../components/primitives/CameraToggle'
export type { CameraToggleProps } from '../components/primitives/CameraToggle'
export { ScreenShareToggle } from '../components/primitives/ScreenShareToggle'
export type { ScreenShareToggleProps } from '../components/primitives/ScreenShareToggle'
export { LeaveButton } from '../components/primitives/LeaveButton'
export type { LeaveButtonProps } from '../components/primitives/LeaveButton'
export { HandRaiseButton } from '../components/primitives/HandRaiseButton'
export type { HandRaiseButtonProps } from '../components/primitives/HandRaiseButton'
export { RecordButton } from '../components/primitives/RecordButton'
export type { RecordButtonProps } from '../components/primitives/RecordButton'
export { DeviceSettingsModal } from '../components/primitives/DeviceSettingsModal'
export type { DeviceSettingsModalProps } from '../components/primitives/DeviceSettingsModal'
// Interaction
export { LiveChatBox } from '../components/primitives/LiveChatBox'
export type { LiveChatBoxProps } from '../components/primitives/LiveChatBox'
export { ReactionOverlay } from '../components/primitives/ReactionOverlay'
export type { ReactionOverlayProps, Reaction } from '../components/primitives/ReactionOverlay'
export { BroadcastScoreboard } from '../components/primitives/BroadcastScoreboard'
export type { BroadcastScoreboardProps } from '../components/primitives/BroadcastScoreboard'
export { BroadcastCoHostsPanel } from '../components/primitives/BroadcastCoHostsPanel'
export type { BroadcastCoHostsPanelProps } from '../components/primitives/BroadcastCoHostsPanel'
export { BroadcastViewersList } from '../components/primitives/BroadcastViewersList'
export type {
  BroadcastViewersListProps,
  BroadcastViewerEntry,
} from '../components/primitives/BroadcastViewersList'
export { ParticipantListSheet } from '../components/primitives/ParticipantListSheet'
export type { ParticipantListSheetProps } from '../components/primitives/ParticipantListSheet'
export { NetworkQualityBadge } from '../components/primitives/NetworkQualityBadge'
export type { NetworkQualityBadgeProps, NetworkQuality } from '../components/primitives/NetworkQualityBadge'
// Calling & Lobby
export { CallRingingDialog } from '../components/primitives/CallRingingDialog'
export type { CallRingingDialogProps } from '../components/primitives/CallRingingDialog'
export { LiveRoomLobby } from '../components/primitives/LiveRoomLobby'
export type { LiveRoomLobbyProps } from '../components/primitives/LiveRoomLobby'
// Meeting controls
export { WaitingRoomView } from '../components/primitives/WaitingRoomView'
export type { WaitingRoomViewProps } from '../components/primitives/WaitingRoomView'
export { LobbyHostQueue } from '../components/primitives/LobbyHostQueue'
export type { LobbyHostQueueProps } from '../components/primitives/LobbyHostQueue'
export { BreakoutRoomsPanel } from '../components/primitives/BreakoutRoomsPanel'
export type { BreakoutRoomsPanelProps } from '../components/primitives/BreakoutRoomsPanel'
export { LivePollsPanel } from '../components/primitives/LivePollsPanel'
export type { LivePollsPanelProps } from '../components/primitives/LivePollsPanel'
export { LiveQnAPanel } from '../components/primitives/LiveQnAPanel'
export type { LiveQnAPanelProps } from '../components/primitives/LiveQnAPanel'
// Monetization
export { SuperChatModal } from '../components/primitives/SuperChatModal'
export type { SuperChatModalProps } from '../components/primitives/SuperChatModal'
export { TipJarButton } from '../components/primitives/TipJarButton'
export type { TipJarButtonProps } from '../components/primitives/TipJarButton'
export { PinnedSuperChatBanner } from '../components/primitives/PinnedSuperChatBanner'
export type { PinnedSuperChatBannerProps } from '../components/primitives/PinnedSuperChatBanner'
// AI subtitles
export { LiveSubtitlesOverlay } from '../components/primitives/LiveSubtitlesOverlay'
export type { LiveSubtitlesOverlayProps } from '../components/primitives/LiveSubtitlesOverlay'
// Virtual backgrounds
export { VirtualBackgroundSelector } from '../components/primitives/VirtualBackgroundSelector'
export type { VirtualBackgroundSelectorProps, BackgroundOption } from '../components/primitives/VirtualBackgroundSelector'
// Browser E2EE helpers
export {
  createE2EEOptions,
  isE2EESupported,
  enableE2EE,
  disableE2EE,
} from '../services/e2ee.service'
export type { E2EEOptions, E2EERoomConfig } from '../services/e2ee.service'
