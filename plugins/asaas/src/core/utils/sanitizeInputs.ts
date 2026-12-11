export const sanitizeInput = (text: string): string => {
  if (!text || typeof text !== 'string') {
    return text
  }
  return text
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<[^>]*>/g, '')
}
