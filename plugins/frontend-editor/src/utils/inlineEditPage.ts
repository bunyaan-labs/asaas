import type { PayloadRequest } from 'payload'
import type { ResolvedFrontendEditorConfig } from '../types'

interface CollectionFieldLike {
  name?: string
  type?: string
  localized?: boolean
  fields?: CollectionFieldLike[]
  tabs?: Array<{ name?: string; fields?: CollectionFieldLike[] }>
}

function findCollectionField(
  fields: CollectionFieldLike[] | undefined,
  name: string,
): CollectionFieldLike | undefined {
  if (!Array.isArray(fields)) return undefined
  for (const field of fields) {
    if (!field) continue
    if (field.name === name) return field
    if (field.type === 'row' || field.type === 'collapsible') {
      const nested = findCollectionField(field.fields, name)
      if (nested) return nested
    }
    if (field.type === 'tabs' && Array.isArray(field.tabs)) {
      for (const tab of field.tabs) {
        if (tab.name === name) return tab as CollectionFieldLike
        if (!tab.name) {
          const nested = findCollectionField(tab.fields, name)
          if (nested) return nested
        }
      }
    }
  }
  return undefined
}

/**
 * Resolves the target locale for an inline-edit operation from the explicit
 * request value, common locale cookies, or Payload's configured defaultLocale.
 */
export function resolveInlineEditTargetLocale(
  req: PayloadRequest,
  explicitLocale?: string | null,
): string {
  if (explicitLocale && explicitLocale.trim()) {
    return explicitLocale.trim()
  }

  const cookieHeader = req.headers?.get('cookie') ?? ''
  const cookieMatch = cookieHeader.match(
    /(?:^|;\s*)(?:language|NEXT_LOCALE|locale|payload-lng)=([^;]+)/i,
  )
  const cookieLocale = cookieMatch
    ? decodeURIComponent(cookieMatch[1]).trim().toLowerCase().split('-')[0].split('_')[0]
    : undefined

  const defaultLocale =
    (req.payload.config.localization as { defaultLocale?: string } | undefined)?.defaultLocale ??
    'en'

  return cookieLocale || defaultLocale
}

/**
 * Fetches the target page document cleanly, treating Payload NotFound errors
 * as `null` while rethrowing unexpected database failures.
 */
export async function findInlineEditPage(
  req: PayloadRequest,
  feConfig: Pick<ResolvedFrontendEditorConfig, 'collections' | 'fields'>,
  pageId: string,
  targetLocale: string,
): Promise<Record<string, unknown> | null> {
  try {
    const page = await req.payload.findByID({
      collection: feConfig.collections.pages as 'pages',
      id: pageId,
      // Cast to `any` — Payload's locale type is generated from the host
      // project's locale config (e.g. 'en' | 'ar'), but this plugin must work
      // with any locale the developer registers.
      locale: targetLocale as any,
      depth: 0,
    })
    return (page as unknown as Record<string, unknown> | null) ?? null
  } catch (err: unknown) {
    const e = err as { status?: number; name?: string } | null
    if (e?.status === 404 || e?.name === 'NotFound') {
      return null
    }
    throw err
  }
}

export interface PersistInlineBlockUpdateParams {
  req: PayloadRequest
  feConfig: Pick<ResolvedFrontendEditorConfig, 'collections' | 'fields'>
  page: Record<string, unknown>
  pageId: string
  targetLocale: string
  updatedLayout: unknown[]
}

/**
 * Persists an updated layout array onto the target page while preserving
 * `_status` (preventing Payload's `updateByID` draft fallback from reverting a
 * published page to `'draft'` when newer autosave versions exist) and passing
 * inline-edit context flags so slug auto-generation hooks do not overwrite slugs.
 */
export async function persistInlineBlockUpdate({
  req,
  feConfig,
  page,
  pageId,
  targetLocale,
  updatedLayout,
}: PersistInlineBlockUpdateParams): Promise<void> {
  const isDraft = page._status === 'draft'
  const pagesCollection = req.payload.config?.collections?.find(
    (c) => c.slug === feConfig.collections.pages,
  )
  const hasDrafts = Boolean((pagesCollection?.versions as { drafts?: unknown } | undefined)?.drafts)
  const hasStatusField = typeof page._status === 'string'

  const updateData: Record<string, unknown> = {
    [feConfig.fields.layout]: updatedLayout,
  }

  // Always pass `_status` explicitly when drafts/status exist so Payload's
  // beforeValidate fallback never copies `_status: 'draft'` from an older
  // autosave version onto a live published document.
  if (hasStatusField || hasDrafts) {
    updateData._status = isDraft ? 'draft' : 'published'
  }

  // Preserve non-localized slug and publishedAt on published pages in case an
  // autosave draft version has unsaved modifications to those fields.
  if (!isDraft) {
    const slugField = findCollectionField(
      pagesCollection?.fields as CollectionFieldLike[] | undefined,
      'slug',
    )
    if (!slugField?.localized && typeof page.slug === 'string' && page.slug.length > 0) {
      updateData.slug = page.slug
    }

    if (typeof page.publishedAt === 'string' || page.publishedAt instanceof Date) {
      updateData.publishedAt = page.publishedAt
    }
  }

  await req.payload.update({
    collection: feConfig.collections.pages as 'pages',
    id: pageId,
    // Cast to `any` — same reason as findByID above: generated locale types
    // are host-project-specific, this plugin must handle any registered locale.
    locale: targetLocale as any,
    draft: isDraft,
    req,
    overrideAccess: true,
    context: {
      ...(req.context ?? {}),
      inlineEdit: true,
      skipGenerateSlug: true,
    },
    data: updateData,
  })
}
