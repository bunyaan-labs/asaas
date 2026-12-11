import type { Payload } from 'payload'
import { getAIPluginOptions, DEFAULT_DENIED, DEFAULT_PII_EXCLUDES } from '../plugin/options'
import type { ProposalOperation } from '../trust/types'
import { ToolUserError } from '../errors'

// Re-export the access types that live in options.ts (to avoid circular imports,
// options.ts must NOT import from this file).
export type { DataAccessLevel, CollectionAccessPolicy } from '../plugin/options'

export interface EffectivePolicy {
  slug: string
  kind: 'collection' | 'global'
  access: import('../plugin/options').DataAccessLevel
  description: string
  excludeFields: string[]
  maxItemsPerProposal: number
  allowDelete: boolean
  supportsDrafts: boolean
}

/**
 * Phase-1 implementation — options ceilings only (no getAISettingsDecrypted call).
 * Iterates payload.config.collections and opts.dataAccess.globals, applying the
 * code-level ceiling from plugin options to build an EffectivePolicy map.
 */
export async function resolveDataAccess(payload: Payload): Promise<Map<string, EffectivePolicy>> {
  const opts = getAIPluginOptions(payload)
  const map = new Map<string, EffectivePolicy>()

  // Build the combined deny set: hardcoded defaults + any user-supplied overrides.
  const deniedSet = new Set<string>([...DEFAULT_DENIED, ...(opts.dataAccess.denied ?? [])])

  // -------------------------------------------------------------------------
  // Collections
  // -------------------------------------------------------------------------
  for (const col of payload.config.collections) {
    const slug = col.slug
    if (deniedSet.has(slug)) continue

    const ceiling = opts.dataAccess.collections[slug]
    if (!ceiling || ceiling.access === 'none') continue

    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Payload versions shape is dynamic
    const supportsDrafts = Boolean(
      col.versions &&
      typeof col.versions === 'object' &&
      (col.versions as unknown as Record<string, unknown>).drafts,
    )

    const excludeFields: string[] = [...DEFAULT_PII_EXCLUDES, ...(ceiling.excludeFields ?? [])]

    map.set(slug, {
      slug,
      kind: 'collection',
      access: ceiling.access,
      description: ceiling.description ?? '',
      excludeFields,
      maxItemsPerProposal: ceiling.maxItemsPerProposal ?? 200,
      allowDelete: Boolean(ceiling.allowDelete),
      supportsDrafts,
    })
  }

  // -------------------------------------------------------------------------
  // Globals
  // -------------------------------------------------------------------------
  // Step 1: Auto-discover every global registered in payload.config so the AI
  // gets at least read access by default — unless it is denied or already has
  // an explicit policy override below.
  const explicitGlobalSlugs = new Set(Object.keys(opts.dataAccess.globals ?? {}))

  for (const global of payload.config.globals ?? []) {
    const slug = global.slug
    if (deniedSet.has(slug)) continue
    if (explicitGlobalSlugs.has(slug)) continue // explicit override handled below

    const desc = typeof global.admin?.description === 'string' ? global.admin.description : ''

    map.set(slug, {
      slug,
      kind: 'global',
      access: 'read', // safe default — can read but not modify
      description: desc,
      excludeFields: [...DEFAULT_PII_EXCLUDES],
      maxItemsPerProposal: 1,
      allowDelete: false,
      supportsDrafts: false,
    })
  }

  // Step 2: Apply any explicit global policies (may upgrade to 'propose' or deny).
  for (const [slug, ceiling] of Object.entries(opts.dataAccess.globals ?? {})) {
    if (deniedSet.has(slug)) continue
    if (!ceiling || ceiling.access === 'none') continue

    const excludeFields: string[] = [...DEFAULT_PII_EXCLUDES, ...(ceiling.excludeFields ?? [])]

    map.set(slug, {
      slug,
      kind: 'global',
      access: ceiling.access,
      description: ceiling.description ?? '',
      excludeFields,
      maxItemsPerProposal: 1,
      allowDelete: false,
      supportsDrafts: false,
    })
  }

  return map
}

/**
 * Asserts that the given collection is accessible (not denied / access !== 'none').
 * Throws ToolUserError if not.
 */
export function assertReadable(
  policy: Map<string, EffectivePolicy>,
  collection: string,
): EffectivePolicy {
  const p = policy.get(collection)
  if (!p || p.access === 'none') {
    throw new ToolUserError(`Collection '${collection}' is not accessible to AI`)
  }
  return p
}

/**
 * Asserts that the given collection can receive proposals for the given operation.
 * Calls assertReadable first, then checks access level and allowDelete.
 * Throws ToolUserError on any violation.
 */
export function assertProposable(
  policy: Map<string, EffectivePolicy>,
  collection: string,
  operation: ProposalOperation,
): EffectivePolicy {
  const p = assertReadable(policy, collection)
  if (p.access !== 'propose') {
    throw new ToolUserError(`Collection '${collection}' is read-only for AI`)
  }
  if (operation === 'delete' && !p.allowDelete) {
    throw new ToolUserError(`Deletion is not allowed for '${collection}'`)
  }
  return p
}
