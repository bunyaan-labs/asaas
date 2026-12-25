import type { ComponentType } from 'react'
import { LiveRoomBlockView } from '@bunyaan/payload-livekit/client'

/**
 * React UI renderer map passed to `<AsaasPage components={livekitBlockComponents} />`
 * and `<AsaasCatchAllPage components={livekitBlockComponents} />`.
 */
export const livekitBlockComponents: Record<string, ComponentType<any>> = {
  liveRoomBlock: LiveRoomBlockView,
}
