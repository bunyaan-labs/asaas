/**
 * Normalizes tags from various shapes (tagField JSON array, populated relationship array,
 * comma-separated string, or JSON string) into a deduplicated list of tag strings.
 */
export function extractTagList(tags: unknown): string[] {
  if (!tags) return []

  let raw = tags
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (!trimmed) return []
    if (trimmed.startsWith('[')) {
      try {
        raw = JSON.parse(trimmed)
      } catch {
        return trimmed
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      }
    } else {
      raw = trimmed.split(',')
    }
  }

  if (!Array.isArray(raw)) return []

  const seen = new Set<string>()
  const result: string[] = []

  const pushTag = (val: unknown) => {
    if (typeof val !== 'string') return
    const cleaned = val.trim()
    if (!cleaned) return
    const key = cleaned.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    result.push(cleaned)
  }

  for (const item of raw) {
    if (!item) continue
    if (typeof item === 'string') {
      pushTag(item)
      continue
    }
    if (typeof item === 'object') {
      const obj = item as Record<string, any>
      if (typeof obj.label === 'string' && obj.label.trim()) {
        pushTag(obj.label)
      } else if (obj.tag && typeof obj.tag === 'object') {
        pushTag(obj.tag.label || obj.tag.tag || obj.tag.name || obj.tag.title || obj.tag.slug)
      } else if (typeof obj.tag === 'string' && obj.tag.trim()) {
        pushTag(obj.tag)
      } else {
        pushTag(obj.name || obj.title || obj.slug)
      }
    }
  }

  return result
}

export function extractTagsText(tags: unknown): string {
  return extractTagList(tags).join(', ')
}

function scoreTextMatch(candidate: string, query: string, exactWeight: number, prefixWeight: number, includesWeight: number): number {
  const normalized = candidate.trim().toLowerCase()
  if (!normalized) return 0
  if (normalized === query) return exactWeight
  if (normalized.startsWith(query)) return prefixWeight
  if (normalized.includes(query)) return includesWeight
  return 0
}

function collectTitleCandidates(doc: any): string[] {
  const candidates: string[] = []
  const add = (val: unknown) => {
    if (typeof val === 'string' && val.trim()) {
      candidates.push(val.trim())
    } else if (val && typeof val === 'object') {
      for (const v of Object.values(val as Record<string, unknown>)) {
        if (typeof v === 'string' && v.trim()) candidates.push(v.trim())
      }
    }
  }

  add(doc?.title)
  add(doc?.titleEn)
  add(doc?.titleAr)

  const orig = doc?.doc?.value && typeof doc.doc.value === 'object' ? doc.doc.value : null
  if (orig) {
    add(orig.title)
    add(orig.name)
  }

  return candidates
}

/**
 * Computes a relevance score for a search result document.
 * Guarantees that documents matching in `title` or `tags` always rank above
 * documents that only match in `meta`, `slug`, `categories`, or body `content`.
 */
export function scoreSearchResult(doc: any, query: string): number {
  const q = query.trim().toLowerCase()
  if (!q || !doc) return 0

  let score = 0

  // 1. Title priority (1100 - 1300)
  const titleCandidates = collectTitleCandidates(doc)
  let bestTitleScore = 0
  for (const candidate of titleCandidates) {
    const s = scoreTextMatch(candidate, q, 1300, 1200, 1100)
    if (s > bestTitleScore) bestTitleScore = s
  }
  score += bestTitleScore

  // 2. Tags priority (1100 - 1250)
  const origTags = doc?.doc?.value && typeof doc.doc.value === 'object' ? doc.doc.value.tags : undefined
  const directTags = extractTagList(doc?.tags)
  const tagList = directTags.length > 0 ? directTags : extractTagList(origTags)
  let bestTagScore = 0
  for (const tag of tagList) {
    const s = scoreTextMatch(tag, q, 1250, 1150, 1100)
    if (s > bestTagScore) bestTagScore = s
  }
  score += bestTagScore

  // 3. Secondary signals (max total 105, always strictly below any title/tag match)
  const metaTitle = typeof doc?.meta?.title === 'string' ? doc.meta.title : ''
  if (metaTitle && metaTitle.toLowerCase().includes(q)) {
    score += 40
  }

  const slug = typeof doc?.slug === 'string' ? doc.slug : ''
  if (slug && slug.toLowerCase().includes(q)) {
    score += 30
  }

  if (Array.isArray(doc?.categories)) {
    const hasCatMatch = doc.categories.some(
      (cat: any) => typeof cat?.title === 'string' && cat.title.toLowerCase().includes(q),
    )
    if (hasCatMatch) score += 20
  }

  const metaDesc = typeof doc?.meta?.description === 'string' ? doc.meta.description : ''
  if (metaDesc && metaDesc.toLowerCase().includes(q)) {
    score += 10
  }

  const contentFields = [doc?.content, doc?.contentEn, doc?.contentAr]
  const hasContentMatch = contentFields.some(
    (c) => typeof c === 'string' && c.toLowerCase().includes(q),
  )
  if (hasContentMatch) {
    score += 5
  }

  return score
}

/**
 * Returns a new array sorted by descending search priority (title & tags first).
 * Preserves relative order for ties.
 */
export function sortSearchResultsByPriority<T>(docs: T[], query: string): T[] {
  const q = query.trim()
  if (!q || docs.length <= 1) return docs

  return [...docs].sort((a, b) => scoreSearchResult(b, q) - scoreSearchResult(a, q))
}
