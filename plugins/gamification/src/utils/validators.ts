export const validateTextLength =
  (max: number, min: number = 0, fieldName: string = 'Field') =>
  (value: unknown) => {
    if (typeof value !== 'string') return true
    if (value.length < min) return `${fieldName} must be at least ${min} characters.`
    if (value.length > max) return `${fieldName} must be at most ${max} characters.`
    return true
  }

export const validateNumberBounds =
  (min?: number, max?: number, fieldName: string = 'Field') =>
  (value: unknown) => {
    if (value === null || value === undefined) return true
    const num = Number(value)
    if (isNaN(num)) return `${fieldName} must be a valid number.`
    if (min !== undefined && num < min) return `${fieldName} cannot be less than ${min}.`
    if (max !== undefined && num > max) return `${fieldName} cannot exceed ${max}.`
    return true
  }

export const validateNonNegativeNumber =
  (fieldName: string = 'Field') =>
  (value: unknown) => {
    if (value === null || value === undefined) return true
    const num = Number(value)
    if (isNaN(num) || num < 0) return `${fieldName} must be a non-negative number.`
    return true
  }

export const validatePositiveNumber =
  (fieldName: string = 'Field') =>
  (value: unknown) => {
    if (value === null || value === undefined) return true
    const num = Number(value)
    if (isNaN(num) || num <= 0) return `${fieldName} must be a positive number.`
    return true
  }
