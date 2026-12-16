/**
 * Asaas Schema SDK (`@bunyaan/asaas/sdk/schema`)
 *
 * Pure Payload CMS block & schema authoring utilities safe to import inside
 * `src/payload.config.ts`, block `config.ts` files, and Payload CLI scripts
 * (zero `'use client'`, zero React UI/CSS imports).
 */

export {
  defineBlock,
  createBlockLocales,
  commonBlockFields,
  type DefineBlockOptions,
  type AsaasBlockGroup,
  type LocalizedLabel,
} from '../sdk/schema/defineBlock'

// ── Standard Asaas Custom Field Factories & Validators ──────────────────────
export * from './fields/index'

// ── Block Config & Code-Level Visibility Helpers ────────────────────────────
export {
  createBlock,
  DEFAULT_BLOCK_GROUPS,
  groupBlocks,
  resolvePageBlocks,
  type BlockConfigOptions,
  type CreateBlockOptions,
  type ResolvePageBlocksOptions,
  type BlockGroup,
  type BlockOverride,
} from './blocksRegistry'
export {
  registerBlock,
  hideBlock,
  showBlock,
  isBlockHidden,
  getHiddenBlockSlugs,
  getBlock,
  getAllBlocks,
  getVisibleBlocks,
  getBlocksByCategory,
  type BlockRegistryEntry,
  type BlockCategory,
} from '../blocks/registry'
