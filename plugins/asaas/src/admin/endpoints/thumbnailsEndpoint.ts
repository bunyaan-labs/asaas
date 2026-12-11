import type { Endpoint } from 'payload'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const MIME_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
}

function resolveThumbnailPath(filename: string): string | null {
  const safeFilename = path.basename(filename)
  const candidatePaths = [
    path.resolve(__dirname, '../thumbnails', safeFilename),
    path.resolve(__dirname, '../../admin/thumbnails', safeFilename),
    path.resolve(process.cwd(), 'plugins/asaas/src/admin/thumbnails', safeFilename),
    path.resolve(process.cwd(), 'node_modules/@bunyaan/asaas/src/admin/thumbnails', safeFilename),
    path.resolve(process.cwd(), 'node_modules/@bunyaan/asaas/dist/admin/thumbnails', safeFilename),
  ]

  for (const p of candidatePaths) {
    if (fs.existsSync(p)) {
      return p
    }
  }

  return null
}

function createPlaceholderSvg(filename: string): string {
  const nameWithoutExt = filename.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ')
  const title = nameWithoutExt.charAt(0).toUpperCase() + nameWithoutExt.slice(1)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180" fill="none">
    <rect width="320" height="180" rx="8" fill="#1e293b"/>
    <rect x="1" y="1" width="318" height="178" rx="7" stroke="#334155" stroke-width="2"/>
    <text x="50%" y="45%" dominant-baseline="middle" text-anchor="middle" fill="#94a3b8" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="600">
      ${title}
    </text>
    <text x="50%" y="62%" dominant-baseline="middle" text-anchor="middle" fill="#64748b" font-family="system-ui, -apple-system, sans-serif" font-size="11">
      Asaas Block Preview
    </text>
  </svg>`
}

async function handleThumbnailRequest(req: any): Promise<Response> {
  const filename = req.routeParams?.filename as string

  if (!filename) {
    return new Response('Missing filename', { status: 400 })
  }

  const filePath = resolveThumbnailPath(filename)

  if (filePath) {
    try {
      const ext = path.extname(filePath).toLowerCase()
      const contentType = MIME_TYPES[ext] || 'application/octet-stream'
      const buffer = fs.readFileSync(filePath)

      return new Response(buffer, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Length': buffer.length.toString(),
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      })
    } catch {
      // Fall through to placeholder on read error
    }
  }

  // Graceful fallback: return a styled SVG placeholder so admin never shows broken image icon
  const svg = createPlaceholderSvg(filename)
  return new Response(svg, {
    status: 200,
    headers: {
      'Content-Type': 'image/svg+xml',
      'Cache-Control': 'public, max-age=86400',
    },
  })
}

/**
 * Payload endpoint serving admin block & widget preview thumbnails.
 * Accessible at `/api/admin/thumbnails/:filename`
 */
export const adminThumbnailsEndpoint: Omit<Endpoint, 'root'> = {
  path: '/admin/thumbnails/:filename',
  method: 'get',
  handler: handleThumbnailRequest,
}

/**
 * Shorthand alias endpoint accessible at `/api/asaas/thumbnails/:filename`
 */
export const asaasThumbnailsEndpoint: Omit<Endpoint, 'root'> = {
  path: '/asaas/thumbnails/:filename',
  method: 'get',
  handler: handleThumbnailRequest,
}
