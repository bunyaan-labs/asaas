import type { Config, Payload } from 'payload'
import type { AISignalDefinition } from './defineSignal'

/**
 * Appends extra signals to config.custom.aiSignals so that companion plugins can
 * register domain signals without a hard dependency on @bunyaan/payload-ai.
 *
 * Usage in a companion plugin:
 * ```ts
 * export const ecommercePlugin = (config: Config): Config => {
 *   return registerAISignals(config, [lowStockSignal, missingImageSignal])
 * }
 * ```
 */
export function registerAISignals(config: Config, signals: AISignalDefinition[]): Config {
  const custom = (config.custom ?? {}) as { aiSignals?: AISignalDefinition[] }
  return {
    ...config,
    custom: {
      ...custom,
      aiSignals: [...(custom.aiSignals ?? []), ...signals],
    },
  }
}

/**
 * Returns the full list of registered AI signals from a live Payload instance.
 */
export function getRegisteredSignals(payload: Payload): AISignalDefinition[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- dynamic Payload spread type
  return ((payload.config.custom as any)?.aiSignals ?? []) as AISignalDefinition[]
}
