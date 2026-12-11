/**
 * @bunyaan/asaas — Typed Server Action Results
 *
 * Provides type-safe result types and helpers for server actions.
 * Uses discriminated unions to ensure proper handling of success/error states.
 *
 * @example
 * ```ts
 * 'use server'
 * import { success, failure, type ActionResult } from '@bunyaan/asaas'
 *
 * export async function createUser(data: UserInput): Promise<ActionResult<User>> {
 *   try {
 *     const user = await db.users.create(data)
 *     return success(user, 'User created successfully')
 *   } catch (error) {
 *     return failure('Failed to create user', { cause: error })
 *   }
 * }
 *
 * // Client-side usage with full type safety:
 * const result = await createUser(input)
 * if (result.success) {
 *   console.log(result.data) // TypeScript knows data exists
 * } else {
 *   console.error(result.error) // TypeScript knows error exists
 * }
 * ```
 */

import { AsaasError, AsaasErrorCodes, type AsaasErrorCode } from '../errors'

// ============================================================================
// Core Result Types
// ============================================================================

/**
 * Base properties shared by all action results.
 */
interface ActionResultBase {
  /** Timestamp when the result was created */
  timestamp: number
  /** Optional request/action identifier for tracing */
  requestId?: string
}

/**
 * Successful action result.
 * @template T - The type of data returned on success
 */
export interface ActionSuccess<T> extends ActionResultBase {
  success: true
  data: T
  message?: string
  /** Additional metadata about the operation */
  meta?: Record<string, unknown>
}

/**
 * Failed action result with error details.
 */
export interface ActionFailure extends ActionResultBase {
  success: false
  error: string
  /** Machine-readable error code for programmatic handling */
  code?: AsaasErrorCode | string
  /** Field-specific errors for form validation */
  fieldErrors?: Record<string, string[]>
  /** Additional error context */
  details?: Record<string, unknown>
}

/**
 * Discriminated union for action results.
 * Enables type-safe handling of success/failure states.
 *
 * @template T - The type of data returned on success
 *
 * @example
 * ```ts
 * function handleResult(result: ActionResult<User>) {
 *   if (result.success) {
 *     // TypeScript knows result.data is User
 *     console.log(result.data.name)
 *   } else {
 *     // TypeScript knows result.error exists
 *     console.error(result.error)
 *   }
 * }
 * ```
 */
export type ActionResult<T> = ActionSuccess<T> | ActionFailure

/**
 * Action result that can also be in a loading/pending state.
 * Useful for client-side state management.
 */
export type ActionResultWithLoading<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T; message?: string }
  | { status: 'error'; error: string; code?: string }

/**
 * Paginated data structure for action results.
 * Use ActionPaginatedData when wrapping paginated data in ActionResult.
 */
export interface ActionPaginatedData<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

/**
 * Action result for paginated data.
 */
export type PaginatedActionResult<T> = ActionResult<ActionPaginatedData<T>>

// ============================================================================
// Result Factory Functions
// ============================================================================

/**
 * Create a successful action result.
 *
 * @param data - The data to return
 * @param message - Optional success message
 * @param meta - Optional metadata
 * @returns A typed success result
 *
 * @example
 * ```ts
 * return success(user, 'User created successfully')
 * return success({ id: 1 }, undefined, { cached: true })
 * ```
 */
export function success<T>(
  data: T,
  message?: string,
  meta?: Record<string, unknown>,
): ActionSuccess<T> {
  return {
    success: true,
    data,
    message,
    meta,
    timestamp: Date.now(),
  }
}

/**
 * Create a failed action result.
 *
 * @param error - Error message or Error object
 * @param options - Additional error options
 * @returns A typed failure result
 *
 * @example
 * ```ts
 * return failure('User not found')
 * return failure('Validation failed', { fieldErrors: { email: ['Invalid email'] } })
 * return failure(new Error('Database error'), { code: 'DB_ERROR' })
 * ```
 */
export function failure(
  error: string | Error,
  options?: {
    code?: AsaasErrorCode | string
    fieldErrors?: Record<string, string[]>
    details?: Record<string, unknown>
    requestId?: string
  },
): ActionFailure {
  const errorMessage = error instanceof Error ? error.message : error
  const errorCode = options?.code || (error instanceof AsaasError ? error.code : undefined)

  return {
    success: false,
    error: errorMessage,
    code: errorCode,
    fieldErrors: options?.fieldErrors,
    details: options?.details,
    requestId: options?.requestId,
    timestamp: Date.now(),
  }
}

/**
 * Create a failure result from validation errors.
 *
 * @param fieldErrors - Object mapping field names to error messages
 * @param message - Optional summary message
 * @returns A typed failure result with field errors
 *
 * @example
 * ```ts
 * return validationFailure({
 *   email: ['Invalid email format'],
 *   password: ['Must be at least 8 characters', 'Must contain a number'],
 * })
 * ```
 */
export function validationFailure(
  fieldErrors: Record<string, string[]>,
  message?: string,
): ActionFailure {
  const errorCount = Object.values(fieldErrors).flat().length
  return failure(message || `Validation failed with ${errorCount} error(s)`, {
    code: AsaasErrorCodes.VALIDATION_FAILED,
    fieldErrors,
  })
}

/**
 * Create a failure result for "not found" scenarios.
 *
 * @param resource - Name of the resource that wasn't found
 * @param identifier - Optional identifier that was searched
 * @returns A typed failure result
 *
 * @example
 * ```ts
 * return notFound('User', userId)
 * return notFound('Product')
 * ```
 */
export function notFound(resource: string, identifier?: string | number): ActionFailure {
  const message = identifier
    ? `${resource} with ID "${identifier}" not found`
    : `${resource} not found`

  return failure(message, { code: AsaasErrorCodes.NOT_FOUND })
}

/**
 * Create a failure result for unauthorized access.
 *
 * @param message - Optional custom message
 * @returns A typed failure result
 *
 * @example
 * ```ts
 * return unauthorized()
 * return unauthorized('Please sign in to continue')
 * ```
 */
export function unauthorized(message?: string): ActionFailure {
  return failure(message || 'Authentication required', {
    code: AsaasErrorCodes.AUTH_UNAUTHORIZED,
  })
}

/**
 * Create a failure result for forbidden access.
 *
 * @param message - Optional custom message
 * @returns A typed failure result
 *
 * @example
 * ```ts
 * return forbidden()
 * return forbidden('You do not have permission to delete this resource')
 * ```
 */
export function forbidden(message?: string): ActionFailure {
  return failure(message || 'You do not have permission to perform this action', {
    code: AsaasErrorCodes.AUTH_FORBIDDEN,
  })
}

/**
 * Create a failure result for rate limiting.
 *
 * @param retryAfter - Seconds until the user can retry
 * @returns A typed failure result
 */
export function rateLimited(retryAfter?: number): ActionFailure {
  const message = retryAfter
    ? `Too many requests. Please try again in ${retryAfter} seconds.`
    : 'Too many requests. Please try again later.'

  return failure(message, {
    code: AsaasErrorCodes.RATE_LIMIT_EXCEEDED,
    details: retryAfter ? { retryAfter } : undefined,
  })
}

// ============================================================================
// Result Transformation Utilities
// ============================================================================

/**
 * Map the data of a successful result.
 *
 * @param result - The action result to map
 * @param fn - Transformation function
 * @returns A new result with transformed data
 *
 * @example
 * ```ts
 * const userResult = await getUser(id)
 * const nameResult = mapResult(userResult, user => user.name)
 * ```
 */
export function mapResult<T, U>(result: ActionResult<T>, fn: (data: T) => U): ActionResult<U> {
  if (result.success) {
    return {
      ...result,
      data: fn(result.data),
    }
  }
  return result
}

/**
 * Async version of mapResult.
 */
export async function mapResultAsync<T, U>(
  result: ActionResult<T>,
  fn: (data: T) => Promise<U>,
): Promise<ActionResult<U>> {
  if (result.success) {
    return {
      ...result,
      data: await fn(result.data),
    }
  }
  return result
}

/**
 * Chain multiple action results together.
 * If any result fails, the chain short-circuits.
 *
 * @example
 * ```ts
 * const result = await chainResults(
 *   () => validateInput(data),
 *   () => checkPermissions(userId),
 *   () => createResource(data),
 * )
 * ```
 */
export async function chainResults<T>(
  ...actions: Array<() => Promise<ActionResult<unknown>>>
): Promise<ActionResult<T>> {
  let lastResult: ActionResult<unknown> | undefined

  for (const action of actions) {
    lastResult = await action()
    if (!lastResult.success) {
      return lastResult as ActionFailure
    }
  }

  return lastResult as ActionResult<T>
}

/**
 * Combine multiple independent action results.
 * Returns success only if all results succeed.
 *
 * @example
 * ```ts
 * const [userResult, settingsResult] = await Promise.all([
 *   getUser(id),
 *   getSettings(id),
 * ])
 * const combined = combineResults({ user: userResult, settings: settingsResult })
 * if (combined.success) {
 *   console.log(combined.data.user, combined.data.settings)
 * }
 * ```
 */
export function combineResults<T extends Record<string, ActionResult<unknown>>>(
  results: T,
): ActionResult<{ [K in keyof T]: T[K] extends ActionResult<infer U> ? U : never }> {
  const entries = Object.entries(results)
  const failures = entries.filter(([, r]) => !r.success)

  if (failures.length > 0) {
    const firstFailure = failures[0][1] as ActionFailure
    return {
      ...firstFailure,
      error: `Multiple operations failed: ${failures.map(([k]) => k).join(', ')}`,
      details: {
        failedOperations: failures.map(([k, r]) => ({
          key: k,
          error: (r as ActionFailure).error,
        })),
      },
    }
  }

  const data = Object.fromEntries(
    entries.map(([k, r]) => [k, (r as ActionSuccess<unknown>).data]),
  ) as { [K in keyof T]: T[K] extends ActionResult<infer U> ? U : never }

  return success(data)
}

// ============================================================================
// Error Handling Wrappers
// ============================================================================

/**
 * Wrap an async operation with automatic error handling.
 * Converts exceptions to failure results.
 *
 * @param operation - The async operation to execute
 * @param errorMessage - Optional custom error message on failure
 * @returns An ActionResult wrapping the operation
 *
 * @example
 * ```ts
 * export async function getUser(id: string) {
 *   return tryCatch(
 *     async () => {
 *       const user = await db.users.findUnique({ where: { id } })
 *       if (!user) throw new Error('User not found')
 *       return user
 *     },
 *     'Failed to fetch user'
 *   )
 * }
 * ```
 */
export async function tryCatch<T>(
  operation: () => Promise<T>,
  errorMessage?: string,
): Promise<ActionResult<T>> {
  try {
    const data = await operation()
    return success(data)
  } catch (error) {
    if (error instanceof AsaasError) {
      return failure(error.message, {
        code: error.code,
        details: error.context as Record<string, unknown>,
      })
    }

    const message = errorMessage || (error instanceof Error ? error.message : 'Operation failed')
    return failure(message, {
      details: { originalError: error instanceof Error ? error.message : String(error) },
    })
  }
}

/**
 * Create a wrapped version of an action that handles errors automatically.
 *
 * @example
 * ```ts
 * const safeGetUser = withErrorHandling(async (id: string) => {
 *   const user = await db.users.findUnique({ where: { id } })
 *   if (!user) throw new Error('User not found')
 *   return user
 * })
 *
 * // Returns ActionResult<User> instead of throwing
 * const result = await safeGetUser('123')
 * ```
 */
export function withErrorHandling<TArgs extends unknown[], TResult>(
  action: (...args: TArgs) => Promise<TResult>,
  options?: {
    errorMessage?: string
    logErrors?: boolean
  },
): (...args: TArgs) => Promise<ActionResult<TResult>> {
  return async (...args: TArgs): Promise<ActionResult<TResult>> => {
    try {
      const data = await action(...args)
      return success(data)
    } catch (error) {
      if (options?.logErrors !== false) {
        console.error('[Action Error]', error)
      }

      if (error instanceof AsaasError) {
        return failure(error.message, {
          code: error.code,
          details: error.context as Record<string, unknown>,
        })
      }

      const message =
        options?.errorMessage || (error instanceof Error ? error.message : 'Operation failed')
      return failure(message)
    }
  }
}

// ============================================================================
// Type Guards
// ============================================================================

/**
 * Check if a result is successful.
 */
export function isSuccess<T>(result: ActionResult<T>): result is ActionSuccess<T> {
  return result.success === true
}

/**
 * Check if a result is a failure.
 */
export function isFailure<T>(result: ActionResult<T>): result is ActionFailure {
  return result.success === false
}

/**
 * Check if a failure has a specific error code.
 */
export function hasErrorCode(result: ActionFailure, code: AsaasErrorCode | string): boolean {
  return result.code === code
}

/**
 * Check if a failure has field errors.
 */
export function hasFieldErrors(result: ActionFailure): boolean {
  return !!result.fieldErrors && Object.keys(result.fieldErrors).length > 0
}

// ============================================================================
// Extraction Utilities
// ============================================================================

/**
 * Extract data from a result or throw if failed.
 * Useful when you want to handle errors at a higher level.
 *
 * @example
 * ```ts
 * try {
 *   const user = unwrap(await getUser(id))
 *   console.log(user.name)
 * } catch (error) {
 *   // Handle error
 * }
 * ```
 */
export function unwrap<T>(result: ActionResult<T>): T {
  if (result.success) {
    return result.data
  }
  throw new Error(result.error)
}

/**
 * Extract data from a result or return a default value.
 *
 * @example
 * ```ts
 * const user = unwrapOr(await getUser(id), defaultUser)
 * ```
 */
export function unwrapOr<T>(result: ActionResult<T>, defaultValue: T): T {
  if (result.success) {
    return result.data
  }
  return defaultValue
}

/**
 * Extract data from a result or compute a default value.
 *
 * @example
 * ```ts
 * const user = unwrapOrElse(await getUser(id), () => createDefaultUser())
 * ```
 */
export function unwrapOrElse<T>(result: ActionResult<T>, fn: () => T): T {
  if (result.success) {
    return result.data
  }
  return fn()
}
