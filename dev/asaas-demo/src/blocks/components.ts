import type { ComponentType } from 'react'
import { PlatformBookingBlockComponent } from './platform-booking/Component'
import { PlatformCheckoutBlockComponent } from './platform-checkout/Component'
import { LearningHeroBlockComponent } from './learning-hero/Component'

/**
 * React UI renderer map passed to `<AsaasPage components={demoBlockComponents} />`
 * and `<AsaasCatchAllPage components={demoBlockComponents} />`.
 *
 * Tip: To replace Asaas's default `/checkout` page globally with Platform Checkout,
 * add `checkout: PlatformCheckoutBlockComponent` to this map.
 */
export const demoBlockComponents: Record<string, ComponentType<any>> = {
  platformBooking: PlatformBookingBlockComponent,
  'platform-booking': PlatformBookingBlockComponent,
  platformCheckout: PlatformCheckoutBlockComponent,
  'platform-checkout': PlatformCheckoutBlockComponent,
  learningHero: LearningHeroBlockComponent,
  'learning-hero': LearningHeroBlockComponent,
}
