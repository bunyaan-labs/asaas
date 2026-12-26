import type { Payload } from 'payload'
import type { SeedResult } from './seedPages'

export interface SeedPostsOptions {
  count?: number
  silent?: boolean
  override?: boolean
}

/**
 * Seed Sample Posts for testing pagination, infinite scroll, and content feeds.
 */
export async function seedPosts(
  payload: Payload,
  options: SeedPostsOptions = {},
): Promise<SeedResult> {
  const count = options.count ?? 30
  const log = options.silent ? () => {} : console.log
  const created: string[] = []
  const skipped: string[] = []
  const errors: string[] = []

  log(`\n📰 Seeding ${count} Sample Posts for pagination and feeds...`)

  // 1. Ensure root "posts" category exists for hierarchical taxonomy
  let postsRootId: string | number | undefined
  try {
    const postsRootRes = await payload.find({
      collection: 'categories' as any,
      where: {
        or: [{ title: { equals: 'Posts' } }, { slug: { equals: 'posts' } }],
      },
      limit: 1,
      overrideAccess: true,
    })

    if (postsRootRes.docs.length > 0) {
      postsRootId = postsRootRes.docs[0].id
    } else {
      const createdRoot = await payload.create({
        collection: 'categories' as any,
        data: {
          title: 'Posts',
          slug: 'posts',
          parent: null,
        },
        overrideAccess: true,
      })
      postsRootId = createdRoot.id
    }
  } catch {}

  // 2. Ensure child category under 'posts' root
  let childCategoryId: string | number | undefined
  if (postsRootId) {
    try {
      const childRes = await payload.find({
        collection: 'categories' as any,
        where: {
          or: [
            { title: { equals: 'Platform Updates' } },
            { slug: { equals: 'platform-updates' } },
          ],
        },
        limit: 1,
        overrideAccess: true,
      })
      if (childRes.docs.length > 0) {
        childCategoryId = childRes.docs[0].id
      } else {
        const createdChild = await payload.create({
          collection: 'categories' as any,
          data: {
            title: 'Platform Updates',
            slug: 'platform-updates',
            parent: postsRootId,
          },
          overrideAccess: true,
        })
        childCategoryId = createdChild.id
      }
    } catch {}
  }

  for (let i = 1; i <= count; i++) {
    const postTitle = `Sample Post ${i} — Platform & Development Update`
    const postSlug = `sample-post-${i}`

    try {
      const existing = await payload.find({
        collection: 'posts' as any,
        where: {
          or: [{ title: { equals: postTitle } }, { slug: { equals: postSlug } }],
        },
        limit: 1,
        overrideAccess: true,
      })

      const postData: any = {
        title: postTitle,
        slug: postSlug,
        _status: 'published',
        publishedAt: new Date(Date.now() - (count - i) * 86400000).toISOString(),
        generateSlug: false,
        readingTime: `${3 + (i % 5)} min read`,
        content: {
          root: {
            type: 'root',
            format: '',
            indent: 0,
            version: 1,
            direction: 'ltr',
            children: [
              {
                children: [
                  {
                    detail: 0,
                    format: 0,
                    mode: 'normal',
                    style: '',
                    text: `This is sample post number ${i}, generated to test infinite scroll pagination, search filters, and content feeds. It demonstrates Lexical rich-text rendering with full bidirectional multilingual support across the Asaas platform.`,
                    type: 'text',
                    version: 1,
                  },
                ],
                direction: 'ltr',
                format: '',
                indent: 0,
                type: 'paragraph',
                version: 1,
                textFormat: 0,
              },
            ],
          },
        },
      }

      if (childCategoryId) {
        postData.categories = [childCategoryId]
      }

      if (existing.docs.length > 0) {
        if (!options.override) {
          skipped.push(`Post: ${postTitle}`)
          continue
        }
        await payload.update({
          collection: 'posts' as any,
          id: existing.docs[0].id,
          data: postData,
          overrideAccess: true,
        })
        created.push(`Post (updated): ${postTitle}`)
      } else {
        await payload.create({
          collection: 'posts' as any,
          data: postData,
          overrideAccess: true,
        })
        created.push(`Post: ${postTitle}`)
      }

      if (i % 10 === 0 || i === count) {
        log(`  ✓ Processed posts: ${i}/${count}`)
      }
    } catch (e: any) {
      errors.push(`Post "${postTitle}": ${e?.message || String(e)}`)
      if (!options.silent) {
        console.warn(`  ! Could not seed post ${i}:`, e?.message)
      }
    }
  }

  const message = `Posts seeding complete: ${created.length} created/updated, ${skipped.length} existing skipped, ${errors.length} errors.`
  log(`✅ ${message}`)

  return {
    success: errors.length === 0,
    created,
    skipped,
    errors,
    message,
  }
}
