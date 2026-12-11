/**
 * @bunyaan/asaas — Custom Error Classes
 *
 * Domain-specific error classes for the Asaas plugin ecosystem.
 * These errors provide clear error codes, contextual information,
 * and improve debugging experience for developers.
 */

/**
 * Error codes for Asaas plugin errors.
 * Each error class has a unique code prefix for easy identification.
 */
export const AsaasErrorCodes = {
  // Configuration errors (1xxx)
  CONFIG_INVALID: 'ASAAS_1001',
  CONFIG_MISSING_REQUIRED: 'ASAAS_1002',
  CONFIG_TYPE_MISMATCH: 'ASAAS_1003',
  CONFIG_INVALID_OPTION: 'ASAAS_1004',
  CONFIG_PLUGIN_CONFLICT: 'ASAAS_1005',

  // Authorization errors (2xxx)
  AUTH_UNAUTHORIZED: 'ASAAS_2001',
  AUTH_FORBIDDEN: 'ASAAS_2002',
  AUTH_SESSION_EXPIRED: 'ASAAS_2003',
  AUTH_INVALID_TOKEN: 'ASAAS_2004',
  AUTH_ROLE_REQUIRED: 'ASAAS_2005',
  AUTH_ADMIN_REQUIRED: 'ASAAS_2006',

  // Validation errors (3xxx)
  VALIDATION_FAILED: 'ASAAS_3001',
  VALIDATION_REQUIRED_FIELD: 'ASAAS_3002',
  VALIDATION_INVALID_FORMAT: 'ASAAS_3003',
  VALIDATION_OUT_OF_RANGE: 'ASAAS_3004',
  VALIDATION_FORBIDDEN_VALUE: 'ASAAS_3005',

  // Payment errors (4xxx)
  PAYMENT_FAILED: 'ASAAS_4001',
  PAYMENT_PROVIDER_ERROR: 'ASAAS_4002',
  PAYMENT_INVALID_AMOUNT: 'ASAAS_4003',
  PAYMENT_REFUND_FAILED: 'ASAAS_4004',
  PAYMENT_WEBHOOK_ERROR: 'ASAAS_4005',
  PAYMENT_NOT_CONFIGURED: 'ASAAS_4006',

  // License errors (5xxx)
  LICENSE_INVALID: 'ASAAS_5001',
  LICENSE_EXPIRED: 'ASAAS_5002',
  LICENSE_DOMAIN_MISMATCH: 'ASAAS_5003',
  LICENSE_FEATURE_LOCKED: 'ASAAS_5004',
  LICENSE_QUOTA_EXCEEDED: 'ASAAS_5005',

  // Rate limiting errors (6xxx)
  RATE_LIMIT_EXCEEDED: 'ASAAS_6001',
  RATE_LIMIT_BLOCKED: 'ASAAS_6002',

  // General errors (9xxx)
  INTERNAL_ERROR: 'ASAAS_9001',
  NOT_FOUND: 'ASAAS_9002',
  SERVICE_UNAVAILABLE: 'ASAAS_9003',
  OPERATION_FAILED: 'ASAAS_9004',
} as const

export type AsaasErrorCode = (typeof AsaasErrorCodes)[keyof typeof AsaasErrorCodes]

/**
 * Additional context that can be attached to any Asaas error.
 */
export interface AsaasErrorContext {
  /** The specific field or parameter that caused the error */
  field?: string
  /** Expected value or type */
  expected?: string | string[]
  /** Received value or type */
  received?: unknown
  /** Additional metadata for debugging */
  metadata?: Record<string, unknown>
  /** Original error if this wraps another error */
  cause?: Error
  /** Suggested fix or next steps */
  suggestion?: string
  /** Documentation URL for more information */
  docsUrl?: string
}

/**
 * Base error class for all Asaas plugin errors.
 *
 * Provides:
 * - Unique error codes for programmatic handling
 * - Contextual information for debugging
 * - Serialization support for logging and API responses
 * - Stack trace preservation
 *
 * @example
 * ```ts
 * throw new AsaasError(
 *   'Operation failed',
 *   AsaasErrorCodes.OPERATION_FAILED,
 *   { metadata: { operationId: '123' } }
 * )
 * ```
 */
export class AsaasError extends Error {
  /** Unique error code for programmatic handling */
  readonly code: AsaasErrorCode

  /** Additional context about the error */
  readonly context: AsaasErrorContext

  /** Timestamp when the error occurred */
  readonly timestamp: number

  /** Whether this error should be reported to error tracking services */
  readonly reportable: boolean

  constructor(
    message: string,
    code: AsaasErrorCode = AsaasErrorCodes.INTERNAL_ERROR,
    context: AsaasErrorContext = {},
    reportable = true,
  ) {
    super(message)

    // Maintains proper stack trace in V8 environments
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor)
    }

    this.name = this.constructor.name
    this.code = code
    this.context = context
    this.timestamp = Date.now()
    this.reportable = reportable

    // Preserve the original error's stack if available
    if (context.cause?.stack) {
      this.stack = `${this.stack}\nCaused by: ${context.cause.stack}`
    }
  }

  /**
   * Serializes the error for logging or API responses.
   */
  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      context: {
        ...this.context,
        cause: this.context.cause?.message,
      },
      timestamp: this.timestamp,
      stack: process.env.NODE_ENV === 'development' ? this.stack : undefined,
    }
  }

  /**
   * Creates a user-friendly error message suitable for display.
   */
  toUserMessage(): string {
    const suggestion = this.context.suggestion ? ` ${this.context.suggestion}` : ''
    return `${this.message}${suggestion}`
  }

  /**
   * Checks if an unknown error is an AsaasError.
   */
  static isAsaasError(error: unknown): error is AsaasError {
    return error instanceof AsaasError
  }

  /**
   * Wraps any error as an AsaasError, preserving the original if it already is one.
   */
  static from(
    error: unknown,
    fallbackCode: AsaasErrorCode = AsaasErrorCodes.INTERNAL_ERROR,
    additionalContext: AsaasErrorContext = {},
  ): AsaasError {
    if (error instanceof AsaasError) {
      return error
    }

    const message = error instanceof Error ? error.message : String(error)
    const cause = error instanceof Error ? error : undefined

    return new AsaasError(message, fallbackCode, { ...additionalContext, cause })
  }
}

/**
 * Error thrown when plugin configuration is invalid.
 *
 * @example
 * ```ts
 * throw new AsaasConfigurationError(
 *   'Invalid isAdmin option: must be a function',
 *   {
 *     field: 'isAdmin',
 *     expected: 'function',
 *     received: typeof options.isAdmin,
 *     suggestion: 'Provide a function that returns boolean, e.g., (user) => user?.role === "admin"'
 *   }
 * )
 * ```
 */
export class AsaasConfigurationError extends AsaasError {
  constructor(
    message: string,
    context: AsaasErrorContext = {},
    code: AsaasErrorCode = AsaasErrorCodes.CONFIG_INVALID,
  ) {
    super(message, code, {
      ...context,
      docsUrl: context.docsUrl || 'https://docs.bunyaan.dev/asaas/configuration',
    })
    this.name = 'AsaasConfigurationError'
  }

  /**
   * Creates an error for a missing required configuration option.
   */
  static missingRequired(field: string, suggestion?: string): AsaasConfigurationError {
    return new AsaasConfigurationError(
      `Missing required configuration: "${field}"`,
      { field, suggestion },
      AsaasErrorCodes.CONFIG_MISSING_REQUIRED,
    )
  }

  /**
   * Creates an error for a type mismatch in configuration.
   */
  static typeMismatch(
    field: string,
    expected: string | string[],
    received: unknown,
  ): AsaasConfigurationError {
    const expectedStr = Array.isArray(expected) ? expected.join(' | ') : expected
    return new AsaasConfigurationError(
      `Invalid type for "${field}": expected ${expectedStr}, received ${typeof received}`,
      { field, expected, received },
      AsaasErrorCodes.CONFIG_TYPE_MISMATCH,
    )
  }

  /**
   * Creates an error for an invalid option value.
   */
  static invalidOption(
    field: string,
    message: string,
    context: Omit<AsaasErrorContext, 'field'> = {},
  ): AsaasConfigurationError {
    return new AsaasConfigurationError(message, { ...context, field }, AsaasErrorCodes.CONFIG_INVALID_OPTION)
  }
}

/**
 * Error thrown when a user lacks required authorization.
 *
 * @example
 * ```ts
 * throw new AsaasAuthorizationError(
 *   'Admin access required to manage payment settings',
 *   { metadata: { requiredRole: 'admin', userRole: user?.role } }
 * )
 * ```
 */
export class AsaasAuthorizationError extends AsaasError {
  constructor(
    message: string,
    context: AsaasErrorContext = {},
    code: AsaasErrorCode = AsaasErrorCodes.AUTH_UNAUTHORIZED,
  ) {
    // Authorization errors are typically not reportable (user error, not system error)
    super(message, code, context, false)
    this.name = 'AsaasAuthorizationError'
  }

  /**
   * Creates an error for unauthenticated access attempts.
   */
  static unauthenticated(resource?: string): AsaasAuthorizationError {
    const msg = resource
      ? `Authentication required to access ${resource}`
      : 'Authentication required'
    return new AsaasAuthorizationError(msg, {
      suggestion: 'Please sign in to continue.',
    })
  }

  /**
   * Creates an error for insufficient role/permissions.
   */
  static forbidden(
    action: string,
    requiredRoles?: string[],
    userRole?: string,
  ): AsaasAuthorizationError {
    const rolesStr = requiredRoles?.join(' or ') || 'elevated privileges'
    return new AsaasAuthorizationError(
      `You do not have permission to ${action}`,
      {
        metadata: { requiredRoles, userRole },
        suggestion: `This action requires ${rolesStr}.`,
      },
      AsaasErrorCodes.AUTH_FORBIDDEN,
    )
  }

  /**
   * Creates an error for expired session.
   */
  static sessionExpired(): AsaasAuthorizationError {
    return new AsaasAuthorizationError(
      'Your session has expired',
      { suggestion: 'Please sign in again to continue.' },
      AsaasErrorCodes.AUTH_SESSION_EXPIRED,
    )
  }

  /**
   * Creates an error for admin-only operations.
   */
  static adminRequired(action: string): AsaasAuthorizationError {
    return new AsaasAuthorizationError(
      `Administrator access required to ${action}`,
      { suggestion: 'Contact your administrator for access.' },
      AsaasErrorCodes.AUTH_ADMIN_REQUIRED,
    )
  }
}

/**
 * Error thrown when input validation fails.
 *
 * @example
 * ```ts
 * throw new AsaasValidationError(
 *   'Invalid email format',
 *   { field: 'email', received: userInput.email }
 * )
 * ```
 */
export class AsaasValidationError extends AsaasError {
  /** Individual field errors when multiple validations fail */
  readonly fieldErrors: Array<{ field: string; message: string }>

  constructor(
    message: string,
    context: AsaasErrorContext = {},
    fieldErrors: Array<{ field: string; message: string }> = [],
    code: AsaasErrorCode = AsaasErrorCodes.VALIDATION_FAILED,
  ) {
    // Validation errors are user errors, not system errors
    super(message, code, context, false)
    this.name = 'AsaasValidationError'
    this.fieldErrors = fieldErrors
  }

  /**
   * Creates an error for a required field that is missing.
   */
  static required(field: string, label?: string): AsaasValidationError {
    const displayName = label || field
    return new AsaasValidationError(
      `${displayName} is required`,
      { field },
      [{ field, message: `${displayName} is required` }],
      AsaasErrorCodes.VALIDATION_REQUIRED_FIELD,
    )
  }

  /**
   * Creates an error for invalid input format.
   */
  static invalidFormat(
    field: string,
    expected: string,
    received?: unknown,
  ): AsaasValidationError {
    return new AsaasValidationError(
      `Invalid format for ${field}: expected ${expected}`,
      { field, expected, received },
      [{ field, message: `Must be a valid ${expected}` }],
      AsaasErrorCodes.VALIDATION_INVALID_FORMAT,
    )
  }

  /**
   * Creates an error for value out of allowed range.
   */
  static outOfRange(
    field: string,
    min?: number,
    max?: number,
    received?: number,
  ): AsaasValidationError {
    const rangeStr =
      min !== undefined && max !== undefined
        ? `between ${min} and ${max}`
        : min !== undefined
          ? `at least ${min}`
          : `at most ${max}`

    return new AsaasValidationError(
      `${field} must be ${rangeStr}`,
      { field, expected: rangeStr, received },
      [{ field, message: `Value must be ${rangeStr}` }],
      AsaasErrorCodes.VALIDATION_OUT_OF_RANGE,
    )
  }

  /**
   * Creates an error for forbidden/reserved values.
   */
  static forbiddenValue(field: string, reason?: string): AsaasValidationError {
    const message = reason || `The provided ${field} is not allowed`
    return new AsaasValidationError(
      message,
      { field },
      [{ field, message }],
      AsaasErrorCodes.VALIDATION_FORBIDDEN_VALUE,
    )
  }

  /**
   * Creates an error from multiple field validation failures.
   */
  static fromFieldErrors(
    fieldErrors: Array<{ field: string; message: string }>,
  ): AsaasValidationError {
    const message =
      fieldErrors.length === 1
        ? fieldErrors[0].message
        : `Validation failed for ${fieldErrors.length} fields`

    return new AsaasValidationError(message, {}, fieldErrors)
  }

  override toJSON(): Record<string, unknown> {
    return {
      ...super.toJSON(),
      fieldErrors: this.fieldErrors,
    }
  }
}

/**
 * Error thrown when a payment operation fails.
 *
 * @example
 * ```ts
 * throw new AsaasPaymentError(
 *   'Payment declined by card issuer',
 *   { metadata: { declineCode: 'insufficient_funds', transactionId } }
 * )
 * ```
 */
export class AsaasPaymentError extends AsaasError {
  /** Payment provider's error code if available */
  readonly providerCode?: string

  /** Whether the payment can be retried */
  readonly retryable: boolean

  constructor(
    message: string,
    context: AsaasErrorContext & { providerCode?: string; retryable?: boolean } = {},
    code: AsaasErrorCode = AsaasErrorCodes.PAYMENT_FAILED,
  ) {
    super(message, code, context, true)
    this.name = 'AsaasPaymentError'
    this.providerCode = context.providerCode
    this.retryable = context.retryable ?? false
  }

  /**
   * Creates an error for payment provider failures.
   */
  static providerError(
    provider: string,
    providerMessage: string,
    providerCode?: string,
    retryable = false,
  ): AsaasPaymentError {
    return new AsaasPaymentError(
      `Payment failed: ${providerMessage}`,
      {
        metadata: { provider },
        providerCode,
        retryable,
        suggestion: retryable ? 'Please try again.' : 'Please use a different payment method.',
      },
      AsaasErrorCodes.PAYMENT_PROVIDER_ERROR,
    )
  }

  /**
   * Creates an error for invalid payment amount.
   */
  static invalidAmount(amount: number, currency: string, reason?: string): AsaasPaymentError {
    return new AsaasPaymentError(
      reason || `Invalid payment amount: ${amount} ${currency}`,
      { metadata: { amount, currency } },
      AsaasErrorCodes.PAYMENT_INVALID_AMOUNT,
    )
  }

  /**
   * Creates an error for unconfigured payment provider.
   */
  static notConfigured(provider: string): AsaasPaymentError {
    return new AsaasPaymentError(
      `Payment provider "${provider}" is not configured`,
      {
        metadata: { provider },
        suggestion: 'Configure payment settings in the admin panel.',
      },
      AsaasErrorCodes.PAYMENT_NOT_CONFIGURED,
    )
  }

  override toJSON(): Record<string, unknown> {
    return {
      ...super.toJSON(),
      providerCode: this.providerCode,
      retryable: this.retryable,
    }
  }
}

/**
 * Error thrown when license validation or enforcement fails.
 *
 * @example
 * ```ts
 * throw new AsaasLicenseError(
 *   'Pro feature requires a valid license',
 *   { metadata: { feature: 'analytics', currentTier: 'free' } }
 * )
 * ```
 */
export class AsaasLicenseError extends AsaasError {
  /** Current license tier */
  readonly currentTier?: string

  /** Required tier for the operation */
  readonly requiredTier?: string

  constructor(
    message: string,
    context: AsaasErrorContext & { currentTier?: string; requiredTier?: string } = {},
    code: AsaasErrorCode = AsaasErrorCodes.LICENSE_INVALID,
  ) {
    super(message, code, {
      ...context,
      docsUrl: context.docsUrl || 'https://bunyaan.dev/pricing',
    })
    this.name = 'AsaasLicenseError'
    this.currentTier = context.currentTier
    this.requiredTier = context.requiredTier
  }

  /**
   * Creates an error for invalid license key.
   */
  static invalid(reason?: string): AsaasLicenseError {
    return new AsaasLicenseError(
      reason || 'Invalid license key',
      { suggestion: 'Please check your license key or contact support.' },
      AsaasErrorCodes.LICENSE_INVALID,
    )
  }

  /**
   * Creates an error for expired license.
   */
  static expired(expiresAt?: Date): AsaasLicenseError {
    const dateStr = expiresAt ? ` on ${expiresAt.toLocaleDateString()}` : ''
    return new AsaasLicenseError(
      `Your license has expired${dateStr}`,
      {
        metadata: { expiresAt: expiresAt?.toISOString() },
        suggestion: 'Please renew your license to continue using premium features.',
      },
      AsaasErrorCodes.LICENSE_EXPIRED,
    )
  }

  /**
   * Creates an error for domain mismatch.
   */
  static domainMismatch(licensedDomain: string, currentDomain: string): AsaasLicenseError {
    return new AsaasLicenseError(
      `License is not valid for this domain`,
      {
        metadata: { licensedDomain, currentDomain },
        suggestion: 'This license is registered for a different domain. Contact support to update your license.',
      },
      AsaasErrorCodes.LICENSE_DOMAIN_MISMATCH,
    )
  }

  /**
   * Creates an error for locked premium feature.
   */
  static featureLocked(
    feature: string,
    currentTier: string,
    requiredTier: string,
  ): AsaasLicenseError {
    return new AsaasLicenseError(
      `The "${feature}" feature requires a ${requiredTier} license`,
      {
        currentTier,
        requiredTier,
        metadata: { feature },
        suggestion: `Upgrade to ${requiredTier} to unlock this feature.`,
      },
      AsaasErrorCodes.LICENSE_FEATURE_LOCKED,
    )
  }

  /**
   * Creates an error for exceeded usage quota.
   */
  static quotaExceeded(
    quotaName: string,
    limit: number,
    current: number,
    currentTier: string,
  ): AsaasLicenseError {
    return new AsaasLicenseError(
      `${quotaName} quota exceeded (${current}/${limit})`,
      {
        currentTier,
        metadata: { quotaName, limit, current },
        suggestion: 'Upgrade your license for higher limits.',
      },
      AsaasErrorCodes.LICENSE_QUOTA_EXCEEDED,
    )
  }

  override toJSON(): Record<string, unknown> {
    return {
      ...super.toJSON(),
      currentTier: this.currentTier,
      requiredTier: this.requiredTier,
    }
  }
}

/**
 * Error thrown when rate limiting is triggered.
 *
 * @example
 * ```ts
 * throw new AsaasRateLimitError(
 *   'Too many requests',
 *   { remaining: 0, resetAt: Date.now() + 60000, limit: 100 }
 * )
 * ```
 */
export class AsaasRateLimitError extends AsaasError {
  /** Number of requests remaining in the current window */
  readonly remaining: number

  /** Unix timestamp when the rate limit resets */
  readonly resetAt: number

  /** Maximum requests allowed per window */
  readonly limit: number

  /** Time window in seconds */
  readonly windowSeconds?: number

  constructor(
    message: string,
    context: AsaasErrorContext & {
      remaining: number
      resetAt: number
      limit: number
      windowSeconds?: number
    },
  ) {
    // Rate limit errors are not reportable (expected behavior)
    super(message, AsaasErrorCodes.RATE_LIMIT_EXCEEDED, context, false)
    this.name = 'AsaasRateLimitError'
    this.remaining = context.remaining
    this.resetAt = context.resetAt
    this.limit = context.limit
    this.windowSeconds = context.windowSeconds
  }

  /**
   * Creates a standard rate limit exceeded error.
   */
  static exceeded(
    limit: number,
    windowSeconds: number,
    resetAt: number,
  ): AsaasRateLimitError {
    const resetDate = new Date(resetAt)
    return new AsaasRateLimitError(
      `Rate limit exceeded. Please try again after ${resetDate.toLocaleTimeString()}.`,
      {
        remaining: 0,
        resetAt,
        limit,
        windowSeconds,
        suggestion: `Maximum ${limit} requests per ${windowSeconds} seconds allowed.`,
      },
    )
  }

  override toJSON(): Record<string, unknown> {
    return {
      ...super.toJSON(),
      remaining: this.remaining,
      resetAt: this.resetAt,
      limit: this.limit,
      windowSeconds: this.windowSeconds,
    }
  }

  /**
   * Returns headers to include in HTTP responses for rate limiting.
   */
  toHeaders(): Record<string, string> {
    return {
      'X-RateLimit-Limit': String(this.limit),
      'X-RateLimit-Remaining': String(this.remaining),
      'X-RateLimit-Reset': String(Math.ceil(this.resetAt / 1000)),
      'Retry-After': String(Math.max(0, Math.ceil((this.resetAt - Date.now()) / 1000))),
    }
  }
}

/**
 * Type guard to check if an error is a specific Asaas error type.
 */
export function isAsaasErrorOfType<T extends AsaasError>(
  error: unknown,
  ErrorClass: new (...args: any[]) => T,
): error is T {
  return error instanceof ErrorClass
}

/**
 * Utility to safely extract error message from any thrown value.
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof AsaasError) {
    return error.toUserMessage()
  }
  if (error instanceof Error) {
    return error.message
  }
  return String(error)
}

/**
 * Utility to wrap async operations with standardized error handling.
 */
export async function withAsaasErrorHandling<T>(
  operation: () => Promise<T>,
  fallbackCode: AsaasErrorCode = AsaasErrorCodes.OPERATION_FAILED,
  context: AsaasErrorContext = {},
): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    throw AsaasError.from(error, fallbackCode, context)
  }
}
