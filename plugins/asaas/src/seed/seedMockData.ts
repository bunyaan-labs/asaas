import type { Payload } from 'payload'
import { seedProducts } from './seedProducts'
import { seedClinic } from './seedClinic'
import { seedDemoContent } from './seedDemoContent'
import { seedPosts } from './seedPosts'
import { seedMedia } from './seedMedia'

export interface SeedMockDataOptions {
  locale?: string
  includeMedia?: boolean
  postsCount?: number
  silent?: boolean
  override?: boolean
}

export interface MockSeedResult {
  success: boolean
  created: string[]
  skipped: string[]
  errors: string[]
  message: string
}

/**
 * Part 2: Seed Mock Catalog, Services, and Articles
 *
 * Seeds:
 * 1. Product catalog with multi-attribute variations (Size, Color), multi-currency pricing, and inventory
 * 2. Diverse services (1-on-1 consultations, clinical appointments, varying durations, deposits) with staff & schedules
 * 3. Bilingual blog articles and categories
 * 4. FAQ knowledge base entries
 *
 * Runs completely independently from pages seeding.
 */
export async function seedMockData(
  payload: Payload,
  options: SeedMockDataOptions = {},
): Promise<MockSeedResult> {
  const log = options.silent ? () => {} : console.log
  const created: string[] = []
  const skipped: string[] = []
  const errors: string[] = []

  log('\n📦 Seeding Mock Content (Products with Variants, Services & Posts)...')

  // 1. Seed Placeholder Media (if upload collections exist)
  if (options.includeMedia !== false) {
    try {
      log('  🖼️ Seeding Media Placeholders...')
      await seedMedia(payload, { silent: options.silent, override: options.override })
      created.push('Media: placeholder assets')
    } catch (err: any) {
      errors.push(`Media: ${err.message || String(err)}`)
    }
  }

  // 2. Seed Base Categories, Posts & FAQs via seedDemoContent
  try {
    log('  📚 Seeding Taxonomies, Core Articles & FAQs...')
    const demoRes = await seedDemoContent(payload, {
      locale: options.locale,
      override: options.override,
    })
    created.push(...demoRes.created)
    skipped.push(...demoRes.skipped)
    errors.push(...demoRes.errors)
  } catch (err: any) {
    errors.push(`Demo content: ${err.message || String(err)}`)
  }

  // 3. Seed Products with Variations (eCommerce Catalog)
  try {
    log('  🛍️ Seeding Products with Multi-Attribute Variations & Currencies...')
    await seedProducts(payload, { silent: options.silent, override: options.override })
    created.push('Products: catalog with sizes, colors, and multi-currency pricing')
  } catch (err: any) {
    errors.push(`Products: ${err.message || String(err)}`)
  }

  // 4. Seed Diverse Services with Specialists and Schedules (Reservations)
  try {
    log('  🩺 Seeding Diverse Services (Consultations, Clinical, Fixed/Deposit) & Schedules...')
    await seedClinic(payload, { silent: options.silent, override: options.override })
    created.push('Services: appointments, specialists, and weekly recurring schedules')
  } catch (err: any) {
    errors.push(`Services: ${err.message || String(err)}`)
  }

  // 5. Additional Sample Posts for Feeds / Pagination
  try {
    const postsCount = options.postsCount ?? 12
    log(`  📰 Seeding ${postsCount} Additional Blog Posts...`)
    await seedPosts(payload, {
      count: postsCount,
      silent: options.silent,
      override: options.override,
    })
    created.push(`Posts: ${postsCount} sample articles with categories and tags`)
  } catch (err: any) {
    errors.push(`Posts: ${err.message || String(err)}`)
  }

  // 6. Sample PayableItem Showcase Courses (if 'courses' collection is registered)
  const hasCourses = payload.config.collections.some((c) => c.slug === 'courses')
  if (hasCourses) {
    try {
      log('  🎓 Seeding Sample Courses (PayableItem Showcase with Multi-Currency)...')
      const sampleCourses = [
        {
          titleEn: 'Full-Stack TypeScript & Next.js Masterclass',
          titleAr: 'دورة شاملة في تطوير الويب باستخدام تايب سكريبت وNext.js',
          slug: 'full-stack-typescript-masterclass',
          storePrice: 14900, // $149.00 USD (in smallest unit)
          priceInUSD: 14900,
          priceInUSDEnabled: true,
          priceInUSDCompareAtPrice: 19900,
          priceInEUR: 13900,
          priceInEUREnabled: true,
          priceInEURCompareAtPrice: 18400,
          priceInGBP: 11900,
          priceInGBPEnabled: true,
          priceInGBPCompareAtPrice: 15900,
          level: 'intermediate',
          maxSeats: 100,
          instructorName: 'Sarah Jenkins',
          durationHours: 24,
          summaryEn:
            'Comprehensive project-based training on Next.js 16 App Router, TypeScript, and modern full-stack architectures.',
          summaryAr:
            'تدريب تطبيقي شامل على Next.js 16 App Router وTypeScript وبنى الأنظمة الحديثة المتكاملة.',
        },
        {
          titleEn: 'AI Agent Engineering & Payload CMS Architecture',
          titleAr: 'هندسة وكلاء الذكاء الاصطناعي وبنية Payload CMS',
          slug: 'ai-agent-engineering-payload-cms',
          storePrice: 19900, // $199.00 USD
          priceInUSD: 19900,
          priceInUSDEnabled: true,
          priceInUSDCompareAtPrice: 24900,
          priceInEUR: 18400,
          priceInEUREnabled: true,
          priceInEURCompareAtPrice: 22900,
          priceInGBP: 15900,
          priceInGBPEnabled: true,
          priceInGBPCompareAtPrice: 19900,
          level: 'advanced',
          maxSeats: 50,
          instructorName: 'Dr. Tariq Mansoor',
          durationHours: 32,
          summaryEn:
            'Advanced deep dive into autonomous coding agents, MCP integrations, and scalable Payload headless CMS design.',
          summaryAr:
            'دورة متقدمة في وكلاء البرمجة الذاتية وتكاملات MCP وتصميم منظومة Payload CMS الموسعة.',
        },
        {
          titleEn: 'Modern Web Development Fundamentals',
          titleAr: 'أساسيات تطوير الويب الحديث',
          slug: 'modern-web-development-fundamentals',
          storePrice: 4900, // $49.00 USD
          priceInUSD: 4900,
          priceInUSDEnabled: true,
          priceInUSDCompareAtPrice: 7900,
          priceInEUR: 4500,
          priceInEUREnabled: true,
          priceInEURCompareAtPrice: 7200,
          priceInGBP: 3900,
          priceInGBPEnabled: true,
          priceInGBPCompareAtPrice: 6200,
          level: 'beginner',
          maxSeats: 200,
          instructorName: 'Elena Rostova',
          durationHours: 12,
          summaryEn:
            'Start your developer journey with HTML5, modern CSS, JavaScript fundamentals, and responsive UI foundations.',
          summaryAr:
            'ابدأ مسيرتك البرمجية مع HTML5 وCSS الحديثة وأساسيات JavaScript وتصميم واجهات المستخدم المتجاوبة.',
        },
      ]

      for (const course of sampleCourses) {
        const existing = await payload.find({
          collection: 'courses' as any,
          where: { slug: { equals: course.slug } },
          limit: 1,
          overrideAccess: true,
        })

        const courseData: any = {
          title: course.titleEn,
          slug: course.slug,
          status: 'published',
          level: course.level,
          maxSeats: course.maxSeats,
          instructorName: course.instructorName,
          durationHours: course.durationHours,
          summary: course.summaryEn,
          storePrice: course.storePrice,
          priceInUSD: course.priceInUSD,
          priceInUSDEnabled: course.priceInUSDEnabled,
          priceInUSDCompareAtPrice: course.priceInUSDCompareAtPrice,
          priceInEUR: course.priceInEUR,
          priceInEUREnabled: course.priceInEUREnabled,
          priceInEURCompareAtPrice: course.priceInEURCompareAtPrice,
          priceInGBP: course.priceInGBP,
          priceInGBPEnabled: course.priceInGBPEnabled,
          priceInGBPCompareAtPrice: course.priceInGBPCompareAtPrice,
        }

        if (existing.docs.length > 0) {
          if (!options.override) {
            skipped.push(`Course: ${course.slug}`)
            log(`  - Skipped existing course: "${course.titleEn}"`)
            continue
          }
          await payload.update({
            collection: 'courses' as any,
            id: existing.docs[0].id,
            data: courseData,
            locale: 'en',
            overrideAccess: true,
          })
          if (course.titleAr) {
            try {
              await payload.update({
                collection: 'courses' as any,
                id: existing.docs[0].id,
                data: {
                  title: course.titleAr,
                  summary: course.summaryAr,
                },
                locale: 'ar',
                overrideAccess: true,
              })
            } catch {}
          }
          log(`  ✓ Updated course: "${course.titleEn}"`)
        } else {
          const createdDoc = await payload.create({
            collection: 'courses' as any,
            data: courseData,
            locale: 'en',
            overrideAccess: true,
          })
          if (course.titleAr) {
            try {
              await payload.update({
                collection: 'courses' as any,
                id: createdDoc.id,
                data: {
                  title: course.titleAr,
                  summary: course.summaryAr,
                },
                locale: 'ar',
                overrideAccess: true,
              })
            } catch {}
          }
          log(`  + Created course: "${course.titleEn}" ($${(course.storePrice / 100).toFixed(2)})`)
        }
      }
      created.push('Courses: sample payable courses with USD, EUR, and GBP pricing')
    } catch (err: any) {
      errors.push(`Courses: ${err.message || String(err)}`)
    }
  }

  const message = `Mock content seeding complete: ${created.length} operations created, ${skipped.length} skipped, ${errors.length} errors.`
  log(`\n🎉 ${message}\n`)

  return {
    success: errors.length === 0,
    created,
    skipped,
    errors,
    message,
  }
}

export default seedMockData
