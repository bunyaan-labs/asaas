/**
 * Lightweight XML tag & content extractor for e-commerce product feeds
 */

export function extractTagContent(xmlSnippet: string, tagName: string): string {
  // Support namespaced tags e.g. <wp:postmeta>, <content:encoded>, etc.
  const regex = new RegExp(
    `<${tagName}(?:\\s+[^>]*)?>(?:<\\!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([\\s\\S]*?))<\\/${tagName}>`,
    'i',
  )
  const match = xmlSnippet.match(regex)
  if (match) {
    const raw = match[1] ?? match[2] ?? ''
    return raw.trim()
  }
  return ''
}

export function extractAllTags(xmlSnippet: string, tagName: string): string[] {
  const results: string[] = []
  const regex = new RegExp(
    `<${tagName}(?:\\s+[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`,
    'gi',
  )
  let match: RegExpExecArray | null
  while ((match = regex.exec(xmlSnippet)) !== null) {
    results.push(match[1].trim())
  }
  return results
}

export function extractXmlItems(xmlText: string, itemTagName: string): string[] {
  const items: string[] = []
  const regex = new RegExp(
    `<${itemTagName}(?:\\s+[^>]*)?>([\\s\\S]*?)<\\/${itemTagName}>`,
    'gi',
  )
  let match: RegExpExecArray | null
  while ((match = regex.exec(xmlText)) !== null) {
    items.push(match[1])
  }
  return items
}
