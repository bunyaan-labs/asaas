export const validateTextLength =
  (max: number, min: number = 0, fieldName: string = 'Field') =>
  (value: unknown) => {
    if (typeof value !== 'string') return true
    if (value.length < min) return `${fieldName} must be at least ${min} characters.`
    if (value.length > max) return `${fieldName} must be at most ${max} characters.`
    return true
  }
