← [Back to Documentation](../README.md)

---

# Hiding and Extending Blocks

The ASAAS plugin exposes a set of extension points for controlling which built-in blocks appear in the page builder and for swapping out component implementations.

## Hiding Built-In Blocks

Remove specific blocks from the page builder picker without breaking existing pages that already use them:

```typescript
import { extendAsaasPlugin } from '@bunyaan/asaas'

extendAsaasPlugin({
  hiddenBlocks: ['adsenseBlock', 'maintenance'],
})
```

Hidden blocks are removed from `getVisibleBlocks()` but remain in `getAllBlocks()`. Any existing pages that have these blocks in their layout still render correctly — the React component stays registered.

## How `hideBlock(slug)` Works

`hideBlock` is implemented in `plugins/asaas/src/blocks/registry.ts`. It retrieves the entry from the rich `BlockRegistryEntry` Map and updates its `hidden` flag to `true`. The React component in `customBlockRegistry` (from `export/blocksRegistry.ts`) is not touched, so the render path continues to work.

```typescript
import { hideBlock } from '@bunyaan/asaas'

hideBlock('adsenseBlock')
```

## Overriding a Built-In Block's React Component

Replace the render implementation of any built-in block with your own component:

```typescript
import { extendAsaasPlugin } from '@bunyaan/asaas'
import { MyCustomProductDetailBlock } from './blocks/MyCustomProductDetailBlock'
import { MyBrandedCartBlock } from './blocks/MyBrandedCartBlock'

extendAsaasPlugin({
  components: {
    singleProduct: MyCustomProductDetailBlock,
    cart: MyBrandedCartBlock,
  },
})
```

Component overrides are stored in a module-level `Map<string, ComponentType>` inside `plugins/asaas/src/core/extensibility/index.ts`. On each page render, `RenderBlocks` calls `getComponentOverride(blockType)` first — if an override exists it is used directly, skipping the default registry entirely.

Your override component receives the same props as the built-in component: the block's field values spread as props, plus `pageId`, `locale`, and `document`.

## Restoring a Hidden Block

```typescript
import { showBlock } from '@bunyaan/asaas'

showBlock('adsenseBlock')
```

`showBlock` sets `hidden: false` on the entry in the registry Map, making the block visible in `getVisibleBlocks()` again.

## Complete List of Built-In Block Slugs

These are the canonical camelCase slugs from `defaultBlockComponents` in `plugins/asaas/src/essentials/RenderBlocks.tsx`:

**Hero & Media**
`heroCarousel`, `heroVideo`, `heroSplit`, `heroLeadCapture`

**Content & Layout**
`pageHeader`, `sectionNav`, `comparisonTable`, `featureSpotlight`, `showcaseBento`, `featuredPost`, `imageText`, `ctaBanner`, `faq`, `featureCardsGrid`, `statsBlock`, `processSteps`, `teamBlock`, `logoCards`, `richTextEditor`

**Forms & Interaction**
`contactBlock`, `submitTestimonial`, `formBlock`

**Auth & Accounts**
`login`, `register`, `account`, `profile`, `forgotPassword`, `resetPassword`, `two-factor`, `two-factor-setup`, `accountSecurity`, `publicProfile`, `userDashboard`, `orderList`, `addressList`, `notificationsList`, `bookingsList`, `favouritesList`

**E-Commerce**
`checkout`, `cart`, `postsList`, `productsList`, `orderHistory`, `orderDetail`, `favouriteProducts`, `orderConfirmation`, `featuredProducts`, `productCategories`, `productPromoBanner`, `singleProductHero`, `singleProduct`

**Reservations & Booking**
`servicesList`, `bookingWizardPage`, `bookingHistory`, `bookingDetail`, `servicesGrid`, `bookingWizard`, `featuredService`, `singleService`

**Content (single document)**
`singlePost`

**Search**
`searchResults`

**Marketing**
`adsenseBlock`, `subscriptionBlock`, `testimonialsBlock`, `pricingTable`

**System**
`maintenance`

## Priority Order in RenderBlocks

When resolving a block component for a given `blockType`, `RenderBlocks` checks in this order:

1. **`getComponentOverride(blockType)`** — overrides registered via `extendAsaasPlugin({ components })`
2. **`components` prop** — per-render instance overrides passed directly to `<RenderBlocks components={...} />`
3. **`customBlockRegistry`** — components registered via `registerBlockComponent()` or `registerBlockComponents()`
4. **Built-in defaults** — the `defaultBlockComponents` Record in `RenderBlocks.tsx`

The first match wins.

---

← [Back to Documentation](../README.md)
