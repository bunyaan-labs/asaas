import type { CollectionBeforeChangeHook } from 'payload'
import { countWords } from '@/core'
import { extractTextFromLexical } from '@/core'
import { formatReadingTime } from '@/core'
/**
 * Payload `beforeChange` hook that computes and stores the `readingTime`
 * field based on the word count of the `content` rich-text field.
 */
export const calculateReadingTime: CollectionBeforeChangeHook = ({ data }) => {
  if (!data) return data

  const content = (data as Record<string, unknown>).content

  if (content) {
    const plainText = extractTextFromLexical(content)
    const wordCount = countWords(plainText)
    ;(data as Record<string, unknown>).readingTime = formatReadingTime(wordCount)
  }

  return data
}
