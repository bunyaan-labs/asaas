/**
 * Robust CSV parser that handles:
 * - UTF-8 Byte Order Marks (BOM)
 * - Quoted fields containing commas, newlines, and escaped quotes ("")
 * - Comma (,), semicolon (;), and tab (\t) auto-detection
 */
export function parseCSV(csvText: string): Record<string, string>[] {
  if (!csvText || typeof csvText !== 'string') return []

  // Remove UTF-8 BOM if present
  let cleanText = csvText.replace(/^\uFEFF/, '')

  // Detect delimiter from first non-empty line
  const firstLine = cleanText.split(/\r\n|\r|\n/)[0] || ''
  let delimiter = ','
  const commaCount = (firstLine.match(/,/g) || []).length
  const semiCount = (firstLine.match(/;/g) || []).length
  const tabCount = (firstLine.match(/\t/g) || []).length

  if (semiCount > commaCount && semiCount > tabCount) {
    delimiter = ';'
  } else if (tabCount > commaCount && tabCount > semiCount) {
    delimiter = '\t'
  }

  const rows: string[][] = []
  let currentRow: string[] = []
  let currentField = ''
  let inQuotes = false

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i]
    const nextChar = cleanText[i + 1]

    if (inQuotes) {
      if (char === '"') {
        if (nextChar === '"') {
          // Escaped quote
          currentField += '"'
          i++
        } else {
          // End of quote
          inQuotes = false
        }
      } else {
        currentField += char
      }
    } else {
      if (char === '"') {
        inQuotes = true
      } else if (char === delimiter) {
        currentRow.push(currentField.trim())
        currentField = ''
      } else if (char === '\r') {
        if (nextChar === '\n') {
          i++
        }
        currentRow.push(currentField.trim())
        if (currentRow.some((val) => val !== '')) {
          rows.push(currentRow)
        }
        currentRow = []
        currentField = ''
      } else if (char === '\n') {
        currentRow.push(currentField.trim())
        if (currentRow.some((val) => val !== '')) {
          rows.push(currentRow)
        }
        currentRow = []
        currentField = ''
      } else {
        currentField += char
      }
    }
  }

  // Push last field & row
  if (currentField || currentRow.length > 0) {
    currentRow.push(currentField.trim())
    if (currentRow.some((val) => val !== '')) {
      rows.push(currentRow)
    }
  }

  if (rows.length < 2) return []

  // Normalize header names (lowercase, strip quotes & extra whitespace)
  const headers = rows[0].map((h) => h.replace(/^["']|["']$/g, '').trim())

  const results: Record<string, string>[] = []

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r]
    const obj: Record<string, string> = {}
    for (let c = 0; c < headers.length; c++) {
      const headerKey = headers[c]
      if (headerKey) {
        obj[headerKey] = row[c] ?? ''
      }
    }
    results.push(obj)
  }

  return results
}
