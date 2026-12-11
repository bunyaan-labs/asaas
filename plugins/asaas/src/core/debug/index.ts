/**
 * @bunyaan/asaas — Debug Mode & Logging
 *
 * A structured logging and debugging system for the Asaas plugin.
 * Provides detailed insights into plugin initialization, configuration,
 * and runtime operations when debug mode is enabled.
 *
 * @packageDocumentation
 */

// ============================================================================
// Types & Interfaces
// ============================================================================

/**
 * Log levels for controlling output verbosity.
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent'

/**
 * Numeric values for log levels (for comparison).
 */
const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
  silent: 4,
}

/**
 * Log entry structure for structured logging.
 */
export interface LogEntry {
  /** Timestamp of the log entry */
  timestamp: number
  /** Log level */
  level: LogLevel
  /** Log category/namespace */
  category: string
  /** Log message */
  message: string
  /** Additional data/context */
  data?: Record<string, unknown>
  /** Duration if this is a timing log */
  durationMs?: number
  /** Stack trace for errors */
  stack?: string
}

/**
 * Debug mode configuration options.
 */
export interface DebugOptions {
  /** Enable debug mode (default: false, or true if ASAAS_DEBUG env is set) */
  enabled?: boolean
  /** Minimum log level to display (default: 'debug' when enabled) */
  level?: LogLevel
  /** Log categories to include (default: all) */
  include?: string[]
  /** Log categories to exclude */
  exclude?: string[]
  /** Enable performance timing (default: true when debug enabled) */
  timing?: boolean
  /** Custom log handler for integration with external logging services */
  handler?: (entry: LogEntry) => void
  /** Pretty print JSON data (default: true in development) */
  prettyPrint?: boolean
  /** Include timestamps in console output (default: true) */
  timestamps?: boolean
  /** Maximum depth for object logging (default: 3) */
  maxDepth?: number
  /** Truncate long strings at this length (default: 500) */
  maxStringLength?: number
}

/**
 * Debug configuration for the plugin.
 */
export interface DebugConfig {
  options: DebugOptions
  entries: LogEntry[]
  timers: Map<string, number>
}

// ============================================================================
// Color & Formatting Utilities
// ============================================================================

/**
 * ANSI color codes for terminal output.
 */
const COLORS = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  // Foreground colors
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  gray: '\x1b[90m',
} as const

/**
 * Level-specific colors.
 */
const LEVEL_COLORS: Record<LogLevel, string> = {
  debug: COLORS.gray,
  info: COLORS.blue,
  warn: COLORS.yellow,
  error: COLORS.red,
  silent: '',
}

/**
 * Level-specific labels.
 */
const LEVEL_LABELS: Record<LogLevel, string> = {
  debug: 'DEBUG',
  info: 'INFO ',
  warn: 'WARN ',
  error: 'ERROR',
  silent: '',
}

/**
 * Check if colors should be used (not in browser, not disabled).
 */
function supportsColor(): boolean {
  if (typeof window !== 'undefined') return false
  if (process.env.NO_COLOR) return false
  if (process.env.FORCE_COLOR) return true
  return process.stdout?.isTTY ?? false
}

/**
 * Format a value for logging with depth limiting.
 */
function formatValue(value: unknown, depth: number = 0, maxDepth: number = 3): string {
  if (depth > maxDepth) return '[...]'

  if (value === null) return 'null'
  if (value === undefined) return 'undefined'

  if (typeof value === 'string') {
    return value.length > 100 ? `"${value.slice(0, 100)}..."` : `"${value}"`
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }

  if (typeof value === 'function') {
    return `[Function: ${value.name || 'anonymous'}]`
  }

  if (value instanceof Date) {
    return value.toISOString()
  }

  if (value instanceof Error) {
    return `[Error: ${value.message}]`
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return '[]'
    if (depth >= maxDepth) return `[Array(${value.length})]`
    const items = value.slice(0, 5).map((v) => formatValue(v, depth + 1, maxDepth))
    const suffix = value.length > 5 ? `, ... +${value.length - 5} more` : ''
    return `[${items.join(', ')}${suffix}]`
  }

  if (typeof value === 'object') {
    const keys = Object.keys(value as object)
    if (keys.length === 0) return '{}'
    if (depth >= maxDepth) return `{Object(${keys.length} keys)}`
    const entries = keys.slice(0, 5).map((k) => {
      const v = (value as Record<string, unknown>)[k]
      return `${k}: ${formatValue(v, depth + 1, maxDepth)}`
    })
    const suffix = keys.length > 5 ? `, ... +${keys.length - 5} more` : ''
    return `{ ${entries.join(', ')}${suffix} }`
  }

  return String(value)
}

// ============================================================================
// Global Debug State
// ============================================================================

let globalConfig: DebugConfig = {
  options: {
    enabled: false,
    level: 'debug',
    timing: true,
    prettyPrint: process.env.NODE_ENV === 'development',
    timestamps: true,
    maxDepth: 3,
    maxStringLength: 500,
  },
  entries: [],
  timers: new Map(),
}

/**
 * Initialize debug mode from environment or options.
 */
function initFromEnvironment(): void {
  const envDebug = process.env.ASAAS_DEBUG
  const envLevel = process.env.ASAAS_LOG_LEVEL as LogLevel | undefined

  if (envDebug === 'true' || envDebug === '1') {
    globalConfig.options.enabled = true
  }

  if (envLevel && LOG_LEVELS[envLevel] !== undefined) {
    globalConfig.options.level = envLevel
  }
}

// Initialize from environment on module load
initFromEnvironment()

// ============================================================================
// Core Logger Class
// ============================================================================

/**
 * Debug logger for the Asaas plugin.
 *
 * Provides structured logging with categories, timing, and configurable output.
 *
 * @example
 * ```ts
 * // Enable debug mode
 * configureDebug({ enabled: true, level: 'debug' })
 *
 * // Create a logger for a specific category
 * const log = createLogger('payments')
 *
 * // Log messages
 * log.debug('Processing payment', { amount: 100 })
 * log.info('Payment successful', { transactionId: 'tx_123' })
 * log.warn('Retry required', { attempt: 2 })
 * log.error('Payment failed', { error: 'Insufficient funds' })
 *
 * // Timing
 * log.time('payment-processing')
 * // ... do work
 * log.timeEnd('payment-processing')  // Logs: "payment-processing: 123.45ms"
 * ```
 */
export class AsaasLogger {
  private category: string

  constructor(category: string) {
    this.category = category
  }

  /**
   * Check if logging is enabled for a given level.
   */
  private shouldLog(level: LogLevel): boolean {
    if (!globalConfig.options.enabled) return false
    if (level === 'silent') return false

    const currentLevel = LOG_LEVELS[globalConfig.options.level || 'debug']
    const messageLevel = LOG_LEVELS[level]

    if (messageLevel < currentLevel) return false

    // Check include/exclude filters
    const { include, exclude } = globalConfig.options
    if (include?.length && !include.some((p) => this.category.startsWith(p))) {
      return false
    }
    if (exclude?.some((p) => this.category.startsWith(p))) {
      return false
    }

    return true
  }

  /**
   * Create and emit a log entry.
   */
  private emit(level: LogLevel, message: string, data?: Record<string, unknown>): void {
    if (!this.shouldLog(level)) return

    const entry: LogEntry = {
      timestamp: Date.now(),
      level,
      category: this.category,
      message,
      data,
    }

    // Store entry
    globalConfig.entries.push(entry)

    // Keep entries bounded
    if (globalConfig.entries.length > 1000) {
      globalConfig.entries = globalConfig.entries.slice(-500)
    }

    // Call custom handler if provided
    if (globalConfig.options.handler) {
      globalConfig.options.handler(entry)
      return
    }

    // Default console output
    this.consoleOutput(entry)
  }

  /**
   * Output entry to console with formatting.
   */
  private consoleOutput(entry: LogEntry): void {
    const useColors = supportsColor()
    const { timestamps, prettyPrint, maxDepth } = globalConfig.options

    // Build prefix
    let prefix = ''
    if (timestamps) {
      const time = new Date(entry.timestamp).toISOString().slice(11, 23)
      prefix += useColors ? `${COLORS.dim}${time}${COLORS.reset} ` : `${time} `
    }

    // Level badge
    const levelLabel = LEVEL_LABELS[entry.level]
    if (useColors) {
      prefix += `${LEVEL_COLORS[entry.level]}[${levelLabel}]${COLORS.reset} `
    } else {
      prefix += `[${levelLabel}] `
    }

    // Category
    if (useColors) {
      prefix += `${COLORS.cyan}[asaas:${entry.category}]${COLORS.reset} `
    } else {
      prefix += `[asaas:${entry.category}] `
    }

    // Message
    let output = prefix + entry.message

    // Duration
    if (entry.durationMs !== undefined) {
      const durationStr = `${entry.durationMs.toFixed(2)}ms`
      output += useColors ? ` ${COLORS.dim}(${durationStr})${COLORS.reset}` : ` (${durationStr})`
    }

    // Data
    if (entry.data && Object.keys(entry.data).length > 0) {
      if (prettyPrint) {
        output += '\n' + formatValue(entry.data, 0, maxDepth || 3)
      } else {
        output += ' ' + formatValue(entry.data, 0, maxDepth || 3)
      }
    }

    // Output to appropriate console method
    switch (entry.level) {
      case 'error':
        console.error(output)
        if (entry.stack) console.error(entry.stack)
        break
      case 'warn':
        console.warn(output)
        break
      case 'info':
        console.info(output)
        break
      default:
        console.log(output)
    }
  }

  /**
   * Log a debug message.
   */
  debug(message: string, data?: Record<string, unknown>): void {
    this.emit('debug', message, data)
  }

  /**
   * Log an info message.
   */
  info(message: string, data?: Record<string, unknown>): void {
    this.emit('info', message, data)
  }

  /**
   * Log a warning message.
   */
  warn(message: string, data?: Record<string, unknown>): void {
    this.emit('warn', message, data)
  }

  /**
   * Log an error message.
   */
  error(message: string, error?: Error | Record<string, unknown>): void {
    let data: Record<string, unknown> | undefined
    let stack: string | undefined

    if (error instanceof Error) {
      data = { errorMessage: error.message, errorName: error.name }
      stack = error.stack
    } else {
      data = error
    }

    const entry: LogEntry = {
      timestamp: Date.now(),
      level: 'error',
      category: this.category,
      message,
      data,
      stack,
    }

    if (!this.shouldLog('error')) return

    globalConfig.entries.push(entry)

    if (globalConfig.options.handler) {
      globalConfig.options.handler(entry)
      return
    }

    this.consoleOutput(entry)
  }

  /**
   * Start a timer for performance measurement.
   */
  time(label: string): void {
    if (!globalConfig.options.enabled || !globalConfig.options.timing) return
    const key = `${this.category}:${label}`
    globalConfig.timers.set(key, performance.now())
  }

  /**
   * End a timer and log the duration.
   */
  timeEnd(label: string): number | undefined {
    if (!globalConfig.options.enabled || !globalConfig.options.timing) return undefined

    const key = `${this.category}:${label}`
    const start = globalConfig.timers.get(key)

    if (start === undefined) {
      this.warn(`Timer "${label}" does not exist`)
      return undefined
    }

    globalConfig.timers.delete(key)
    const duration = performance.now() - start

    const entry: LogEntry = {
      timestamp: Date.now(),
      level: 'debug',
      category: this.category,
      message: label,
      durationMs: duration,
    }

    if (this.shouldLog('debug')) {
      globalConfig.entries.push(entry)

      if (globalConfig.options.handler) {
        globalConfig.options.handler(entry)
      } else {
        this.consoleOutput(entry)
      }
    }

    return duration
  }

  /**
   * Log with automatic timing (wraps an async operation).
   */
  async timed<T>(label: string, operation: () => Promise<T>): Promise<T> {
    this.time(label)
    try {
      const result = await operation()
      this.timeEnd(label)
      return result
    } catch (error) {
      this.timeEnd(label)
      throw error
    }
  }

  /**
   * Create a child logger with a sub-category.
   */
  child(subCategory: string): AsaasLogger {
    return new AsaasLogger(`${this.category}:${subCategory}`)
  }

  /**
   * Log a group of related messages.
   */
  group(label: string, fn: () => void): void {
    if (!this.shouldLog('debug')) return
    console.group(`[asaas:${this.category}] ${label}`)
    try {
      fn()
    } finally {
      console.groupEnd()
    }
  }

  /**
   * Log a table of data.
   */
  table(data: Record<string, unknown>[] | Record<string, unknown>, columns?: string[]): void {
    if (!this.shouldLog('debug')) return
    console.log(`[asaas:${this.category}]`)
    console.table(data, columns)
  }
}

// ============================================================================
// Logger Factory & Configuration
// ============================================================================

/** Cache of created loggers */
const loggers = new Map<string, AsaasLogger>()

/**
 * Create or get a logger for a specific category.
 *
 * @param category - The log category/namespace
 * @returns A logger instance for the category
 *
 * @example
 * ```ts
 * const log = createLogger('payments')
 * log.info('Payment received', { amount: 100, currency: 'USD' })
 *
 * // Child logger
 * const stripeLog = log.child('stripe')
 * stripeLog.debug('Creating payment intent')
 * ```
 */
export function createLogger(category: string): AsaasLogger {
  let logger = loggers.get(category)
  if (!logger) {
    logger = new AsaasLogger(category)
    loggers.set(category, logger)
  }
  return logger
}

/**
 * Configure debug mode settings.
 *
 * @param options - Debug configuration options
 *
 * @example
 * ```ts
 * // Enable debug mode with custom settings
 * configureDebug({
 *   enabled: true,
 *   level: 'info',
 *   include: ['payments', 'auth'],  // Only log these categories
 *   timing: true,
 * })
 *
 * // Disable debug mode
 * configureDebug({ enabled: false })
 *
 * // Custom log handler for external logging service
 * configureDebug({
 *   enabled: true,
 *   handler: (entry) => {
 *     // Send to external service
 *     logService.log(entry)
 *   },
 * })
 * ```
 */
export function configureDebug(options: DebugOptions): void {
  globalConfig.options = {
    ...globalConfig.options,
    ...options,
  }
}

/**
 * Get the current debug configuration.
 */
export function getDebugConfig(): Readonly<DebugConfig> {
  return {
    options: { ...globalConfig.options },
    entries: [...globalConfig.entries],
    timers: new Map(globalConfig.timers),
  }
}

/**
 * Check if debug mode is enabled.
 */
export function isDebugEnabled(): boolean {
  return globalConfig.options.enabled ?? false
}

/**
 * Get all logged entries (for diagnostics).
 */
export function getLogEntries(): readonly LogEntry[] {
  return globalConfig.entries
}

/**
 * Clear all logged entries.
 */
export function clearLogEntries(): void {
  globalConfig.entries = []
}

/**
 * Export log entries as JSON (for bug reports).
 */
export function exportLogs(): string {
  return JSON.stringify(
    {
      timestamp: new Date().toISOString(),
      config: {
        enabled: globalConfig.options.enabled,
        level: globalConfig.options.level,
      },
      entries: globalConfig.entries.map((e) => ({
        ...e,
        timestamp: new Date(e.timestamp).toISOString(),
      })),
    },
    null,
    2,
  )
}

// ============================================================================
// Pre-configured Loggers for Internal Use
// ============================================================================

/**
 * Core plugin logger.
 */
export const coreLogger = createLogger('core')

/**
 * Configuration logger.
 */
export const configLogger = createLogger('config')

/**
 * Authentication logger.
 */
export const authLogger = createLogger('auth')

/**
 * Payments logger.
 */
export const paymentsLogger = createLogger('payments')

/**
 * License logger.
 */
export const licenseLogger = createLogger('license')

/**
 * Rate limiting logger.
 */
export const rateLimitLogger = createLogger('rateLimit')

/**
 * Lifecycle logger.
 */
export const lifecycleLogger = createLogger('lifecycle')

// ============================================================================
// Debug Utilities
// ============================================================================

/**
 * Log a summary of plugin configuration (without sensitive data).
 */
export function logConfigSummary(options: Record<string, unknown>): void {
  const log = configLogger

  if (!isDebugEnabled()) return

  log.info('Plugin configuration loaded')

  // Log enabled modules
  const modules = options.modules as Record<string, unknown> | undefined
  if (modules) {
    const enabledModules = Object.entries(modules)
      .filter(([_, v]) => v === true || (typeof v === 'object' && v !== null))
      .map(([k]) => k)
    log.debug('Enabled modules', { modules: enabledModules })
  }

  // Log role configuration
  const roles = options.roles
  if (roles) {
    const roleCount = Array.isArray(roles) ? roles.length : Object.keys(roles).length
    log.debug('Role configuration', { count: roleCount })
  }

  // Log security settings (without sensitive values)
  const security = options.security as Record<string, unknown> | undefined
  if (security) {
    log.debug('Security configuration', {
      rateLimit: !!security.rateLimit,
      csrf: !!security.csrf,
    })
  }

  // Log hooks
  const hooks = options.hooks as Record<string, unknown> | undefined
  if (hooks) {
    const configuredHooks = Object.keys(hooks).filter((k) => typeof hooks[k] === 'function')
    log.debug('Configured hooks', { hooks: configuredHooks })
  }
}

/**
 * Log initialization timing breakdown.
 */
export function logInitializationTiming(timings: Record<string, number>): void {
  if (!isDebugEnabled()) return

  const log = lifecycleLogger
  const total = Object.values(timings).reduce((a, b) => a + b, 0)

  log.info(`Initialization complete in ${total.toFixed(2)}ms`)

  log.group('Timing breakdown', () => {
    for (const [phase, duration] of Object.entries(timings)) {
      const percentage = ((duration / total) * 100).toFixed(1)
      log.debug(`${phase}: ${duration.toFixed(2)}ms (${percentage}%)`)
    }
  })
}

/**
 * Create a debug panel data structure for admin UI.
 */
export function getDebugPanelData(): {
  enabled: boolean
  level: LogLevel
  entries: LogEntry[]
  stats: {
    totalLogs: number
    byLevel: Record<LogLevel, number>
    byCategory: Record<string, number>
  }
} {
  const entries = globalConfig.entries
  const byLevel: Record<LogLevel, number> = {
    debug: 0,
    info: 0,
    warn: 0,
    error: 0,
    silent: 0,
  }
  const byCategory: Record<string, number> = {}

  for (const entry of entries) {
    byLevel[entry.level]++
    byCategory[entry.category] = (byCategory[entry.category] || 0) + 1
  }

  return {
    enabled: globalConfig.options.enabled ?? false,
    level: globalConfig.options.level ?? 'debug',
    entries: entries.slice(-100), // Last 100 entries
    stats: {
      totalLogs: entries.length,
      byLevel,
      byCategory,
    },
  }
}

// ============================================================================
// Debugging Decorators/Helpers
// ============================================================================

/**
 * Wrap a function with debug logging.
 *
 * @example
 * ```ts
 * const processPayment = withDebugLogging(
 *   'payments',
 *   'processPayment',
 *   async (amount: number) => {
 *     // ... implementation
 *   }
 * )
 * ```
 */
export function withDebugLogging<TArgs extends unknown[], TResult>(
  category: string,
  name: string,
  fn: (...args: TArgs) => Promise<TResult>,
): (...args: TArgs) => Promise<TResult> {
  const log = createLogger(category)

  return async (...args: TArgs): Promise<TResult> => {
    if (!isDebugEnabled()) {
      return fn(...args)
    }

    log.debug(`${name} called`, { args: args.map((a) => formatValue(a, 0, 2)) })
    log.time(name)

    try {
      const result = await fn(...args)
      log.timeEnd(name)
      log.debug(`${name} completed`, { result: formatValue(result, 0, 2) })
      return result
    } catch (error) {
      log.timeEnd(name)
      log.error(`${name} failed`, error instanceof Error ? error : { error })
      throw error
    }
  }
}

/**
 * Assert a condition in debug mode (no-op in production).
 */
export function debugAssert(
  condition: boolean,
  message: string,
  data?: Record<string, unknown>,
): void {
  if (!isDebugEnabled()) return

  if (!condition) {
    const log = createLogger('assert')
    log.error(`Assertion failed: ${message}`, data)

    if (process.env.NODE_ENV === 'development') {
      throw new Error(`Assertion failed: ${message}`)
    }
  }
}
