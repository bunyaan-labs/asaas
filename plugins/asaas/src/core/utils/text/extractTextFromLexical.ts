/**
 * Recursively extracts plain text from a Lexical rich-text node tree.
 */
export function extractTextFromLexical(node: unknown): string {
  if (!node || typeof node !== 'object') return ''

  const n = node as Record<string, unknown>

  // Leaf text node
  if (n.type === 'text' && typeof n.text === 'string') {
    return n.text
  }

  // Recurse into children
  if (Array.isArray(n.children)) {
    return n.children.map(extractTextFromLexical).join(' ')
  }

  // Handle Lexical root shape: { root: { children: [...] } }
  if (n.root) {
    return extractTextFromLexical(n.root)
  }

  return ''
}
