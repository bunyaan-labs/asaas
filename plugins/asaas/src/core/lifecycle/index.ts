/**
 * @bunyaan/asaas — Plugin Lifecycle Hooks
 *
 * A system for hooking into plugin initialization phases.
 * Allows developers to customize behavior at key points during setup.
 *
 * @example
 * ```ts
 * asaasPlugin({
 *   hooks: {
 *     onInit: async (context) => {
 *       console.log('Plugin initializing...')
 *     },
 *     beforeConfig: async (config, context) => {
 *       // Modify config before processing
 *       return config
 *     },
 *     afterConfig: async (config, context) => {
 *       // Access final config
 *       console.log('Collections:', config.collections?.length)
 *     },
 *     onReady: async (context) => {
 *       console.log('Plugin ready!')
 *     },
 *   },
 * })
 * ```
 */

import type { Config } from 'payload'

// ============================================================================
// Types
// ============================================================================

/**
 * Context passed to lifecycle hooks with useful information.
 */
export interface LifecycleContext {
  /** The plugin options passed to asaasPlugin() */
  options: Record<string, unknown>
  /** Current environment (development/production/test) */
  environment: 'development' | 'production' | 'test'
  /** Plugin version */
  version: string
  /** Timestamp when plugin initialization started */
  startTime: number
  /** Custom data storage for passing between hooks */
  data: Map<string, unknown>
}

/**
 * Hook called at the very start of plugin initialization.
 * Use for early setup, logging, or async resource initialization.
 */
export type OnInitHook = (context: LifecycleContext) => void | Promise<void>

/**
 * Hook called before the config is processed.
 * Can modify the incoming Payload config before asaas processes it.
 * Return the modified config or void to keep original.
 */
export type BeforeConfigHook = (
  config: Config,
  context: LifecycleContext,
) => Config | Promise<Config> | void | Promise<void>

/**
 * Hook called after the config has been fully processed.
 * Receives the final config with all asaas modifications applied.
 * Can make final adjustments before returning to Payload.
 */
export type AfterConfigHook = (
  config: Config,
  context: LifecycleContext,
) => Config | Promise<Config> | void | Promise<void>

/**
 * Hook called when the plugin is fully initialized and ready.
 * Use for post-initialization tasks, health checks, or notifications.
 */
export type OnReadyHook = (context: LifecycleContext) => void | Promise<void>

/**
 * Hook called when an error occurs during plugin initialization.
 * Can be used for error reporting, cleanup, or fallback behavior.
 */
export type OnErrorHook = (
  error: Error,
  phase: LifecyclePhase,
  context: LifecycleContext,
) => void | Promise<void>

/**
 * All available lifecycle hooks.
 */
export interface LifecycleHooks {
  /** Called at the very start of plugin initialization */
  onInit?: OnInitHook
  /** Called before processing the Payload config */
  beforeConfig?: BeforeConfigHook
  /** Called after the config is fully processed */
  afterConfig?: AfterConfigHook
  /** Called when the plugin is fully ready */
  onReady?: OnReadyHook
  /** Called when an error occurs during initialization */
  onError?: OnErrorHook
}

/**
 * Lifecycle phases for tracking and error reporting.
 */
export type LifecyclePhase = 'init' | 'beforeConfig' | 'processing' | 'afterConfig' | 'ready'

// ============================================================================
// Lifecycle Manager
// ============================================================================

/**
 * Manages the plugin lifecycle and executes hooks.
 */
export class LifecycleManager {
  private hooks: LifecycleHooks = {}
  private context: LifecycleContext
  private currentPhase: LifecyclePhase = 'init'
  private initialized = false

  constructor(options: Record<string, unknown>) {
    this.context = {
      options,
      environment: this.detectEnvironment(),
      version: '1.0.0', // TODO: Read from package.json
      startTime: Date.now(),
      data: new Map(),
    }
  }

  /**
   * Detect the current environment.
   */
  private detectEnvironment(): 'development' | 'production' | 'test' {
    if (process.env.NODE_ENV === 'test') return 'test'
    if (process.env.NODE_ENV === 'production') return 'production'
    return 'development'
  }

  /**
   * Register lifecycle hooks.
   */
  registerHooks(hooks: LifecycleHooks): void {
    this.hooks = { ...this.hooks, ...hooks }
  }

  /**
   * Get the current lifecycle context.
   */
  getContext(): LifecycleContext {
    return this.context
  }

  /**
   * Get the current lifecycle phase.
   */
  getPhase(): LifecyclePhase {
    return this.currentPhase
  }

  /**
   * Get elapsed time since initialization started.
   */
  getElapsedTime(): number {
    return Date.now() - this.context.startTime
  }

  /**
   * Store custom data in the lifecycle context.
   */
  setData<T>(key: string, value: T): void {
    this.context.data.set(key, value)
  }

  /**
   * Retrieve custom data from the lifecycle context.
   */
  getData<T>(key: string): T | undefined {
    return this.context.data.get(key) as T | undefined
  }

  /**
   * Execute the onInit hook.
   */
  async executeOnInit(): Promise<void> {
    this.currentPhase = 'init'
    try {
      if (this.hooks.onInit) {
        await this.hooks.onInit(this.context)
      }
    } catch (error) {
      await this.handleError(error as Error)
      throw error
    }
  }

  /**
   * Execute the beforeConfig hook.
   * Returns the potentially modified config.
   */
  async executeBeforeConfig(config: Config): Promise<Config> {
    this.currentPhase = 'beforeConfig'
    try {
      if (this.hooks.beforeConfig) {
        const result = await this.hooks.beforeConfig(config, this.context)
        return result || config
      }
      return config
    } catch (error) {
      await this.handleError(error as Error)
      throw error
    }
  }

  /**
   * Mark the processing phase as active.
   */
  enterProcessingPhase(): void {
    this.currentPhase = 'processing'
  }

  /**
   * Execute the afterConfig hook.
   * Returns the potentially modified config.
   */
  async executeAfterConfig(config: Config): Promise<Config> {
    this.currentPhase = 'afterConfig'
    try {
      if (this.hooks.afterConfig) {
        const result = await this.hooks.afterConfig(config, this.context)
        return result || config
      }
      return config
    } catch (error) {
      await this.handleError(error as Error)
      throw error
    }
  }

  /**
   * Execute the onReady hook.
   */
  async executeOnReady(): Promise<void> {
    this.currentPhase = 'ready'
    this.initialized = true
    try {
      if (this.hooks.onReady) {
        await this.hooks.onReady(this.context)
      }
    } catch (error) {
      await this.handleError(error as Error)
      // Don't throw on ready hook errors - plugin is already initialized
      console.error('[asaas] Error in onReady hook:', error)
    }
  }

  /**
   * Handle errors during lifecycle execution.
   */
  private async handleError(error: Error): Promise<void> {
    if (this.hooks.onError) {
      try {
        await this.hooks.onError(error, this.currentPhase, this.context)
      } catch (hookError) {
        // Don't let error hook errors mask the original error
        console.error('[asaas] Error in onError hook:', hookError)
      }
    }
  }

  /**
   * Check if the plugin has been fully initialized.
   */
  isInitialized(): boolean {
    return this.initialized
  }
}

// ============================================================================
// Global Lifecycle Instance
// ============================================================================

let globalLifecycleManager: LifecycleManager | null = null

/**
 * Get or create the global lifecycle manager.
 */
export function getLifecycleManager(options?: Record<string, unknown>): LifecycleManager {
  if (!globalLifecycleManager && options) {
    globalLifecycleManager = new LifecycleManager(options)
  }
  if (!globalLifecycleManager) {
    throw new Error('[asaas] LifecycleManager not initialized. This is an internal error.')
  }
  return globalLifecycleManager
}

/**
 * Reset the global lifecycle manager (primarily for testing).
 */
export function resetLifecycleManager(): void {
  globalLifecycleManager = null
}

// ============================================================================
// Hook Composition Utilities
// ============================================================================

/**
 * Compose multiple hooks of the same type into a single hook.
 * Hooks are executed in order.
 *
 * @example
 * ```ts
 * const combinedOnInit = composeHooks(
 *   async (ctx) => console.log('First'),
 *   async (ctx) => console.log('Second'),
 * )
 * ```
 */
export function composeHooks<T extends (...args: any[]) => any>(...hooks: (T | undefined)[]): T {
  return (async (...args: Parameters<T>) => {
    let result: ReturnType<T> | undefined
    for (const hook of hooks) {
      if (hook) {
        result = await hook(...args)
      }
    }
    return result
  }) as T
}

/**
 * Create a hook that only runs in specific environments.
 *
 * @example
 * ```ts
 * const devOnlyHook = envHook('development', async (ctx) => {
 *   console.log('Development mode active')
 * })
 * ```
 */
export function envHook<T extends (context: LifecycleContext, ...args: any[]) => any>(
  env: 'development' | 'production' | 'test' | Array<'development' | 'production' | 'test'>,
  hook: T,
): T {
  const envArray = Array.isArray(env) ? env : [env]
  return ((context: LifecycleContext, ...args: any[]) => {
    if (envArray.includes(context.environment)) {
      return hook(context, ...args)
    }
  }) as T
}

/**
 * Create a hook that measures and logs execution time.
 *
 * @example
 * ```ts
 * const timedHook = withTiming('Database setup', async (ctx) => {
 *   await setupDatabase()
 * })
 * ```
 */
export function withTiming<T extends (...args: any[]) => any>(label: string, hook: T): T {
  return (async (...args: Parameters<T>) => {
    const start = performance.now()
    try {
      return await hook(...args)
    } finally {
      const elapsed = performance.now() - start
      console.log(`[asaas] ${label}: ${elapsed.toFixed(2)}ms`)
    }
  }) as T
}

/**
 * Create a hook that only runs once (subsequent calls are no-ops).
 */
export function once<T extends (...args: any[]) => any>(hook: T): T {
  let hasRun = false
  let cachedResult: ReturnType<T>

  return (async (...args: Parameters<T>) => {
    if (!hasRun) {
      hasRun = true
      cachedResult = await hook(...args)
    }
    return cachedResult
  }) as T
}

// ============================================================================
// Exports
// ============================================================================
// Types are already exported inline above
