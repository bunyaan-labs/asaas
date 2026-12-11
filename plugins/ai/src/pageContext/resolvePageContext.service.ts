import 'only-server'
import type { Payload } from 'payload'
import type { AgentContext } from '../agent/context'
import { PageContextV2, truncatePageContext, type PageBrief, type ViewType } from './schema'
import { explainField, formatFieldExplanation } from './fieldDocs'
import { redactDocument } from '../access/redact'
import { resolveDataAccess } from '../access/dataAccess'

/**
 * Maximum tokens (~characters/4) for the PageBrief summary.
 * Target is ~1.5k tokens = ~6000 characters.
 */
const MAX_BRIEF_CHARS = 6000

/**
 * Resolves and hydrates page context from a raw client snapshot.
 *
 * This runs inside `runAgent` before `buildSystemPrompt`:
 * 1. **Validate** — Zod-parses the snapshot and truncates to byte cap (does not reject).
 * 2. **Redact again** — Runs the policy's `redactDocument` over `dirtyFields` and `extensions`.
 * 3. **Hydrate** — Fetches document title/status, collection/global labels, field docs, knowledge.
 * 4. **Emit** — Returns a token-budgeted PageBrief for system-prompt section 5.
 *
 * @param payload - Running Payload instance
 * @param ctx - Agent context (for user permissions and knowledge search)
 * @param raw - Raw page context from the client
 */
export async function resolvePageContext(
  payload: Payload,
  ctx: AgentContext,
  raw: unknown,
): Promise<{ validated: PageContextV2; brief: PageBrief } | null> {
  // 1. Validate with Zod
  const parseResult = PageContextV2.safeParse(raw)
  if (!parseResult.success) {
    // Log validation errors but don't fail — return null to skip page context
    console.debug('[ai:pageContext] Invalid page context:', parseResult.error.flatten())
    return null
  }

  let validated = parseResult.data

  // Truncate to byte cap
  validated = truncatePageContext(validated)

  // 2. Redact sensitive fields from dirtyFields and extensions
  const policyMap = await resolveDataAccess(payload)

  if (validated.form?.dirtyFields && validated.collection) {
    const policy = policyMap.get(validated.collection)
    if (policy) {
      validated = {
        ...validated,
        form: {
          ...validated.form,
          dirtyFields: validated.form.dirtyFields.map((df) => ({
            path: df.path,
            value: redactDirtyFieldValue(df.path, df.value, policy.excludeFields),
          })),
        },
      }
    }
  }

  if (validated.extensions && validated.collection) {
    const policy = policyMap.get(validated.collection)
    if (policy && policy.excludeFields.length > 0) {
      validated = {
        ...validated,
        extensions: redactDocument(
          validated.extensions as Record<string, unknown>,
          policy.excludeFields,
        ),
      }
    }
  }

  // 3. Hydrate
  const brief = await hydrateBrief(payload, ctx, validated, policyMap)

  return { validated, brief }
}

/**
 * Redacts a dirty field value if the path matches any excluded field pattern.
 */
function redactDirtyFieldValue(path: string, value: unknown, excludeFields: string[]): unknown {
  for (const excluded of excludeFields) {
    // Check exact match or prefix match (for nested paths)
    if (path === excluded || path.startsWith(excluded + '.')) {
      return '[REDACTED]'
    }
    // Check wildcard patterns like 'items.*.secret'
    const pattern = excluded.replace(/\.\*/g, '\\.[^.]+')
    if (new RegExp(`^${pattern}$`).test(path)) {
      return '[REDACTED]'
    }
  }
  return value
}

/**
 * Hydrates a PageBrief from validated PageContextV2.
 */
async function hydrateBrief(
  payload: Payload,
  ctx: AgentContext,
  validated: PageContextV2,
  policyMap: Map<string, import('../access/dataAccess').EffectivePolicy>,
): Promise<PageBrief> {
  const brief: PageBrief = {
    summary: '',
    view: validated.view,
    hasUnsavedChanges: Boolean(validated.form?.dirtyFields?.length),
    hasValidationErrors: Boolean(validated.form?.validationErrors?.length),
  }

  // Basic location info
  if (validated.collection) brief.collection = validated.collection
  if (validated.global) brief.global = validated.global
  if (validated.documentId) brief.documentId = validated.documentId
  if (validated.form?.focusedField) brief.focusedField = validated.form.focusedField

  // Fetch document title for edit views
  let documentTitle: string | undefined
  if (validated.documentId && validated.collection) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const doc = await payload.findByID({
        collection: validated.collection as any,
        id: validated.documentId,
        depth: 0,
        overrideAccess: false,
      })
      if (doc) {
        // Try common title fields
        const docRecord = doc as Record<string, unknown>
        documentTitle =
          (docRecord.title as string | undefined) ??
          (docRecord.name as string | undefined) ??
          (docRecord.label as string | undefined)
        if (documentTitle) brief.documentTitle = documentTitle
      }
    } catch {
      // Document not accessible — skip
    }
  }

  // Get collection/global label
  let resourceLabel: string | undefined
  if (validated.collection) {
    const col = payload.config.collections.find((c) => c.slug === validated.collection)
    if (col?.labels?.singular) {
      resourceLabel =
        typeof col.labels.singular === 'string'
          ? col.labels.singular
          : ((col.labels.singular as Record<string, string>).en ?? validated.collection)
    }
  } else if (validated.global) {
    const global = payload.config.globals?.find((g) => g.slug === validated.global)
    if (global?.label) {
      resourceLabel =
        typeof global.label === 'string'
          ? global.label
          : ((global.label as Record<string, string>).en ?? validated.global)
    }
  }

  // Get field docs for focused field and error fields
  const fieldPaths = new Set<string>()
  if (validated.form?.focusedField) {
    fieldPaths.add(validated.form.focusedField)
  }
  if (validated.form?.validationErrors) {
    for (const err of validated.form.validationErrors) {
      fieldPaths.add(err.path)
    }
  }

  const fieldDocs: Record<string, string> = {}
  if ((validated.collection || validated.global) && fieldPaths.size > 0) {
    const slug = validated.collection ?? validated.global!
    const isGlobal = Boolean(validated.global)

    for (const path of fieldPaths) {
      try {
        const explanation = await explainField(payload, ctx, slug, path, isGlobal)
        if (explanation) {
          fieldDocs[path] = formatFieldExplanation(explanation)
        }
      } catch {
        // Skip field if explanation fails
      }
    }

    if (Object.keys(fieldDocs).length > 0) {
      brief.fieldDocs = fieldDocs
    }
  }

  // Search for related knowledge chunks matching the admin path
  const relatedKnowledge: Array<{ heading: string; content: string }> = []
  const knowledgeQuery = buildKnowledgeQuery(validated, resourceLabel, documentTitle)
  if (knowledgeQuery) {
    try {
      const hits = await ctx.knowledge.search(knowledgeQuery, 3)
      for (const hit of hits) {
        // Only include if adminPath matches or is not set
        if (!hit.adminPath || validated.pathname.startsWith(hit.adminPath)) {
          relatedKnowledge.push({ heading: hit.heading, content: hit.content })
        }
      }
    } catch {
      // Skip knowledge search on error
    }
  }

  if (relatedKnowledge.length > 0) {
    brief.relatedKnowledge = relatedKnowledge
  }

  // Build the summary string
  brief.summary = buildSummaryString(validated, brief, resourceLabel, policyMap)

  return brief
}

/**
 * Builds a knowledge search query from the page context.
 */
function buildKnowledgeQuery(
  ctx: PageContextV2,
  resourceLabel?: string,
  documentTitle?: string,
): string {
  const parts: string[] = []

  if (ctx.collection) parts.push(ctx.collection)
  if (ctx.global) parts.push(ctx.global)
  if (resourceLabel) parts.push(resourceLabel)
  if (documentTitle) parts.push(documentTitle)
  if (ctx.customView) parts.push(ctx.customView)
  if (ctx.form?.focusedField) parts.push(ctx.form.focusedField)

  return parts.join(' ')
}

/**
 * Builds the human-readable summary string for the system prompt.
 * Target: ~1.5k tokens (~6000 chars).
 */
function buildSummaryString(
  ctx: PageContextV2,
  brief: PageBrief,
  resourceLabel?: string,
  policyMap?: Map<string, import('../access/dataAccess').EffectivePolicy>,
): string {
  const parts: string[] = []

  // Location line
  const locationParts: string[] = []
  if (resourceLabel) {
    if (brief.documentTitle) {
      locationParts.push(`**${resourceLabel} › ${brief.documentTitle}**`)
    } else if (ctx.documentId) {
      locationParts.push(`**${resourceLabel} › ${ctx.documentId}**`)
    } else {
      locationParts.push(`**${resourceLabel}**`)
    }
  } else if (ctx.collection) {
    locationParts.push(`**${ctx.collection}**`)
  } else if (ctx.global) {
    locationParts.push(`**${ctx.global}**`)
  } else if (ctx.customView) {
    locationParts.push(`**${ctx.customView}**`)
  } else {
    locationParts.push(`**${ctx.view}**`)
  }

  // View type and status
  const viewInfo: string[] = [ctx.view]
  if (ctx.locale) viewInfo.push(ctx.locale.toUpperCase())
  if (ctx.form?.status) viewInfo.push(ctx.form.status)
  if (brief.hasUnsavedChanges) viewInfo.push('with unsaved changes')
  locationParts.push(`(${viewInfo.join(', ')})`)

  parts.push(`Viewing ${locationParts.join(' ')}`)

  // Focused field
  if (ctx.form?.focusedField) {
    parts.push(`Focused: \`${ctx.form.focusedField}\``)
  }

  // Dirty fields summary
  if (ctx.form?.dirtyFields && ctx.form.dirtyFields.length > 0) {
    const changes = ctx.form.dirtyFields
      .slice(0, 5)
      .map((df) => {
        const val = df.value
        const display =
          typeof val === 'string' ? val.slice(0, 30) : JSON.stringify(val)?.slice(0, 30)
        return `\`${df.path}\` → ${display}`
      })
      .join(', ')
    const more = ctx.form.dirtyFields.length > 5 ? ` +${ctx.form.dirtyFields.length - 5} more` : ''
    parts.push(`Unsaved: ${changes}${more}`)
  }

  // Validation errors
  if (ctx.form?.validationErrors && ctx.form.validationErrors.length > 0) {
    const errors = ctx.form.validationErrors
      .slice(0, 3)
      .map((e) => `\`${e.path}\`: ${e.message}`)
      .join('; ')
    const more =
      ctx.form.validationErrors.length > 3 ? ` +${ctx.form.validationErrors.length - 3} more` : ''
    parts.push(`Validation: ${errors}${more}`)
  }

  // List view info
  if (ctx.view === 'list' && ctx.list) {
    const listInfo: string[] = []
    if (ctx.list.totalDocs !== undefined) {
      listInfo.push(`${ctx.list.totalDocs} total`)
    }
    if (ctx.list.search) {
      listInfo.push(`searching "${ctx.list.search}"`)
    }
    if (ctx.list.selectedIds && ctx.list.selectedIds.length > 0) {
      listInfo.push(`${ctx.list.selectedIds.length} selected`)
    }
    if (listInfo.length > 0) {
      parts.push(`List: ${listInfo.join(', ')}`)
    }
  }

  // Text selection
  if (ctx.textSelection) {
    const excerpt = ctx.textSelection.slice(0, 100)
    const more = ctx.textSelection.length > 100 ? '…' : ''
    parts.push(`Selected text: "${excerpt}${more}"`)
  }

  // Custom view extensions
  if (ctx.customView && ctx.extensions) {
    const extKeys = Object.keys(ctx.extensions).slice(0, 5).join(', ')
    if (extKeys) {
      parts.push(`Custom context: ${extKeys}`)
    }
  }

  // Field documentation (brief)
  if (brief.fieldDocs && Object.keys(brief.fieldDocs).length > 0) {
    const docPaths = Object.keys(brief.fieldDocs).join(', ')
    parts.push(`Field docs available for: ${docPaths}`)
  }

  // Related knowledge (brief)
  if (brief.relatedKnowledge && brief.relatedKnowledge.length > 0) {
    const headings = brief.relatedKnowledge.map((k) => k.heading).join(', ')
    parts.push(`Related: ${headings}`)
  }

  // Data access level hint
  if (ctx.collection && policyMap) {
    const policy = policyMap.get(ctx.collection)
    if (policy) {
      const accessHint =
        policy.access === 'propose' ? 'You can read and propose changes.' : 'Read-only access.'
      parts.push(accessHint)
    }
  }

  // Dirty fields warning
  if (brief.hasUnsavedChanges) {
    parts.push(
      '**Note:** The form has unsaved changes. Any proposals you make are based on the **saved** version, not the unsaved edits.',
    )
  }

  let summary = parts.join('. ')

  // Truncate if needed
  if (summary.length > MAX_BRIEF_CHARS) {
    summary = summary.slice(0, MAX_BRIEF_CHARS - 3) + '…'
  }

  return summary
}

/**
 * Builds a minimal PageBrief for legacy PageContext format (backward compatibility).
 */
export function buildLegacyBrief(pageContext: {
  collection?: string
  documentId?: string
  global?: string
}): PageBrief {
  const view: ViewType = pageContext.documentId
    ? 'edit'
    : pageContext.collection
      ? 'list'
      : pageContext.global
        ? 'global'
        : 'dashboard'

  const parts: string[] = []
  if (pageContext.collection) {
    if (pageContext.documentId) {
      parts.push(`Viewing **${pageContext.collection}** document ${pageContext.documentId} (edit)`)
    } else {
      parts.push(`Viewing **${pageContext.collection}** (list)`)
    }
  } else if (pageContext.global) {
    parts.push(`Viewing **${pageContext.global}** global`)
  }

  return {
    summary: parts.join('. '),
    collection: pageContext.collection,
    global: pageContext.global,
    documentId: pageContext.documentId,
    view,
    hasUnsavedChanges: false,
    hasValidationErrors: false,
  }
}
