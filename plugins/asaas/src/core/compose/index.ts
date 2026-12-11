/**
 * @bunyaan/asaas — Plugin Composition Helpers
 *
 * Utilities for composing, merging, and extending plugin configurations.
 * Enables clean patterns for building modular, reusable configurations.
 *
 * @packageDocumentation
 */

import type { CollectionConfig, GlobalConfig, Block, Plugin } from 'payload'

// ============================================================================
// Types
// ============================================================================

/**
 * Deep partial type that makes all nested properties optional.
 */
export type DeepPartial<T> = T extends object ? { [P in keyof T]?: DeepPartial<T[P]> } : T

/**
 * Options merger function type.
 */
export type OptionsMerger<T> = (base: T, override: DeepPartial<T>) => T

/**
 * Preset configuration for common use cases.
 */
export interface Preset<T = Record<string, unknown>> {
  /** Preset name for identification */
  name: string
  /** Preset description */
  description?: string
  /** The configuration values */
  options: DeepPartial<T>
  /** Dependencies on other presets */
  extends?: string[]
}

/**
 * Builder pattern result with chainable methods.
 */
export interface OptionsBuilder<T> {
  /** Merge additional options */
  with(options: DeepPartial<T>): OptionsBuilder<T>
  /** Apply a preset by name */
  preset(name: string): OptionsBuilder<T>
  /** Conditionally apply options */
  when(condition: boolean, options: DeepPartial<T>): OptionsBuilder<T>
  /** Apply options based on environment */
  env(envOptions: {
    development?: DeepPartial<T>
    production?: DeepPartial<T>
    test?: DeepPartial<T>
  }): OptionsBuilder<T>
  /** Transform the options */
  transform(fn: (options: T) => T): OptionsBuilder<T>
  /** Build the final options object */
  build(): T
}

// ============================================================================
// Deep Merge Utilities
// ============================================================================

/**
 * Check if a value is a plain object.
 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/**
 * Deep merge two objects, with the second object taking precedence.
 * Arrays are concatenated (deduplicated for primitives).
 * Functions are replaced, not merged.
 *
 * @param target - Base object
 * @param source - Object to merge in
 * @returns Merged object
 *
 * @example
 * ```ts
 * const result = deepMergeOptions(
 *   { a: 1, b: { c: 2 } },
 *   { b: { d: 3 } }
 * )
 * // Result: { a: 1, b: { c: 2, d: 3 } }
 * ```
 */
export function deepMergeOptions<T extends Record<string, unknown>>(
  target: T,
  source: DeepPartial<T>,
): T {
  const result = { ...target } as Record<string, unknown>

  for (const key in source) {
    if (!Object.prototype.hasOwnProperty.call(source, key)) continue

    const sourceValue = source[key]
    const targetValue = result[key]

    if (sourceValue === undefined) {
      continue
    }

    if (Array.isArray(sourceValue)) {
      if (Array.isArray(targetValue)) {
        // Concatenate arrays, deduplicating primitives
        const combined = [...targetValue, ...sourceValue]
        result[key] = combined.filter((item, index) => {
          if (typeof item === 'object' && item !== null) {
            return true // Keep all objects (can't easily dedupe)
          }
          return combined.indexOf(item) === index
        })
      } else {
        result[key] = [...sourceValue]
      }
    } else if (isPlainObject(sourceValue)) {
      if (isPlainObject(targetValue)) {
        result[key] = deepMergeOptions(
          targetValue as Record<string, unknown>,
          sourceValue as DeepPartial<Record<string, unknown>>,
        )
      } else {
        result[key] = { ...sourceValue }
      }
    } else {
      result[key] = sourceValue
    }
  }

  return result as T
}

/**
 * Merge multiple option objects from left to right.
 *
 * @param options - Array of option objects to merge
 * @returns Merged options
 *
 * @example
 * ```ts
 * const merged = mergeOptions(
 *   baseOptions,
 *   moduleOptions,
 *   environmentOptions,
 *   customOptions,
 * )
 * ```
 */
export function mergeOptions<T extends Record<string, unknown>>(
  ...options: Array<DeepPartial<T> | undefined | null>
): T {
  return options
    .filter((opt): opt is DeepPartial<T> => opt != null)
    .reduce((acc, opt) => deepMergeOptions(acc, opt), {} as T)
}

// ============================================================================
// Preset System
// ============================================================================

/** Global preset registry */
const presetRegistry = new Map<string, Preset>()

/**
 * Register a preset configuration.
 *
 * @param preset - The preset to register
 *
 * @example
 * ```ts
 * registerPreset({
 *   name: 'ecommerce',
 *   description: 'Full ecommerce setup with payments and inventory',
 *   options: {
 *     modules: {
 *       payments: { stripe: true, paypal: true },
 *       ecommerce: true,
 *     },
 *     roles: { customer: 'Customer', vendor: 'Vendor' },
 *   },
 * })
 * ```
 */
export function registerPreset<T = Record<string, unknown>>(preset: Preset<T>): void {
  presetRegistry.set(preset.name, preset as Preset)
}

/**
 * Get a preset by name.
 */
export function getPreset<T = Record<string, unknown>>(name: string): Preset<T> | undefined {
  return presetRegistry.get(name) as Preset<T> | undefined
}

/**
 * Get all registered presets.
 */
export function getPresets(): Map<string, Preset> {
  return new Map(presetRegistry)
}

/**
 * Clear all registered presets.
 */
export function clearPresets(): void {
  presetRegistry.clear()
}

/**
 * Resolve a preset with its dependencies (extends).
 *
 * @param name - Preset name to resolve
 * @returns Merged options from preset and all dependencies
 */
export function resolvePreset<T = Record<string, unknown>>(name: string): DeepPartial<T> {
  const preset = presetRegistry.get(name)
  if (!preset) {
    throw new Error(
      `Preset "${name}" not found. Available presets: ${Array.from(presetRegistry.keys()).join(', ')}`,
    )
  }

  // Resolve dependencies first
  let baseOptions = {} as DeepPartial<T>
  if (preset.extends?.length) {
    for (const depName of preset.extends) {
      const depOptions = resolvePreset<T>(depName)
      baseOptions = deepMergeOptions(
        baseOptions as Record<string, unknown>,
        depOptions as DeepPartial<Record<string, unknown>>,
      ) as DeepPartial<T>
    }
  }

  // Merge preset options on top
  return deepMergeOptions(
    baseOptions as Record<string, unknown>,
    preset.options as DeepPartial<Record<string, unknown>>,
  ) as DeepPartial<T>
}

/**
 * Apply one or more presets to base options.
 *
 * @param baseOptions - Starting options
 * @param presetNames - Preset names to apply
 * @returns Options with presets applied
 *
 * @example
 * ```ts
 * const options = applyPresets(
 *   { licenseKey: 'xxx' },
 *   'ecommerce',
 *   'analytics',
 * )
 * ```
 */
export function applyPresets<T extends Record<string, unknown>>(
  baseOptions: T,
  ...presetNames: string[]
): T {
  let result = { ...baseOptions }

  for (const name of presetNames) {
    const presetOptions = resolvePreset<T>(name)
    result = deepMergeOptions(result, presetOptions)
  }

  return result
}

// ============================================================================
// Builder Pattern
// ============================================================================

/**
 * Create an options builder for fluent configuration.
 *
 * @param initialOptions - Starting options
 * @returns Builder with chainable methods
 *
 * @example
 * ```ts
 * const options = createOptionsBuilder<AsaasPluginOptions>({
 *   licenseKey: process.env.LICENSE_KEY,
 * })
 *   .preset('ecommerce')
 *   .with({ debug: true })
 *   .when(process.env.NODE_ENV === 'development', {
 *     security: { rateLimit: { enabled: false } },
 *   })
 *   .env({
 *     development: { debug: true },
 *     production: { debug: false },
 *   })
 *   .build()
 * ```
 */
export function createOptionsBuilder<T extends Record<string, unknown>>(
  initialOptions: T,
): OptionsBuilder<T> {
  let options = { ...initialOptions }

  const builder: OptionsBuilder<T> = {
    with(additionalOptions: DeepPartial<T>): OptionsBuilder<T> {
      options = deepMergeOptions(options, additionalOptions)
      return builder
    },

    preset(name: string): OptionsBuilder<T> {
      const presetOptions = resolvePreset<T>(name)
      options = deepMergeOptions(options, presetOptions)
      return builder
    },

    when(condition: boolean, conditionalOptions: DeepPartial<T>): OptionsBuilder<T> {
      if (condition) {
        options = deepMergeOptions(options, conditionalOptions)
      }
      return builder
    },

    env(envOptions): OptionsBuilder<T> {
      const env = process.env.NODE_ENV as 'development' | 'production' | 'test'
      const envSpecificOptions = envOptions[env]
      if (envSpecificOptions) {
        options = deepMergeOptions(options, envSpecificOptions)
      }
      return builder
    },

    transform(fn: (opts: T) => T): OptionsBuilder<T> {
      options = fn(options)
      return builder
    },

    build(): T {
      return { ...options }
    },
  }

  return builder
}

// ============================================================================
// Collection & Global Composition
// ============================================================================

/**
 * Extend a collection config with additional fields or overrides.
 *
 * @param base - Base collection config
 * @param extensions - Extensions to apply
 * @returns Extended collection config
 *
 * @example
 * ```ts
 * const extendedUsers = extendCollection(baseUsersCollection, {
 *   fields: [
 *     { name: 'department', type: 'text' },
 *     { name: 'employeeId', type: 'text', required: true },
 *   ],
 *   access: {
 *     delete: () => false,  // Disable deletion
 *   },
 * })
 * ```
 */
export function extendCollection(
  base: CollectionConfig,
  extensions: DeepPartial<CollectionConfig> & {
    /** Additional fields to append */
    appendFields?: CollectionConfig['fields']
    /** Field names to remove */
    removeFields?: string[]
  },
): CollectionConfig {
  const { appendFields, removeFields, fields: overrideFields, ...rest } = extensions

  // Start with base
  let result = deepMergeOptions(
    base as Record<string, unknown>,
    rest as DeepPartial<Record<string, unknown>>,
  ) as CollectionConfig

  // Handle fields
  let resultFields = [...(result.fields || [])]

  // Remove specified fields
  if (removeFields?.length) {
    resultFields = resultFields.filter((field) => {
      if ('name' in field) {
        return !removeFields.includes(field.name)
      }
      return true
    })
  }

  // Override specific fields
  if (overrideFields?.length) {
    for (const overrideField of overrideFields) {
      if (overrideField && 'name' in overrideField) {
        const existingIndex = resultFields.findIndex(
          (f) => 'name' in f && f.name === overrideField.name,
        )
        if (existingIndex >= 0) {
          resultFields[existingIndex] = deepMergeOptions(
            resultFields[existingIndex] as Record<string, unknown>,
            overrideField as DeepPartial<Record<string, unknown>>,
          ) as (typeof resultFields)[number]
        }
      }
    }
  }

  // Append new fields
  if (appendFields?.length) {
    resultFields = [...resultFields, ...appendFields]
  }

  result.fields = resultFields
  return result
}

/**
 * Extend a global config with additional fields or overrides.
 *
 * @param base - Base global config
 * @param extensions - Extensions to apply
 * @returns Extended global config
 */
export function extendGlobal(
  base: GlobalConfig,
  extensions: DeepPartial<GlobalConfig> & {
    appendFields?: GlobalConfig['fields']
    removeFields?: string[]
  },
): GlobalConfig {
  const { appendFields, removeFields, fields: overrideFields, ...rest } = extensions

  let result = deepMergeOptions(
    base as Record<string, unknown>,
    rest as DeepPartial<Record<string, unknown>>,
  ) as GlobalConfig

  let resultFields = [...(result.fields || [])]

  if (removeFields?.length) {
    resultFields = resultFields.filter((field) => {
      if ('name' in field) {
        return !removeFields.includes(field.name)
      }
      return true
    })
  }

  if (overrideFields?.length) {
    for (const overrideField of overrideFields) {
      if (overrideField && 'name' in overrideField) {
        const existingIndex = resultFields.findIndex(
          (f) => 'name' in f && f.name === overrideField.name,
        )
        if (existingIndex >= 0) {
          resultFields[existingIndex] = deepMergeOptions(
            resultFields[existingIndex] as Record<string, unknown>,
            overrideField as DeepPartial<Record<string, unknown>>,
          ) as (typeof resultFields)[number]
        }
      }
    }
  }

  if (appendFields?.length) {
    resultFields = [...resultFields, ...appendFields]
  }

  result.fields = resultFields
  return result
}

// ============================================================================
// Block Composition
// ============================================================================

/**
 * Extend a block with additional fields or overrides.
 *
 * @param base - Base block
 * @param extensions - Extensions to apply
 * @returns Extended block
 *
 * @example
 * ```ts
 * const customHeroBlock = extendBlock(heroBlock, {
 *   labels: { singular: 'Custom Hero', plural: 'Custom Heroes' },
 *   appendFields: [
 *     { name: 'videoUrl', type: 'text', label: 'Video URL' },
 *   ],
 * })
 * ```
 */
export function extendBlock(
  base: Block,
  extensions: DeepPartial<Block> & {
    appendFields?: Block['fields']
    removeFields?: string[]
  },
): Block {
  const { appendFields, removeFields, fields: overrideFields, ...rest } = extensions

  let result = deepMergeOptions(
    base as Record<string, unknown>,
    rest as DeepPartial<Record<string, unknown>>,
  ) as Block

  let resultFields = [...(result.fields || [])]

  if (removeFields?.length) {
    resultFields = resultFields.filter((field) => {
      if ('name' in field) {
        return !removeFields.includes(field.name)
      }
      return true
    })
  }

  if (overrideFields?.length) {
    for (const overrideField of overrideFields) {
      if (overrideField && 'name' in overrideField) {
        const existingIndex = resultFields.findIndex(
          (f) => 'name' in f && f.name === overrideField.name,
        )
        if (existingIndex >= 0) {
          resultFields[existingIndex] = deepMergeOptions(
            resultFields[existingIndex] as Record<string, unknown>,
            overrideField as DeepPartial<Record<string, unknown>>,
          ) as (typeof resultFields)[number]
        }
      }
    }
  }

  if (appendFields?.length) {
    resultFields = [...resultFields, ...appendFields]
  }

  result.fields = resultFields
  return result
}

// ============================================================================
// Plugin Composition
// ============================================================================

/**
 * Compose multiple Payload plugins into a single plugin.
 *
 * @param plugins - Array of plugins to compose
 * @returns A single plugin that applies all composed plugins
 *
 * @example
 * ```ts
 * const combinedPlugin = composePlugins(
 *   asaasPlugin({ ... }),
 *   customPlugin1(),
 *   customPlugin2(),
 * )
 *
 * export default buildConfig({
 *   plugins: [combinedPlugin],
 * })
 * ```
 */
export function composePlugins(...plugins: Plugin[]): Plugin {
  return async (config) => {
    let result = config

    for (const plugin of plugins) {
      result = await plugin(result)
    }

    return result
  }
}

/**
 * Create a plugin that only runs when a condition is met.
 *
 * @param condition - Condition to evaluate
 * @param plugin - Plugin to apply if condition is true
 * @returns Conditional plugin
 *
 * @example
 * ```ts
 * const plugins = [
 *   asaasPlugin({ ... }),
 *   conditionalPlugin(
 *     process.env.NODE_ENV === 'development',
 *     devToolsPlugin(),
 *   ),
 * ]
 * ```
 */
export function conditionalPlugin(condition: boolean, plugin: Plugin): Plugin {
  return async (config) => {
    if (condition) {
      return plugin(config)
    }
    return config
  }
}

/**
 * Create a plugin that selects from multiple plugins based on environment.
 *
 * @param plugins - Map of environment to plugin
 * @param fallback - Fallback plugin if environment doesn't match
 * @returns Environment-aware plugin
 *
 * @example
 * ```ts
 * const envPlugin = envBasedPlugin({
 *   development: devPlugin(),
 *   production: prodPlugin(),
 *   test: testPlugin(),
 * })
 * ```
 */
export function envBasedPlugin(
  plugins: Partial<Record<'development' | 'production' | 'test', Plugin>>,
  fallback?: Plugin,
): Plugin {
  return async (config) => {
    const env = process.env.NODE_ENV as 'development' | 'production' | 'test'
    const plugin = plugins[env] || fallback

    if (plugin) {
      return plugin(config)
    }

    return config
  }
}

// ============================================================================
// Configuration Factory Helpers
// ============================================================================

/**
 * Create a reusable configuration factory.
 *
 * @param baseOptions - Base options for the factory
 * @returns Factory function that merges base with provided options
 *
 * @example
 * ```ts
 * // Define a company-wide base configuration
 * const companyAsaas = createConfigFactory({
 *   licenseKey: process.env.COMPANY_LICENSE,
 *   roles: { employee: 'Employee', manager: 'Manager' },
 *   modules: { analytics: true },
 * })
 *
 * // Use in different projects
 * const projectAOptions = companyAsaas({
 *   modules: { payments: { stripe: true } },
 * })
 *
 * const projectBOptions = companyAsaas({
 *   modules: { reservations: true },
 * })
 * ```
 */
export function createConfigFactory<T extends Record<string, unknown>>(
  baseOptions: T,
): (overrides?: DeepPartial<T>) => T {
  return (overrides) => {
    if (!overrides) return { ...baseOptions }
    return deepMergeOptions(baseOptions, overrides)
  }
}

/**
 * Create a feature flag based configuration helper.
 *
 * @param features - Map of feature names to options
 * @returns Function that builds options from enabled features
 *
 * @example
 * ```ts
 * const features = defineFeatures({
 *   payments: {
 *     modules: { payments: { stripe: true } },
 *   },
 *   analytics: {
 *     modules: { analytics: { trackPageViews: true } },
 *   },
 *   reservations: {
 *     modules: { reservations: true },
 *     roles: { receptionist: 'Receptionist' },
 *   },
 * })
 *
 * const options = features.enable('payments', 'analytics')
 * ```
 */
export function defineFeatures<T extends Record<string, unknown>>(
  features: Record<string, DeepPartial<T>>,
): {
  enable: (...featureNames: string[]) => T
  features: string[]
  get: (name: string) => DeepPartial<T> | undefined
} {
  return {
    enable: (...featureNames: string[]): T => {
      let result = {} as T

      for (const name of featureNames) {
        const feature = features[name]
        if (feature) {
          result = deepMergeOptions(result, feature)
        } else {
          console.warn(
            `Feature "${name}" not found. Available: ${Object.keys(features).join(', ')}`,
          )
        }
      }

      return result
    },

    features: Object.keys(features),

    get: (name: string) => features[name],
  }
}

// ============================================================================
// Validation Helpers
// ============================================================================

/**
 * Create an options validator function.
 *
 * @param schema - Validation schema (can be Zod, Joi, or custom)
 * @returns Validator function
 *
 * @example
 * ```ts
 * import { z } from 'zod'
 *
 * const validateOptions = createValidator(
 *   z.object({
 *     licenseKey: z.string().min(1),
 *     modules: z.object({}).optional(),
 *   })
 * )
 *
 * const options = validateOptions({ licenseKey: 'xxx' })
 * ```
 */
export function createValidator<T>(
  schema:
    { parse: (data: unknown) => T } | { validate: (data: unknown) => { value: T; error?: Error } },
): (options: unknown) => T {
  return (options: unknown): T => {
    if ('parse' in schema) {
      // Zod-style
      return schema.parse(options)
    } else {
      // Joi-style
      const result = schema.validate(options)
      if (result.error) {
        throw result.error
      }
      return result.value
    }
  }
}

// ============================================================================
// Export Type Helpers
// ============================================================================

/**
 * Extract the options type from a plugin function.
 */
export type PluginOptions<P extends (options: any) => Plugin> = P extends (
  options: infer O,
) => Plugin
  ? O
  : never

/**
 * Make specific keys of a type required.
 */
export type RequireKeys<T, K extends keyof T> = T & Required<Pick<T, K>>

/**
 * Make specific keys of a type optional.
 */
export type OptionalKeys<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>
