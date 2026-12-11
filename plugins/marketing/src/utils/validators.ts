export const validateTextLength =
  (max: number, min: number = 0, fieldName: string = 'Field') =>
  (value: unknown) => {
    if (typeof value !== 'string') return true
    if (value.length < min) return `${fieldName} must be at least ${min} characters.`
    if (value.length > max) return `${fieldName} must be at most ${max} characters.`
    return true
  }

export const validateEmail =
  (fieldName: string = 'Email') =>
  (value: unknown) => {
    if (!value || typeof value !== 'string') return `${fieldName} is required.`
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(value)) return `${fieldName} is invalid.`
    return true
  }

export const validateDate =
  (minYear?: number | string, maxYear?: number, fieldName: string = 'Date') =>
  (value: unknown) => {
    if (!value) return true
    const d = new Date(value as string | number)
    if (isNaN(d.getTime())) return `${fieldName} is not a valid date.`
    const year = d.getFullYear()
    if (typeof minYear === 'number' && year < minYear) {
      return `${fieldName} cannot be earlier than ${minYear}.`
    }
    if (typeof maxYear === 'number' && year > maxYear) {
      return `${fieldName} cannot be later than ${maxYear}.`
    }
    return true
  }

export const validateUrl = (value: unknown) => {
  if (!value || typeof value !== 'string') return true
  try {
    new URL(value)
    return true
  } catch {
    return 'Must be a valid URL.'
  }
}
