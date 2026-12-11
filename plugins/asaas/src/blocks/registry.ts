import type { Block } from 'payload'
import type { ComponentType } from 'react'
import { registerBlockComponent } from '../export/blocksRegistry'

export type BlockCategory = 'content' | 'ecommerce' | 'accounts' | 'reservations' | 'media' | 'custom'

export interface BlockRegistryEntry {
  slug: string
  config: Block
  Component: ComponentType<any>
  category: BlockCategory
  description?: string
  hidden?: boolean
}

const blockRegistry = new Map<string, BlockRegistryEntry>()
const hiddenBlockSlugs = new Set<string>()

function normalizeBlockSlugVariants(slug: string): string[] {
  if (!slug) return []
  const camel = slug.replace(/-([a-z])/g, (_, g) => g.toUpperCase())
  const kebab = slug.replace(/([A-Z])/g, '-$1').toLowerCase()
  return Array.from(new Set([slug, camel, kebab]))
}

/** Register a new block (adds to rich registry + wires component into the render path). */
export function registerBlock(entry: BlockRegistryEntry): void {
  const isHidden = entry.hidden ?? isBlockHidden(entry.slug)
  blockRegistry.set(entry.slug, { ...entry, hidden: isHidden })
  registerBlockComponent(entry.slug, entry.Component)
}

/** Hide a block from the page builder picker (works for built-in and custom blocks; still renderable for existing pages). */
export function hideBlock(slug: string): void {
  if (!slug) return
  for (const candidate of normalizeBlockSlugVariants(slug)) {
    hiddenBlockSlugs.add(candidate)
    const entry = blockRegistry.get(candidate)
    if (entry) blockRegistry.set(candidate, { ...entry, hidden: true })
  }
}

/** Show a previously hidden block. */
export function showBlock(slug: string): void {
  if (!slug) return
  for (const candidate of normalizeBlockSlugVariants(slug)) {
    hiddenBlockSlugs.delete(candidate)
    const entry = blockRegistry.get(candidate)
    if (entry) blockRegistry.set(candidate, { ...entry, hidden: false })
  }
}

/** Returns true if the block slug (or its camel/kebab variant) is hidden via `hideBlock()` or `extendAsaasPlugin({ hiddenBlocks })`. */
export function isBlockHidden(slug: string): boolean {
  if (!slug) return false
  for (const candidate of normalizeBlockSlugVariants(slug)) {
    if (hiddenBlockSlugs.has(candidate)) return true
    const entry = blockRegistry.get(candidate)
    if (entry?.hidden) return true
  }
  return false
}

/** Returns all explicitly hidden block slugs registered via `hideBlock()` / `extendAsaasPlugin`. */
export function getHiddenBlockSlugs(): string[] {
  return Array.from(hiddenBlockSlugs)
}

/** Get a block entry by slug. */
export function getBlock(slug: string): BlockRegistryEntry | undefined {
  return blockRegistry.get(slug)
}

/** Get all registered blocks. */
export function getAllBlocks(): BlockRegistryEntry[] {
  return Array.from(blockRegistry.values())
}

/** Get only blocks visible in the page builder picker (not hidden). */
export function getVisibleBlocks(): BlockRegistryEntry[] {
  return getAllBlocks().filter((b) => !b.hidden)
}

/** Get blocks filtered by category. */
export function getBlocksByCategory(category: BlockCategory): BlockRegistryEntry[] {
  return getAllBlocks().filter((b) => b.category === category)
}

/** @internal Clears the registry — used in tests only. */
export function _clearBlockRegistry(): void {
  blockRegistry.clear()
  hiddenBlockSlugs.clear()
}
