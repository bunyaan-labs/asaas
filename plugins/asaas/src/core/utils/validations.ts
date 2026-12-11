import type { Validate } from 'payload'

/**
 * Validates that a numeric value is non-negative (>= 0).
 */
export const validateNonNegativeNumber =
  (label = 'Value'): Validate =>
  (value) => {
    if (value === undefined || value === null || value === '') return true
    const num = Number(value)
    if (isNaN(num) || !isFinite(num)) {
      return `${label} must be a valid finite number.`
    }
    if (num < 0) {
      return `${label} cannot be less than 0.`
    }
    return true
  }

/**
 * Validates that a numeric value is strictly positive (> 0).
 */
export const validatePositiveNumber =
  (label = 'Value'): Validate =>
  (value) => {
    if (value === undefined || value === null || value === '') return true
    const num = Number(value)
    if (isNaN(num) || !isFinite(num)) {
      return `${label} must be a valid finite number.`
    }
    if (num <= 0) {
      return `${label} must be greater than 0.`
    }
    return true
  }

/**
 * Validates that a numeric value falls within [min, max].
 */
export const validateNumberBounds =
  (min: number, max: number, label = 'Value'): Validate =>
  (value) => {
    if (value === undefined || value === null || value === '') return true
    const num = Number(value)
    if (isNaN(num) || !isFinite(num)) {
      return `${label} must be a valid finite number.`
    }
    if (num < min || num > max) {
      return `${label} must be between ${min} and ${max}.`
    }
    return true
  }

/**
 * Validates text length and ensures safe string inputs (no null-byte injections).
 */
export const validateTextLength =
  (max: number, min = 0, label = 'Text'): Validate =>
  (value) => {
    if (value === undefined || value === null || value === '') {
      if (min > 0) return `${label} is required (minimum ${min} characters).`
      return true
    }

    if (typeof value === 'object') {
      // Localized object or rich text handled separately
      return true
    }

    const str = String(value)
    if (str.includes('\0')) {
      return `${label} contains invalid characters.`
    }

    if (str.length < min) {
      return `${label} must be at least ${min} characters long.`
    }

    if (str.length > max) {
      return `${label} cannot exceed ${max} characters (currently ${str.length}).`
    }

    return true
  }

/**
 * Validates standard email address syntax.
 */
export const validateEmail =
  (label = 'Email'): Validate =>
  (value) => {
    if (value === undefined || value === null || value === '') return true
    const str = String(value).trim()
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(str)) {
      return `${label} must be a valid email address.`
    }
    if (str.length > 254) {
      return `${label} cannot exceed 254 characters.`
    }
    return true
  }

/**
 * Validates web URL format.
 */
export const validateUrl =
  (label = 'URL'): Validate =>
  (value) => {
    if (value === undefined || value === null || value === '') return true
    const str = String(value).trim()
    if (str.startsWith('/') || str.startsWith('#') || str.startsWith('mailto:') || str.startsWith('tel:')) {
      return true // Relative paths and mail/tel protocols are valid
    }
    try {
      const parsed = new URL(str)
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        return `${label} must use HTTP or HTTPS protocol.`
      }
      return true
    } catch {
      return `${label} must be a valid absolute or relative URL.`
    }
  }

/**
 * Validates date ranges and calendar boundary years (e.g. 1970 to 2100).
 */
export const validateDate =
  (minYear = 1970, maxYear = 2100, label = 'Date'): Validate =>
  (value) => {
    if (value === undefined || value === null || value === '') return true
    const date = new Date(value as string)
    if (isNaN(date.getTime())) {
      return `${label} must be a valid date.`
    }
    const year = date.getUTCFullYear()
    if (year < minYear || year > maxYear) {
      return `${label} must be between year ${minYear} and ${maxYear}.`
    }
    return true
  }
