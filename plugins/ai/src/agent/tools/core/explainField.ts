import { z } from 'zod'
import { defineAITool } from '../defineTool'

/**
 * core_explainField tool - Returns detailed documentation about a specific field.
 *
 * Note: This tool is designed to work with the PageBrief which already includes
 * field documentation for the focused field and error fields. For fields not in
 * the brief, use core_describeCollection to get the schema overview.
 */
export const explainField = defineAITool({
  name: 'core_explainField',
  kind: 'read',
  description:
    'Returns detailed documentation about a specific field in a collection or global. ' +
    'Includes: field type, required flag, validation rules (min/max/unique), ' +
    'select options, relationship targets, conditional display logic, localization info, ' +
    'admin description, and related knowledge base entries. Use this when the user asks ' +
    '"what is this field for?" or when you need to explain validation errors. ' +
    'Note: Field docs for the focused field and error fields are already in your page context — ' +
    'only call this for other fields.',
  input: z.object({
    slug: z.string().describe('The collection or global slug (e.g., "products", "site-settings")'),
    fieldPath: z
      .string()
      .describe('Dot-separated field path (e.g., "meta.description", "priceInUSD")'),
    isGlobal: z
      .boolean()
      .optional()
      .describe('Set to true if this is a global, false for collection (default: false)'),
  }),
  isAvailable: (ctx) => ctx.channel === 'admin',
  execute: async ({ slug, fieldPath, isGlobal }, ctx) => {
    // Get the schema description which includes field info
    const schemaDescription = await ctx.schema.describe(slug)

    if (schemaDescription.includes('No schema information available')) {
      return {
        success: false,
        message:
          `${isGlobal ? 'Global' : 'Collection'} "${slug}" not found or has no schema. ` +
          'Use core_listResources to see available collections and globals.',
      }
    }

    // Parse the schema to find the field
    const lines = schemaDescription.split('\n')
    const fieldLine = lines.find((line) => {
      const fieldName = fieldPath.split('.')[0]
      return line.startsWith(fieldName + ' (') || line.startsWith(fieldName + ' ')
    })

    if (!fieldLine) {
      return {
        success: false,
        message:
          `Field "${fieldPath}" not found in ${isGlobal ? 'global' : 'collection'} "${slug}". ` +
          'Available fields can be seen with core_describeCollection.',
        schemaPreview: schemaDescription.slice(0, 500),
      }
    }

    // Search knowledge for more context
    const knowledge = await ctx.knowledge.search(`${slug} ${fieldPath}`, 3)

    // Build explanation from available info
    const typeMatch = fieldLine.match(/\(([^,)]+)/)
    const fieldType = typeMatch ? typeMatch[1] : 'unknown'
    const isRequired = fieldLine.includes('required')
    const hasMany = fieldLine.includes('hasMany')

    const explanation = {
      name: fieldPath.split('.').pop() ?? fieldPath,
      path: fieldPath,
      type: fieldType,
      required: isRequired,
      hasMany: hasMany || undefined,
      relatedKnowledge:
        knowledge.length > 0
          ? knowledge.map((k) => ({ heading: k.heading, content: k.content }))
          : undefined,
    }

    // Format the explanation
    const formatted = [
      `**${explanation.name}** (\`${explanation.path}\`)`,
      `Type: ${explanation.type}${explanation.required ? ' (required)' : ''}${explanation.hasMany ? ' (multiple values)' : ''}`,
    ]

    if (explanation.relatedKnowledge && explanation.relatedKnowledge.length > 0) {
      formatted.push('')
      formatted.push('Related documentation:')
      for (const k of explanation.relatedKnowledge) {
        formatted.push(
          `- ${k.heading}: ${k.content.slice(0, 200)}${k.content.length > 200 ? '…' : ''}`,
        )
      }
    }

    return {
      success: true,
      field: explanation,
      formatted: formatted.join('\n'),
    }
  },
})
