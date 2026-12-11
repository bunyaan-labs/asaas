import type { Payload } from 'payload'

export interface SeedMediaOptions {
  silent?: boolean
  override?: boolean
}

/**
 * Seed initial sample media assets into page-media, product-media, and post-media collections.
 */
export async function seedMedia(
  payload: Payload,
  options: SeedMediaOptions = {},
): Promise<void> {
  const log = options.silent ? () => {} : console.log

  log('\n🖼️ Seeding Initial Media Assets...')

  // Sample SVG placeholder buffer
  const createSvgBuffer = (text: string, bgColor = '#3d5a3e', textColor = '#ffffff') =>
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
  <rect width="800" height="600" fill="${bgColor}"/>
  <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="32" font-weight="bold" fill="${textColor}">
    ${text}
  </text>
</svg>`,
      'utf-8',
    )

  const mediaCollections = [
    {
      slug: 'page-media',
      label: 'Page Media',
      items: [
        { name: 'asaas-hero-banner.svg', alt: 'Asaas Foundation Hero Banner', text: 'Asaas Foundation' },
        { name: 'asaas-platform-features.svg', alt: 'Platform Features Overview', text: 'Modern Web Platform' },
      ],
    },
    {
      slug: 'product-media',
      label: 'Product Media',
      items: [
        { name: 'product-placeholder-1.svg', alt: 'Headphones Sample Image', text: 'Wireless Audio' },
        { name: 'product-placeholder-2.svg', alt: 'Smart Watch Sample Image', text: 'Smart Watch' },
      ],
    },
    {
      slug: 'post-media',
      label: 'Post Media',
      items: [
        { name: 'post-cover-1.svg', alt: 'Payload CMS Architecture', text: 'Payload CMS v3' },
        { name: 'post-cover-2.svg', alt: 'Next.js App Router Guide', text: 'Next.js 16 App Router' },
      ],
    },
  ]

  for (const { slug, label, items } of mediaCollections) {
    const hasCollection = payload.config.collections.some((c) => c.slug === slug)
    if (!hasCollection) continue

    for (const item of items) {
      try {
        const existing = await payload.find({
          collection: slug as any,
          where: { filename: { equals: item.name } },
          limit: 1,
          overrideAccess: true,
        })

        if (existing.docs.length === 0) {
          const buffer = createSvgBuffer(item.text)
          await payload.create({
            collection: slug as any,
            data: {
              alt: item.alt,
            },
            file: {
              data: buffer,
              mimetype: 'image/svg+xml',
              name: item.name,
              size: buffer.length,
            },
            overrideAccess: true,
          })
          log(`  + Seeded media [${label}]: ${item.name}`)
        } else if (options.override) {
          await payload.update({
            collection: slug as any,
            id: existing.docs[0].id,
            data: {
              alt: item.alt,
            },
            overrideAccess: true,
          })
          log(`  ~ Overrode media [${label}]: ${item.name}`)
        } else {
          log(`  - Skipped existing media [${label}]: ${item.name}`)
        }
      } catch (err: any) {
        // Media creation might fail if upload storage adapter requires external credentials
        if (!options.silent) {
          console.warn(`  ! Note on media ${slug}/${item.name}:`, err?.message)
        }
      }
    }
  }

  log('✅ Media assets seeding completed!')
}
