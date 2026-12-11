/**
 * Post-build script: prepends 'use client' to dist/client.js
 *
 * esbuild cannot reliably inject 'use client' before ESM import declarations
 * because the ES module spec mandates that import declarations are hoisted.
 * This script ensures the directive is the first line of the client bundle
 * so that Next.js RSC boundary detection works correctly.
 */
import { readFileSync, writeFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const clientJs = resolve(__dirname, '../dist/client.js')

const content = readFileSync(clientJs, 'utf8')

if (!content.startsWith("'use client';")) {
  writeFileSync(clientJs, `'use client';\n${content}`)
  console.log("✅ 'use client' prepended to dist/client.js")
} else {
  console.log("ℹ️  dist/client.js already starts with 'use client'")
}
