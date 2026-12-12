import type {
  CollectionBeforeValidateHook,
  TextFieldSingleValidation,
  Payload,
  Config,
  SanitizedConfig,
} from 'payload'
import { ValidationError } from 'payload'
import defaultForbiddenList from '../forbiddenUsernames.json' with { type: 'json' }

export interface ForbiddenUsernamesDetailedOption {
  /** Enable or disable forbidden username validation. @default true */
  enabled?: boolean
  /** Additional prohibited usernames to block alongside the defaults */
  extra?: string[]
  /** Alias for `extra` */
  add?: string[]
  /** Alias for `extra` */
  include?: string[]
  /** Usernames to exclude/whitelist from the prohibited list */
  exclude?: string[]
  /** Alias for `exclude` */
  remove?: string[]
  /** Alias for `exclude` */
  whitelist?: string[]
  /** Fully replace the default list with these specified usernames */
  replace?: string[]
  /** Custom error message string (use {username} placeholder) or dynamic message callback */
  message?: string | ((username: string) => string)
}

export type ForbiddenUsernamesOption =
  | boolean
  | string[]
  | Set<string>
  | ((defaults: string[]) => string[] | Set<string>)
  | ForbiddenUsernamesDetailedOption

let runtimeOverrideSet: Set<string> | null = null

/**
 * Resolves a final Set of forbidden usernames by applying developer overrides to the default JSON list.
 */
export function resolveForbiddenUsernames(option?: ForbiddenUsernamesOption): Set<string> {
  if (option === false) {
    return new Set<string>()
  }

  let list = [...defaultForbiddenList]

  if (option) {
    if (typeof option === 'function') {
      const result = option(list)
      list = result instanceof Set ? Array.from(result) : [...result]
    } else if (option instanceof Set) {
      list = Array.from(option)
    } else if (Array.isArray(option)) {
      list = [...option]
    } else if (typeof option === 'object') {
      if (option.enabled === false) {
        return new Set<string>()
      }
      if (Array.isArray(option.replace)) {
        list = [...option.replace]
      }
      const extras = [
        ...(Array.isArray(option.extra) ? option.extra : []),
        ...(Array.isArray(option.add) ? option.add : []),
        ...(Array.isArray(option.include) ? option.include : []),
      ]
      if (extras.length > 0) {
        list = [...list, ...extras]
      }
      const excludes = [
        ...(Array.isArray(option.exclude) ? option.exclude : []),
        ...(Array.isArray(option.remove) ? option.remove : []),
        ...(Array.isArray(option.whitelist) ? option.whitelist : []),
      ]
      if (excludes.length > 0) {
        const excludeSet = new Set(excludes.map((s) => s.toLowerCase().trim()))
        list = list.filter((item) => !excludeSet.has(item.toLowerCase().trim()))
      }
    }
  }

  const normalized = new Set<string>()
  for (const item of list) {
    if (typeof item === 'string') {
      const trimmed = item.trim().toLowerCase()
      if (trimmed) {
        normalized.add(trimmed)
      }
    }
  }

  return normalized
}

/**
 * Global active set of forbidden usernames resolved at plugin initialization.
 */
export let activeForbiddenUsernamesSet: Set<string> = resolveForbiddenUsernames()

export function setActiveForbiddenUsernames(set: Set<string>): void {
  activeForbiddenUsernamesSet = set
}

/**
 * Sets a runtime override Set for forbidden usernames (useful for tests or runtime reconfiguration).
 */
export function setForbiddenUsernamesOverride(option: ForbiddenUsernamesOption): void {
  runtimeOverrideSet = resolveForbiddenUsernames(option)
}

/**
 * Resets any runtime override back to null.
 */
export function resetForbiddenUsernamesOverride(): void {
  runtimeOverrideSet = null
}

/**
 * Retrieve the active forbidden usernames set from a Payload instance, config, or module fallback.
 */
export function getForbiddenUsernames(
  payloadOrConfig?: Payload | Config | SanitizedConfig,
): Set<string> {
  if (runtimeOverrideSet) {
    return runtimeOverrideSet
  }

  if (payloadOrConfig) {
    const custom =
      (payloadOrConfig as any)?.config?.custom || (payloadOrConfig as any)?.custom
    if (custom?.forbiddenUsernames instanceof Set) {
      return custom.forbiddenUsernames
    }
    if (Array.isArray(custom?.forbiddenUsernames)) {
      return new Set(custom.forbiddenUsernames.map((s: string) => s.toLowerCase().trim()))
    }
  }

  return activeForbiddenUsernamesSet
}

/**
 * Checks whether a given candidate username matches the prohibited usernames list.
 * Normalizes input: trims, lowercases, and strips leading '@'.
 */
export function isForbiddenUsername(
  username: unknown,
  customForbiddenSet?: Set<string> | string[],
): boolean {
  if (typeof username !== 'string') return false
  const clean = username.trim().toLowerCase().replace(/^@+/, '')
  if (!clean) return false

  const set =
    runtimeOverrideSet ||
    (customForbiddenSet instanceof Set
      ? customForbiddenSet
      : Array.isArray(customForbiddenSet)
        ? new Set(customForbiddenSet.map((s) => s.trim().toLowerCase()))
        : activeForbiddenUsernamesSet)

  return set.has(clean)
}

/**
 * Validates a username string.
 * Returns `true` if valid, or a descriptive error string if invalid.
 */
export function validateUsername(
  username: unknown,
  customForbiddenSet?: Set<string> | string[],
  customMessage?: string | ((username: string) => string),
): string | true {
  if (typeof username !== 'string' || !username.trim()) {
    return true
  }

  const clean = username.trim()

  if (clean.length < 3) {
    return 'Username must be at least 3 characters long.'
  }

  if (clean.length > 50) {
    return 'Username cannot exceed 50 characters.'
  }

  const validCharsRegex = /^[a-zA-Z0-9._-]+$/
  if (!validCharsRegex.test(clean)) {
    return 'Username can only contain alphanumeric characters, underscores, hyphens, and periods.'
  }

  if (isForbiddenUsername(clean, customForbiddenSet)) {
    if (typeof customMessage === 'function') {
      return customMessage(clean)
    }
    if (typeof customMessage === 'string' && customMessage.trim()) {
      return customMessage.replace('{username}', clean)
    }
    return `The username "${clean}" is reserved for system use and cannot be registered. Please choose another username.`
  }

  return true
}

/**
 * Payload field-level validation function for the `username` field.
 */
export const validateUsernameField: TextFieldSingleValidation = (value, options) => {
  if (!value) return true
  const configuredSet = getForbiddenUsernames(options?.req?.payload)
  const custom =
    (options?.req?.payload as any)?.config?.custom || (options?.req?.payload as any)?.custom
  const customMsg = custom?.forbiddenUsernameMessage
  return validateUsername(value, configuredSet, customMsg)
}

/**
 * Payload collection `beforeValidate` hook that verifies the username is not forbidden.
 * Throws a `ValidationError` (HTTP 400) if the username is prohibited.
 *
 * Runs on both account creation ('create') and when updating an account ('update').
 */
export const validateUsernameHook: CollectionBeforeValidateHook = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  if (!data) return data

  const username = data.username

  if (typeof username === 'string' && username.trim().length > 0) {
    const hasChanged =
      operation === 'create' ||
      !originalDoc ||
      originalDoc.username !== username

    if (hasChanged) {
      const configuredSet = getForbiddenUsernames(req?.payload)
      const custom =
        (req?.payload as any)?.config?.custom || (req?.payload as any)?.custom
      const customMsg = custom?.forbiddenUsernameMessage

      const validationResult = validateUsername(username, configuredSet, customMsg)
      if (validationResult !== true) {
        throw new ValidationError({
          errors: [
            {
              message: validationResult,
              path: 'username',
            },
          ],
        })
      }
    }
  }

  return data
}
