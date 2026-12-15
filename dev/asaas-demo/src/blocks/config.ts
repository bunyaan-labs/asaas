import { PlatformBookingBlock } from './platform-booking/config'
import { PlatformCheckoutBlock } from './platform-checkout/config'

export { PlatformBookingBlock, PlatformCheckoutBlock }

/**
 * Pure Payload block schemas registered into `asaasPlugin({ extraBlocks })` inside
 * `src/payload.config.ts`. Keep zero React UI or `'use client'` imports here.
 */
export const demoExtraBlocks = [PlatformBookingBlock, PlatformCheckoutBlock]
