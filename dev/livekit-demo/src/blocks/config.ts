import { liveRoomBlock } from '@bunyaan/payload-livekit'

export { liveRoomBlock }

/**
 * Pure Payload block schemas registered into `asaasPlugin({ extraBlocks })` inside
 * `src/payload.config.ts`. Keep zero React UI or `'use client'` imports here.
 */
export const livekitDemoExtraBlocks = [liveRoomBlock]
