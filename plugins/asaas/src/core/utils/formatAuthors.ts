type PopulatedAuthor = { name?: string | null }

/**
 * Formats an array of populatedAuthors from Posts into a prettified string.
 */
export const formatAuthors = (authors: PopulatedAuthor[]) => {
  const authorNames = authors.map((author) => author.name).filter(Boolean) as string[]
  if (authorNames.length === 0) return ''
  if (authorNames.length === 1) return authorNames[0]
  if (authorNames.length === 2) return `${authorNames[0]} and ${authorNames[1]}`
  return `${authorNames.slice(0, -1).join(', ')} and ${authorNames[authorNames.length - 1]}`
}
