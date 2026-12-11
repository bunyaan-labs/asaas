import 'only-server'
import type { Payload } from 'payload'
import { ingestKnowledge, getSearchIndex } from './ingest.service'
import type { KnowledgeHit } from '../agent/types'

/**
 * Searches the knowledge index for documents relevant to `query`.
 *
 * Lazily ingests all knowledge sources on first call if the index has not been
 * built yet. Subsequent calls reuse the in-memory index.
 *
 * @param payload - Running Payload instance (used to access config / sources).
 * @param query   - Natural-language or keyword search query.
 * @param k       - Maximum number of hits to return (default: 5).
 */
export async function searchKnowledge(
  payload: Payload,
  query: string,
  k = 5,
): Promise<KnowledgeHit[]> {
  if (getSearchIndex() === null) {
    await ingestKnowledge(payload)
  }

  const index = getSearchIndex()
  if (!index) return []

  const results = index.search(query).slice(0, k)

  return results.map((r) => ({
    id: r.id as string,
    heading: r.heading as string,
    content: r.content as string,
    adminPath: r.adminPath as string | undefined,
    locale: r.locale as string | undefined,
    source: r.source as string | undefined,
    score: r.score,
  })) satisfies KnowledgeHit[]
}
