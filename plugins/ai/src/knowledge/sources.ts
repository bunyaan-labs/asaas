// Knowledge sources — pure types and config mutations.
// NO `import 'only-server'` — no I/O, safe to import in type-only contexts.
import type { Config, Payload } from 'payload'

export interface KnowledgeEntry {
  id: string
  heading: string
  content: string
  locale?: string
  adminPath?: string
  source?: string
}

/**
 * A knowledge source registered with the plugin.
 * - `content` as a string is a directory path that ingest.service.ts will scan.
 * - `content` as an array provides entries directly without disk scanning.
 */
export interface KnowledgeSource {
  id: string
  label: string
  content: string | KnowledgeEntry[]
}

/**
 * Appends a KnowledgeSource to `config.custom.knowledgeSources`.
 * Spread-safe — never mutates the original config object.
 */
export function registerKnowledgeSource(config: Config, source: KnowledgeSource): Config {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- dynamic Payload custom spread
  const existing: KnowledgeSource[] = (config.custom as any)?.knowledgeSources ?? []
  return {
    ...config,
    custom: {
      ...(config.custom ?? {}),
      knowledgeSources: [...existing, source],
    },
  }
}

/**
 * Reads the list of registered knowledge sources from a running Payload instance.
 * Returns an empty array if none have been registered.
 */
export function getKnowledgeSources(payload: Payload): KnowledgeSource[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- dynamic Payload custom spread
  return (payload.config.custom as any)?.knowledgeSources ?? []
}
