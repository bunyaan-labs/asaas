import type { Field, FieldHook, TextField } from 'payload'
import { deepMerge } from '../utils/deepMerge'
import { phoneFieldLocales } from './fields.locales'
import {
  formatPhoneNumber,
  validatePhoneNumber,
  type CountryCode,
  type PhoneTypeFilter,
  type ValidatePhoneCustomErrors,
} from './phoneValidation'

export const PHONE_FIELD_COMPONENT =
  '@bunyaan/asaas/admin/PhoneFieldComponent#PhoneFieldComponent'

/**
 * Configuration options specific to the Phone number field behavior.
 */
export interface PhoneFieldConfig {
  /**
   * Default ISO 3166-1 alpha-2 country code (e.g. 'SA', 'US', 'GB', 'AE').
   * Used as the initial selected flag in the UI and to parse local / national numbers.
   */
  defaultCountry?: CountryCode
  /**
   * Restricts number entry strictly to a single country code.
   */
  country?: CountryCode
  /**
   * Whitelist of permitted ISO 3166-1 alpha-2 country codes.
   * If provided, the UI dropdown only lists these countries, and validation rejects others.
   */
  allowedCountries?: CountryCode[]
  /**
   * Allowed telephone classifications:
   * - `'any'` (default): Accepts mobile, fixed line, toll-free, etc.
   * - `'mobile'`: Restricts strictly to mobile numbers (essential for SMS, WhatsApp, OTP).
   * - `'fixed_line'`: Restricts strictly to landlines.
   * - Array: e.g. `['mobile', 'fixed_line']`.
   * @default 'any'
   */
  allowedTypes?: PhoneTypeFilter | PhoneTypeFilter[]
  /**
   * Format to normalize and save into the database:
   * - `'E164'` (default): `+966501234567` (standard for database indexing & messaging APIs).
   * - `'INTERNATIONAL'`: `+966 50 123 4567`.
   * - `'NATIONAL'`: `050 123 4567`.
   * - `'RFC3966'`: `tel:+966-50-123-4567`.
   * - `false`: Preserves user raw text as typed.
   * @default 'E164'
   */
  formatOnSave?: 'E164' | 'INTERNATIONAL' | 'NATIONAL' | 'RFC3966' | false
  /**
   * If true, validates carrier prefix patterns and exact length via `isValid()`.
   * If false, validates generic numbering plan possibility via `isPossible()`.
   * @default true
   */
  strictValidation?: boolean
  /**
   * Forces international formatting with dialing code in the client UI.
   * @default true
   */
  international?: boolean
  /**
   * Set to `true` to render Unicode flag emojis instead of SVG flag icons in the country selector.
   * @default false
   */
  unicodeFlags?: boolean
  /**
   * Custom error message overrides.
   */
  customErrors?: ValidatePhoneCustomErrors
}

export interface PhoneFieldOptions {
  /** Field slug in Payload collection schema. @default 'phone' */
  name?: string
  /** Field label displayed in admin panel. Defaults to localized 'Phone Number' / 'رقم الهاتف'. */
  label?: any
  /** Whether the field is required. @default false */
  required?: boolean
  /** Default phone number value. */
  defaultValue?: TextField['defaultValue']
  /** Whether this field is localized per language. */
  localized?: boolean
  /** Access control rules for the field. */
  access?: TextField['access']
  /** Admin panel display settings. */
  admin?: Partial<TextField['admin']>
  /** Detailed phone validation and formatting configuration. */
  config?: PhoneFieldConfig
  /** Raw field overrides merged into the generated `TextField`. */
  overrides?: Partial<TextField>
  [key: string]: any
}

/**
 * Creates a normalized, validated Payload CMS phone number field.
 *
 * Supports international and local numbering plans, mobile vs landline validation,
 * automatic E.164 database normalization, country whitelisting, and a rich admin picker.
 */
export const phoneField = (options: PhoneFieldOptions = {}): TextField => {
  const {
    name = 'phone',
    label = phoneFieldLocales.labelPhone,
    required = false,
    defaultValue,
    localized = false,
    access,
    admin = {},
    config = {},
    overrides = {},
    ...rest
  } = options

  const phoneValidationHook: FieldHook = ({ value }) => {
    if (config.formatOnSave === false || value === null || value === undefined) {
      return value
    }
    if (typeof value !== 'string') {
      return value
    }
    const trimmed = value.trim()
    if (!trimmed) {
      return trimmed
    }
    return formatPhoneNumber(
      trimmed,
      config.formatOnSave || 'E164',
      config.country || config.defaultCountry,
    )
  }

  const defaultField: TextField = {
    name,
    label,
    type: 'text',
    required,
    defaultValue,
    localized,
    ...(access !== undefined ? { access } : {}),
    admin: {
      placeholder: phoneFieldLocales.placeholderPhone?.en || 'Enter phone number...',
      components: {
        Field: {
          path: PHONE_FIELD_COMPONENT,
          clientProps: {
            config,
          },
        },
      },
      ...admin,
    },
    validate: (val) => {
      return validatePhoneNumber(val, {
        required,
        defaultCountry: config.defaultCountry,
        country: config.country,
        allowedCountries: config.allowedCountries,
        allowedTypes: config.allowedTypes,
        strictValidation: config.strictValidation,
        customErrors: config.customErrors,
      })
    },
    hooks: {
      beforeChange: [phoneValidationHook],
    },
    ...rest,
  }

  return deepMerge(defaultField, overrides)
}

/**
 * Backward-compatible drop-in replacement for `@nouance/payload-better-fields-plugin/Telephone`.
 * Returns an array containing the single configured `phoneField` so it can be spread with `...TelephoneField(...)`.
 */
export const telephoneField = (
  overrides: Partial<TextField> & { config?: PhoneFieldConfig } = {},
  config?: PhoneFieldConfig,
): Field[] => {
  const mergedConfig = config || overrides.config || {}
  const { config: _, ...fieldOverrides } = overrides
  return [
    phoneField({
      ...(fieldOverrides as any),
      config: mergedConfig,
    }),
  ]
}

/**
 * Alias of `telephoneField` matching `@nouance/payload-better-fields-plugin/Telephone` casing.
 */
export const TelephoneField = telephoneField
