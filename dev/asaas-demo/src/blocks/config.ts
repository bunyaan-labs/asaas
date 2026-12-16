import { PlatformBookingBlock } from './platform-booking/config'
import { PlatformCheckoutBlock } from './platform-checkout/config'
import { LearningHeroBlock } from './learning-hero/config'

export { PlatformBookingBlock, PlatformCheckoutBlock, LearningHeroBlock }

/**
 * Pure Payload block schemas registered into `asaasPlugin({ extraBlocks })` inside
 * `src/payload.config.ts`. Keep zero React UI or `'use client'` imports here.
 */
export const demoExtraBlocks = [PlatformBookingBlock, PlatformCheckoutBlock, LearningHeroBlock]
