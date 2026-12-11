import type { Endpoint, PayloadRequest } from 'payload'
import fs from 'fs/promises'
import fsSync from 'fs'
import path from 'path'
import { isAdmin, isEditor } from '../../auth/roleChecks'
import { adminOrEditor } from '../../core'

function getCandidatePublicPaths(): string[] {
  const candidates: string[] = []

  if (process.env.PUBLIC_DIR) {
    candidates.push(path.resolve(process.env.PUBLIC_DIR))
  }

  candidates.push(path.join(process.cwd(), 'public'))
  candidates.push(path.join(process.cwd(), 'dev', 'asaas-demo', 'public'))
  candidates.push(path.resolve(process.cwd(), '..', 'public'))

  // Filter to directories that already exist on disk
  const existing = candidates.filter((p) => {
    try {
      return fsSync.existsSync(p) && fsSync.statSync(p).isDirectory()
    } catch {
      return false
    }
  })

  // If none exist, fallback to default process.cwd()/public
  return existing.length > 0 ? Array.from(new Set(existing)) : [path.join(process.cwd(), 'public')]
}

export const uploadFaviconEndpoint: Omit<Endpoint, 'root'> = {
  path: '/upload-favicon',
  method: 'post',
  handler: async (req: PayloadRequest) => {
    try {
      const user = req.user
      const isAllowed = Boolean(user && (isAdmin(user) || isEditor(user) || adminOrEditor({ req })))
      if (!isAllowed) {
        return new Response('Unauthorized', { status: 401 })
      }

      if (typeof (req as any).formData !== 'function') {
        return new Response('Form data not supported on this request', { status: 400 })
      }

      const formData = await (req as any).formData()
      const file = formData.get('file') as File | null

      if (!file) {
        return new Response('No file uploaded', { status: 400 })
      }

      const buffer = Buffer.from(await file.arrayBuffer())
      const publicPaths = getCandidatePublicPaths()
      const isSvg = file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')

      for (const publicPath of publicPaths) {
        try {
          await fs.access(publicPath)
        } catch {
          await fs.mkdir(publicPath, { recursive: true })
        }

        // 1. Always write primary favicon.ico
        const faviconIcoPath = path.join(publicPath, 'favicon.ico')
        await fs.writeFile(faviconIcoPath, buffer)

        // 2. Handle SVG vs Raster
        const faviconSvgPath = path.join(publicPath, 'favicon.svg')
        if (isSvg) {
          await fs.writeFile(faviconSvgPath, buffer)
        } else {
          try {
            await fs.unlink(faviconSvgPath)
          } catch {
            // Ignore if file doesn't exist
          }
        }

        // 3. Also update companion icon.png for apple-touch and high-res metadata
        try {
          const iconPngPath = path.join(publicPath, 'icon-bunyaan.png')
          await fs.writeFile(iconPngPath, buffer)
        } catch {
          // Ignore if cannot write companion icon
        }
      }

      // 4. Update Website Settings global with timestamp so frontend metadata cache-busts
      const updatedAt = Date.now()
      try {
        if (req.payload?.updateGlobal) {
          await req.payload.updateGlobal({
            slug: 'settings',
            data: {
              faviconUpdatedAt: updatedAt,
            } as any,
          })
        }
      } catch (updateErr: any) {
        req.payload?.logger?.warn?.(
          `[uploadFavicon] Note: Could not update settings global faviconUpdatedAt: ${updateErr?.message || updateErr}`,
        )
      }

      // 5. Invalidate Next.js cache for settings
      try {
        const { revalidateTag } = await import('next/cache')
        ;(revalidateTag as any)('global_settings')
      } catch {
        // Ignore non-Next context
      }

      return Response.json({
        success: true,
        url: `/favicon.ico?v=${updatedAt}`,
        faviconUpdatedAt: updatedAt,
      })
    } catch (error: any) {
      req.payload?.logger?.error?.(`Error uploading favicon: ${error?.message || error}`)
      return new Response('Internal Server Error', { status: 500 })
    }
  },
}

