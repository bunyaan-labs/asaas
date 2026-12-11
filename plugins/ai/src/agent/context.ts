import 'only-server'
import type { Payload } from 'payload'
import type { AuthenticatedUser, SafeReader, ProposalWriter, KnowledgeHit } from './types'
import type { ProposalState, RiskLevel } from '../trust/types'
import { resolveDataAccess, assertReadable } from '../access/dataAccess'
import { buildSelect, buildSchemaSummary } from '../access/schemaSummary'
import { redactDocument } from '../access/redact'
import { createProposalWriter } from '../trust/createProposalWriter'
import { getProposalView } from '../trust/getProposalView.service'
import { getAIPluginOptions } from '../plugin/options'
import { ToolUserError } from '../errors'
import { searchKnowledge } from '../knowledge/retrieve.service'
import { aggregateDocuments } from '../insights/aggregateDocuments'

// Prevent unused-import warnings for spec-required imports used only in sub-features.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
void (getAIPluginOptions as unknown)
// eslint-disable-next-line @typescript-eslint/no-unused-vars
void (ToolUserError as unknown)

export interface AgentContext {
  readonly user: AuthenticatedUser
  readonly channel: 'admin' | 'whatsapp' | 'telegram' | 'mcp'
  readonly conversationId: string
  readonly locale: 'en' | 'ar'
  readonly timezone: string
  readonly now: Date
  readonly pageContext?: {
    collection?: string
    documentId?: string
    global?: string
  }
  /** Hydrated page brief for system prompt Section 5 */
  readonly pageBrief?: string
  readonly read: SafeReader
  readonly propose: ProposalWriter
  readonly schema: {
    describe(slug: string): Promise<string>
    list(): Promise<string[]>
  }
  readonly knowledge: {
    search(q: string, k?: number): Promise<KnowledgeHit[]>
  }
  readonly audit: {
    toolCall(name: string, input: unknown, ok: boolean, ms: number): Promise<void>
  }
  getProposalStatus(proposalId: string): Promise<{
    id: string
    shortId: string
    state: ProposalState
    title: string
    summaryText: string
    risk: { level: RiskLevel; reasons: string[] }
  } | null>
}

/**
 * Factory that wires all agent capabilities into a fully-hydrated AgentContext.
 *
 * - Resolves the data-access policy map once (cached per call).
 * - Wires read methods through assertReadable + redactDocument.
 * - Passes `base` (structurally a ProposalContext) to createProposalWriter.
 */
export async function createAgentContext(
  payload: Payload,
  args: {
    user: AuthenticatedUser
    channel: 'admin' | 'whatsapp' | 'telegram' | 'mcp'
    conversationId: string
    locale: 'en' | 'ar'
    timezone: string
    now?: Date
    pageContext?: {
      collection?: string
      documentId?: string
      global?: string
    }
    /** Hydrated page brief from resolvePageContext */
    pageBrief?: string
    /** Optional request object for access control. When provided, Payload queries use
     *  the request's authentication context instead of running as anonymous. */
    req?: { user?: unknown }
  },
): Promise<AgentContext> {
  const policyMap = await resolveDataAccess(payload)

  // Build the base object first — structurally satisfies ProposalContext so it can
  // be passed to createProposalWriter without a cast.
  const base = {
    user: args.user,
    channel: args.channel,
    conversationId: args.conversationId,
    locale: args.locale,
    timezone: args.timezone,
    now: args.now ?? new Date(),
    pageContext: args.pageContext,
    pageBrief: args.pageBrief,

    read: {
      async find({
        collection,
        where,
        limit,
        sort,
        page,
      }: Parameters<SafeReader['find']>[0]): ReturnType<SafeReader['find']> {
        const policy = assertReadable(policyMap, collection)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- CollectionSlug and Where are generated
        const result = await payload.find({
          collection: collection as any,
          where: where as any,
          limit,
          sort,
          page,
          overrideAccess: false,
          depth: 0,
          select: buildSelect(policy.excludeFields),
          req: args.req as any, // Pass request for access control
        })
        return {
          totalDocs: result.totalDocs,
          page: result.page ?? 1,
          docs: result.docs.map((doc) =>
            redactDocument(doc as Record<string, unknown>, policy.excludeFields),
          ),
        }
      },

      async findByID({
        collection,
        id,
      }: Parameters<SafeReader['findByID']>[0]): ReturnType<SafeReader['findByID']> {
        const policy = assertReadable(policyMap, collection)
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const result = await payload.findByID({
            collection: collection as any,
            id,
            overrideAccess: false,
            depth: 0,
            req: args.req as any, // Pass request for access control
          })
          if (!result) return { doc: null }
          return {
            doc: redactDocument(result as Record<string, unknown>, policy.excludeFields),
          }
        } catch {
          return { doc: null }
        }
      },

      async count({
        collection,
        where,
      }: Parameters<SafeReader['count']>[0]): ReturnType<SafeReader['count']> {
        assertReadable(policyMap, collection)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const result = await payload.count({
          collection: collection as any,
          where: where as any,
          overrideAccess: false,
          req: args.req as any, // Pass request for access control
        })
        return result.totalDocs
      },

      async findGlobal({
        slug,
      }: Parameters<SafeReader['findGlobal']>[0]): ReturnType<SafeReader['findGlobal']> {
        const policy = assertReadable(policyMap, slug)
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const result = await payload.findGlobal({
            slug: slug as any,
            overrideAccess: false,
            req: args.req as any, // Pass request for access control
            depth: 0,
          })
          if (!result) return null
          return redactDocument(result as Record<string, unknown>, policy.excludeFields)
        } catch {
          return null
        }
      },

      async aggregate(
        input: Parameters<SafeReader['aggregate']>[0],
      ): ReturnType<SafeReader['aggregate']> {
        return aggregateDocuments(
          {
            payload,
            policyMap,
            timezone: args.timezone,
            locale: args.locale,
            req: args.req,
          },
          input,
        )
      },
    } satisfies SafeReader,

    schema: {
      async describe(slug: string): Promise<string> {
        return buildSchemaSummary(payload, slug)
      },
      async list(): Promise<string[]> {
        return [...policyMap.keys()]
      },
    },

    knowledge: {
      async search(q: string, k?: number): Promise<KnowledgeHit[]> {
        return searchKnowledge(payload, q, k ?? 5)
      },
    },

    audit: {
      async toolCall(name: string, _input: unknown, ok: boolean, ms: number): Promise<void> {
        if (process.env['NODE_ENV'] !== 'production') {
          console.debug('[ai:tool]', name, { ok, ms })
        }
      },
    },

    async getProposalStatus(proposalId: string): Promise<{
      id: string
      shortId: string
      state: ProposalState
      title: string
      summaryText: string
      risk: { level: RiskLevel; reasons: string[] }
    } | null> {
      try {
        const v = await getProposalView(payload, proposalId)
        return {
          id: v.id,
          shortId: v.shortId,
          state: v.state,
          title: v.title,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          summaryText: (v as any).summaryText ?? '',
          risk: { level: v.risk.level, reasons: v.risk.reasons },
        }
      } catch {
        return null
      }
    },
  }

  const ctx: AgentContext = {
    ...base,
    propose: createProposalWriter(base, payload),
  }

  return ctx
}
