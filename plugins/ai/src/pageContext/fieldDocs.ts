import 'only-server'
import type { Payload, Field, CollectionConfig, GlobalConfig } from 'payload'
import type { AgentContext } from '../agent/context'
import { searchKnowledge } from '../knowledge/retrieve.service'

/**
 * Result of explainField — comprehensive field documentation.
 */
export interface FieldExplanation {
  /** Field name */
  name: string
  /** Dot path from root (e.g. 'meta.description') */
  path: string
  /** Field type (text, number, relationship, etc.) */
  type: string
  /** Whether the field is required */
  required: boolean
  /** Admin label if set */
  label?: string
  /** Admin description if set */
  description?: string
  /** Select/radio options if applicable */
  options?: Array<{ label: string; value: string }>
  /** Relationship target collection(s) */
  relationTo?: string | string[]
  /** Whether the field accepts multiple values */
  hasMany?: boolean
  /** Minimum value/length constraint */
  min?: number
  /** Maximum value/length constraint */
  max?: number
  /** Minimum rows for array fields */
  minRows?: number
  /** Maximum rows for array fields */
  maxRows?: number
  /** Whether the field is localized */
  localized?: boolean
  /** Whether the field is unique */
  unique?: boolean
  /** Default value if set */
  defaultValue?: unknown
  /** Conditional logic description */
  condition?: string
  /** Related knowledge chunks */
  relatedKnowledge?: Array<{ heading: string; content: string }>
}

/**
 * Finds a field by dot-path in a Payload field array.
 * Supports nested paths like 'meta.description' or 'items.0.title'.
 */
function findFieldByPath(fields: Field[], pathSegments: string[]): Field | null {
  if (pathSegments.length === 0) return null

  const [current, ...rest] = pathSegments

  for (const field of fields) {
    // Skip UI fields without names
    if (!('name' in field) || typeof field.name !== 'string') continue

    if (field.name === current) {
      // If this is the last segment, return the field
      if (rest.length === 0) return field

      // Handle nested fields in group, array, blocks, tabs
      if (field.type === 'group' && 'fields' in field) {
        return findFieldByPath(field.fields, rest)
      }
      if (field.type === 'array' && 'fields' in field) {
        // Skip numeric index segments for arrays
        const nextSegments = rest[0]?.match(/^\d+$/) ? rest.slice(1) : rest
        if (nextSegments.length === 0) return field
        return findFieldByPath(field.fields, nextSegments)
      }
      if (field.type === 'blocks' && 'blocks' in field) {
        // For blocks, we need to search within all block definitions
        for (const block of field.blocks) {
          const found = findFieldByPath(block.fields, rest)
          if (found) return found
        }
      }
      // Cannot traverse further
      return field
    }
  }

  // Check tabs at the current level (tabs field type in Payload v3)
  for (const field of fields) {
    if ('tabs' in field && Array.isArray((field as unknown as { tabs: unknown[] }).tabs)) {
      const tabsField = field as unknown as { tabs: Array<{ name?: string; fields: Field[] }> }
      for (const tab of tabsField.tabs) {
        if (tab.name === current && 'fields' in tab) {
          return findFieldByPath(tab.fields, rest)
        }
        // Also search unnamed tabs' fields
        if (!tab.name && 'fields' in tab) {
          const found = findFieldByPath(tab.fields, pathSegments)
          if (found) return found
        }
      }
    }
  }

  return null
}

/**
 * Extracts a human-readable label from a field's admin config or name.
 */
function getFieldLabel(field: Field): string | undefined {
  if ('admin' in field && field.admin && typeof field.admin === 'object') {
    const admin = field.admin as Record<string, unknown>
    if (typeof admin.label === 'string') return admin.label
    if (admin.label && typeof admin.label === 'object') {
      // Localized label — return English
      const localized = admin.label as Record<string, string>
      return localized.en ?? Object.values(localized)[0]
    }
  }
  if ('label' in field) {
    if (typeof field.label === 'string') return field.label
    if (field.label && typeof field.label === 'object') {
      const localized = field.label as Record<string, string>
      return localized.en ?? Object.values(localized)[0]
    }
  }
  return undefined
}

/**
 * Extracts a description from a field's admin config.
 */
function getFieldDescription(field: Field): string | undefined {
  if ('admin' in field && field.admin && typeof field.admin === 'object') {
    const admin = field.admin as Record<string, unknown>
    if (typeof admin.description === 'string') return admin.description
    if (admin.description && typeof admin.description === 'object') {
      const localized = admin.description as Record<string, string>
      return localized.en ?? Object.values(localized)[0]
    }
  }
  return undefined
}

/**
 * Extracts select/radio options from a field.
 */
function getFieldOptions(field: Field): Array<{ label: string; value: string }> | undefined {
  if (!('options' in field) || !Array.isArray(field.options)) return undefined

  return field.options.map((opt) => {
    if (typeof opt === 'string') {
      return { label: opt, value: opt }
    }
    const label =
      typeof opt.label === 'string'
        ? opt.label
        : opt.label && typeof opt.label === 'object'
          ? ((opt.label as Record<string, string>).en ??
            Object.values(opt.label as Record<string, string>)[0] ??
            opt.value)
          : opt.value
    return { label, value: opt.value }
  })
}

/**
 * Builds a human-readable condition description from a field's admin.condition.
 */
function getConditionDescription(field: Field): string | undefined {
  if (!('admin' in field) || !field.admin) return undefined
  const admin = field.admin as Record<string, unknown>
  if (typeof admin.condition !== 'function') return undefined

  // We can't introspect the function, but we can note that it has conditional logic
  return 'This field has conditional display logic based on other field values.'
}

/**
 * Explains a field in a collection or global schema.
 *
 * @param payload - Running Payload instance
 * @param ctx - Agent context (for knowledge search with user permissions)
 * @param collectionOrGlobal - Collection slug or global slug
 * @param fieldPath - Dot-separated field path (e.g. 'meta.description')
 * @param isGlobal - Whether this is a global (default: false)
 */
export async function explainField(
  payload: Payload,
  ctx: AgentContext,
  collectionOrGlobal: string,
  fieldPath: string,
  isGlobal = false,
): Promise<FieldExplanation | null> {
  // Find the collection or global config
  let config: CollectionConfig | GlobalConfig | undefined
  if (isGlobal) {
    config = payload.config.globals?.find((g) => g.slug === collectionOrGlobal)
  } else {
    config = payload.config.collections.find((c) => c.slug === collectionOrGlobal)
  }

  if (!config) return null

  // Find the field by path
  const pathSegments = fieldPath.split('.')
  const field = findFieldByPath(config.fields, pathSegments)

  if (!field || !('name' in field)) return null

  const explanation: FieldExplanation = {
    name: field.name as string,
    path: fieldPath,
    type: field.type,
    required: 'required' in field ? Boolean(field.required) : false,
  }

  // Add label
  const label = getFieldLabel(field)
  if (label) explanation.label = label

  // Add description
  const description = getFieldDescription(field)
  if (description) explanation.description = description

  // Add options for select/radio
  const options = getFieldOptions(field)
  if (options) explanation.options = options

  // Add relationship info
  if ('relationTo' in field) {
    explanation.relationTo = field.relationTo
  }

  // Add hasMany
  if ('hasMany' in field) {
    explanation.hasMany = Boolean(field.hasMany)
  }

  // Add constraints
  if ('min' in field && field.min !== undefined) {
    explanation.min = field.min as number
  }
  if ('max' in field && field.max !== undefined) {
    explanation.max = field.max as number
  }
  if ('minRows' in field && field.minRows !== undefined) {
    explanation.minRows = field.minRows as number
  }
  if ('maxRows' in field && field.maxRows !== undefined) {
    explanation.maxRows = field.maxRows as number
  }

  // Add localization
  if ('localized' in field) {
    explanation.localized = Boolean(field.localized)
  }

  // Add unique
  if ('unique' in field) {
    explanation.unique = Boolean(field.unique)
  }

  // Add default value
  if ('defaultValue' in field && field.defaultValue !== undefined) {
    // Don't include function defaults
    if (typeof field.defaultValue !== 'function') {
      explanation.defaultValue = field.defaultValue
    }
  }

  // Add condition description
  const condition = getConditionDescription(field)
  if (condition) explanation.condition = condition

  // Search for related knowledge chunks
  const searchQuery = `${collectionOrGlobal} ${fieldPath} ${label ?? ''} ${description ?? ''}`
  const knowledge = await ctx.knowledge.search(searchQuery.trim(), 3)
  if (knowledge.length > 0) {
    explanation.relatedKnowledge = knowledge.map((k) => ({
      heading: k.heading,
      content: k.content,
    }))
  }

  return explanation
}

/**
 * Formats a FieldExplanation into a human-readable string for the AI.
 */
export function formatFieldExplanation(explanation: FieldExplanation): string {
  const lines: string[] = []

  lines.push(`**${explanation.label ?? explanation.name}** (\`${explanation.path}\`)`)
  lines.push(`Type: ${explanation.type}${explanation.required ? ' (required)' : ''}`)

  if (explanation.description) {
    lines.push(`Description: ${explanation.description}`)
  }

  if (explanation.options) {
    const optionsList = explanation.options
      .slice(0, 10)
      .map((o) => `${o.label} (${o.value})`)
      .join(', ')
    const more = explanation.options.length > 10 ? ` +${explanation.options.length - 10} more` : ''
    lines.push(`Options: ${optionsList}${more}`)
  }

  if (explanation.relationTo) {
    const targets = Array.isArray(explanation.relationTo)
      ? explanation.relationTo.join(', ')
      : explanation.relationTo
    lines.push(`Relates to: ${targets}${explanation.hasMany ? ' (multiple)' : ''}`)
  }

  const constraints: string[] = []
  if (explanation.min !== undefined) constraints.push(`min: ${explanation.min}`)
  if (explanation.max !== undefined) constraints.push(`max: ${explanation.max}`)
  if (explanation.minRows !== undefined) constraints.push(`minRows: ${explanation.minRows}`)
  if (explanation.maxRows !== undefined) constraints.push(`maxRows: ${explanation.maxRows}`)
  if (explanation.unique) constraints.push('unique')
  if (explanation.localized) constraints.push('localized')
  if (constraints.length > 0) {
    lines.push(`Constraints: ${constraints.join(', ')}`)
  }

  if (explanation.defaultValue !== undefined) {
    lines.push(`Default: ${JSON.stringify(explanation.defaultValue)}`)
  }

  if (explanation.condition) {
    lines.push(`Note: ${explanation.condition}`)
  }

  if (explanation.relatedKnowledge && explanation.relatedKnowledge.length > 0) {
    lines.push('')
    lines.push('Related documentation:')
    for (const k of explanation.relatedKnowledge) {
      lines.push(`- ${k.heading}: ${k.content.slice(0, 200)}${k.content.length > 200 ? '…' : ''}`)
    }
  }

  return lines.join('\n')
}
