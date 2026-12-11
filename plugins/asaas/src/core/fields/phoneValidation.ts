import {
  parsePhoneNumberFromString,
  isPossiblePhoneNumber,
  isValidPhoneNumber,
  type CountryCode,
  type NumberType,
  type PhoneNumber,
} from 'libphonenumber-js/max'
import { phoneFieldLocales } from './fields.locales'

export type { CountryCode, NumberType }

/**
 * High-level telephone classification filters.
 */
export type PhoneTypeFilter =
  | 'any'
  | 'mobile'
  | 'fixed_line'
  | 'toll_free'
  | 'voip'
  | 'shared_cost'
  | 'uan'
  | 'pager'
  | 'premium_rate'
  | 'personal_number'

export interface ValidatePhoneCustomErrors {
  required?: string
  invalid?: string
  typeNotAllowed?: string
  countryNotAllowed?: string
}

export interface ValidatePhoneOptions {
  /** Whether a non-empty value is mandatory. @default false */
  required?: boolean
  /** Default country code used when parsing local / national numbers. */
  defaultCountry?: CountryCode
  /** Restricts numbers strictly to a single country code. */
  country?: CountryCode
  /** Whitelist of permitted ISO 3166-1 alpha-2 country codes. */
  allowedCountries?: CountryCode[]
  /** Allowed number types (e.g. 'mobile', 'fixed_line', or 'any'). @default 'any' */
  allowedTypes?: PhoneTypeFilter | PhoneTypeFilter[]
  /**
   * If true, validates carrier prefix patterns and exact length via `isValid()`.
   * If false, validates only generic numbering plan possibilities via `isPossible()`.
   * @default true
   */
  strictValidation?: boolean
  /** Custom error message overrides. */
  customErrors?: ValidatePhoneCustomErrors
}

export interface PhoneInfo {
  isValid: boolean
  isPossible: boolean
  country?: CountryCode
  countryCallingCode?: string
  nationalNumber?: string
  type?: NumberType
  isMobile: boolean
  isFixedLine: boolean
  isTollFree: boolean
  e164?: string
  international?: string
  national?: string
  rfc3966?: string
}

/**
 * Checks whether a resolved `libphonenumber-js` number type satisfies the specified filter(s).
 */
export function isPhoneTypeMatching(
  actualType: NumberType | undefined,
  filter: PhoneTypeFilter | PhoneTypeFilter[] | undefined,
): boolean {
  if (!filter || filter === 'any') {
    return true
  }

  const filters = Array.isArray(filter) ? filter : [filter]
  if (filters.includes('any')) {
    return true
  }

  return filters.some((target) => {
    switch (target) {
      case 'mobile':
        // FIXED_LINE_OR_MOBILE covers countries where carrier ranges overlap (e.g. US, Canada)
        return actualType === 'MOBILE' || actualType === 'FIXED_LINE_OR_MOBILE'
      case 'fixed_line':
        return actualType === 'FIXED_LINE' || actualType === 'FIXED_LINE_OR_MOBILE'
      case 'toll_free':
        return actualType === 'TOLL_FREE'
      case 'voip':
        return actualType === 'VOIP'
      case 'shared_cost':
        return actualType === 'SHARED_COST'
      case 'uan':
        return actualType === 'UAN'
      case 'pager':
        return actualType === 'PAGER'
      case 'premium_rate':
        return actualType === 'PREMIUM_RATE'
      case 'personal_number':
        return actualType === 'PERSONAL_NUMBER'
      default:
        return false
    }
  })
}

/**
 * Safely parses a phone number string using optional default country fallback.
 */
export function parsePhone(
  value: string | undefined | null,
  defaultCountry?: CountryCode,
): PhoneNumber | undefined {
  if (!value || typeof value !== 'string') {
    return undefined
  }
  const trimmed = value.trim()
  if (!trimmed) {
    return undefined
  }
  return parsePhoneNumberFromString(trimmed, defaultCountry)
}

/**
 * Extracts rich, normalized metadata about a phone number.
 */
export function getPhoneInfo(
  value: string | undefined | null,
  defaultCountry?: CountryCode,
): PhoneInfo {
  const parsed = parsePhone(value, defaultCountry)
  if (!parsed) {
    return {
      isValid: false,
      isPossible: false,
      isMobile: false,
      isFixedLine: false,
      isTollFree: false,
    }
  }

  const type = parsed.getType()
  const isMobile = type === 'MOBILE' || type === 'FIXED_LINE_OR_MOBILE'
  const isFixedLine = type === 'FIXED_LINE' || type === 'FIXED_LINE_OR_MOBILE'
  const isTollFree = type === 'TOLL_FREE'

  return {
    isValid: parsed.isValid(),
    isPossible: parsed.isPossible(),
    country: parsed.country,
    countryCallingCode: parsed.countryCallingCode,
    nationalNumber: parsed.nationalNumber,
    type,
    isMobile,
    isFixedLine,
    isTollFree,
    e164: parsed.format('E.164'),
    international: parsed.format('INTERNATIONAL'),
    national: parsed.format('NATIONAL'),
    rfc3966: parsed.format('RFC3966'),
  }
}

/**
 * Formats a phone number into the requested target format.
 * Returns the formatted string, or the trimmed original input if unparseable.
 */
export function formatPhoneNumber(
  value: string | undefined | null,
  format: 'E164' | 'INTERNATIONAL' | 'NATIONAL' | 'RFC3966' = 'E164',
  defaultCountry?: CountryCode,
): string {
  if (!value || typeof value !== 'string') {
    return ''
  }
  const parsed = parsePhone(value, defaultCountry)
  if (!parsed) {
    return value.trim()
  }

  switch (format) {
    case 'E164':
      return parsed.format('E.164')
    case 'INTERNATIONAL':
      return parsed.format('INTERNATIONAL')
    case 'NATIONAL':
      return parsed.format('NATIONAL')
    case 'RFC3966':
      return parsed.format('RFC3966')
    default:
      return parsed.format('E.164')
  }
}

/**
 * Validates a phone number value against all configuration constraints.
 *
 * Can be used as a standalone validator or wired directly into Payload schema `validate`.
 * Returns `true` on valid input, or a user-facing error message string on failure.
 */
export function validatePhoneNumber(
  value: unknown,
  options: ValidatePhoneOptions = {},
): true | string {
  const {
    required = false,
    defaultCountry,
    country,
    allowedCountries,
    allowedTypes = 'any',
    strictValidation = true,
    customErrors = {},
  } = options

  const defaultRequiredError = phoneFieldLocales.errorRequired?.en || 'Phone number is required'
  const defaultInvalidError = phoneFieldLocales.errorInvalidPhone?.en || 'Please enter a valid phone number'
  const defaultCountryError =
    phoneFieldLocales.errorCountryNotAllowed?.en || 'Phone numbers from this country are not accepted'

  // Empty value handling
  if (value === null || value === undefined || value === '') {
    if (required) {
      return customErrors.required || defaultRequiredError
    }
    return true
  }

  if (typeof value !== 'string') {
    return customErrors.invalid || defaultInvalidError
  }

  const trimmed = value.trim()
  if (trimmed === '') {
    if (required) {
      return customErrors.required || defaultRequiredError
    }
    return true
  }

  const effectiveCountry = country || defaultCountry
  const parsed = parsePhoneNumberFromString(trimmed, effectiveCountry)

  if (!parsed) {
    return customErrors.invalid || defaultInvalidError
  }

  // Validity check (strict vs lenient)
  const isOk = strictValidation ? parsed.isValid() : parsed.isPossible()
  if (!isOk) {
    return customErrors.invalid || defaultInvalidError
  }

  // Country enforcement
  if (country && parsed.country !== country) {
    return customErrors.countryNotAllowed || defaultCountryError
  }

  if (allowedCountries && allowedCountries.length > 0) {
    if (!parsed.country || !allowedCountries.includes(parsed.country)) {
      return customErrors.countryNotAllowed || defaultCountryError
    }
  }

  // Phone number type check (mobile, fixed_line, etc.)
  if (allowedTypes && allowedTypes !== 'any') {
    const actualType = parsed.getType()
    if (!isPhoneTypeMatching(actualType, allowedTypes)) {
      if (customErrors.typeNotAllowed) {
        return customErrors.typeNotAllowed
      }
      if (allowedTypes === 'mobile' || (Array.isArray(allowedTypes) && allowedTypes.length === 1 && allowedTypes[0] === 'mobile')) {
        return phoneFieldLocales.errorMobileOnly?.en || 'Please enter a valid mobile number (landline numbers are not accepted)'
      }
      if (allowedTypes === 'fixed_line' || (Array.isArray(allowedTypes) && allowedTypes.length === 1 && allowedTypes[0] === 'fixed_line')) {
        return phoneFieldLocales.errorFixedLineOnly?.en || 'Please enter a valid landline / fixed-line number'
      }
      return defaultInvalidError
    }
  }

  return true
}

