/**
 * Converts a word count to a human-readable reading time string.
 * Assumes an average reading speed of 200 words per minute.
 */
export function formatReadingTime(wordCount: number): string {
  const WORDS_PER_MINUTE = 200
  // Math.ceil will make 1-200 words = 1 min, 201-400 words = 2 min, etc.
  const totalMinutes = Math.max(1, Math.ceil(wordCount / WORDS_PER_MINUTE))

  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60

  if (hours === 0) return `${minutes} min`
  if (minutes === 0) return `${hours} hr`
  return `${hours} hr ${minutes} min`
}
