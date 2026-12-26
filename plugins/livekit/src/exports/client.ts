/**
 * @bunyaan/payload-livekit/client
 * Turnkey drop-in composite components. Import these for fast time-to-market.
 */
'use client'
// Providers
export {
  LiveKitClientProvider,
  useLiveKitClient,
} from '../components/primitives/LiveKitClientProvider'
export type { LiveKitClientProviderProps } from '../components/primitives/LiveKitClientProvider'
export { LiveCallProvider } from '../components/primitives/LiveCallProvider'
export type { LiveCallProviderProps, LiveCallContextValue } from '../components/primitives/LiveCallProvider'
// Turnkey composites
export { LiveConference } from '../components/composite/LiveConference'
export type { LiveConferenceProps } from '../components/composite/LiveConference'
export { LiveStreamPlayer } from '../components/composite/LiveStreamPlayer'
export type { LiveStreamPlayerProps } from '../components/composite/LiveStreamPlayer'
export { LiveStreamStudio } from '../components/composite/LiveStreamStudio'
export type { LiveStreamStudioProps } from '../components/composite/LiveStreamStudio'
export { LiveAudioRoom } from '../components/composite/LiveAudioRoom'
export type { LiveAudioRoomProps } from '../components/composite/LiveAudioRoom'
export { VoiceCallWidget } from '../components/composite/VoiceCallWidget'
export type { VoiceCallWidgetProps } from '../components/composite/VoiceCallWidget'
export { CallButton } from '../components/composite/CallButton'
export type { CallButtonProps } from '../components/composite/CallButton'
export { IncomingCallListener } from '../components/composite/IncomingCallListener'
export type { IncomingCallListenerProps } from '../components/composite/IncomingCallListener'
export { FloatingCallWindow } from '../components/composite/FloatingCallWindow'
// Block view
export { LiveRoomBlockView } from '../blocks/LiveRoomBlockView'
export type { LiveRoomBlockViewProps } from '../blocks/LiveRoomBlockView'
// Admin Managed Service placeholder dashboard & constants
export { LiveKitManagedDashboard } from '../components/admin/LiveKitManagedDashboard'
export type { LiveKitManagedDashboardProps } from '../components/admin/LiveKitManagedDashboard'
export {
  LIVEKIT_MANAGED_PORTAL_URL,
  LIVEKIT_MANAGED_EARLY_ACCESS_URL,
  LIVEKIT_MANAGED_TIERS,
} from '../constants/managedPublic'
export type { LiveKitManagedPricingTier } from '../constants/managedPublic'
// Browser E2EE helpers
export {
  createE2EEOptions,
  isE2EESupported,
  enableE2EE,
  disableE2EE,
} from '../services/e2ee.service'
export type { E2EEOptions, E2EERoomConfig } from '../services/e2ee.service'
