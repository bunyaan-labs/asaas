import type { AIPluginOptions } from './options'

export interface McpPluginOptions {
  tools: 'all'
  readOnly: boolean
  collections: Record<string, { access: string; description: string }>
}

/**
 * Builds the options object to pass to @payloadcms/plugin-mcp.
 *
 * Filters out any collections with access === 'none' and maps each
 * remaining policy to a { access, description } record suitable for the
 * MCP plugin configuration.
 */
export function buildMcpPluginOptions(ceilings: AIPluginOptions['dataAccess']): McpPluginOptions {
  const collections = Object.fromEntries(
    Object.entries(ceilings?.collections ?? {})
      .filter(([, p]) => p.access !== 'none')
      .map(([slug, p]) => [slug, { access: p.access, description: p.description ?? '' }]),
  )
  return { tools: 'all', readOnly: true, collections }
}
