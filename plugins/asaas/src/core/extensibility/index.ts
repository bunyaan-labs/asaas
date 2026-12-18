import type { ComponentType } from 'react'
import { registerBlock, hideBlock } from '../../blocks/registry'
import type { BlockRegistryEntry } from '../../blocks/registry'

/** Module-level Map for component overrides. Simple Map.get() — zero runtime overhead. */
const componentOverrides = new Map<string, ComponentType<any>>()

export type { BlockRegistryEntry }

export interface AsaasPluginExtension {
  /** Add custom blocks to the page builder. */
  blocks?: BlockRegistryEntry[]
  /** Hide existing blocks by slug (removed from picker, still renderable). */
  hiddenBlocks?: string[]
  /** Override built-in component implementations. */
  components?: {
    ProductCard?: ComponentType<any>
    ServiceCard?: ComponentType<any>
    CartDrawer?: ComponentType<any>
    CheckoutFlow?: ComponentType<any>
    CookieBanner?: ComponentType<any>
    [key: string]: ComponentType<any> | undefined
  }
}

/**
 * Call this in your app's plugin setup to extend the ASAAS plugin
 * with custom blocks, hidden blocks, and component overrides.
 */
export function extendAsaasPlugin(extension: AsaasPluginExtension): void {
  if (extension.blocks) {
    extension.blocks.forEach((block) => registerBlock(block))
  }
  if (extension.hiddenBlocks) {
    extension.hiddenBlocks.forEach((slug) => hideBlock(slug))
  }
  if (extension.components) {
    Object.entries(extension.components).forEach(([key, comp]) => {
      if (comp) componentOverrides.set(key, comp)
    })
  }
}

/**
 * Returns the component override for a given block slug/key, if one was registered
 * via extendAsaasPlugin. Checked in RenderBlocks before the default block registry.
 */
export function getComponentOverride(key: string): ComponentType<any> | undefined {
  return componentOverrides.get(key)
}

/** @internal Clears component overrides — used in tests only. */
export function _clearComponentOverrides(): void {
  componentOverrides.clear()
}
