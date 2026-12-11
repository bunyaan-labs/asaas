import type { Payload } from 'payload'
import { createRichLexical, docUrl, pluginReadmeUrl } from './helpers'

interface BlogCategorySpec {
  slug: string
  title: string
  color: string
}

const BLOG_CATEGORIES: BlogCategorySpec[] = [
  { slug: 'development', title: 'Development', color: '#38bdf8' },
  { slug: 'e-commerce', title: 'E-commerce', color: '#10b981' },
  { slug: 'cms-content-management', title: 'CMS & Content Management', color: '#8b5cf6' },
  { slug: 'product-updates', title: 'Product Updates', color: '#f59e0b' },
  { slug: 'tutorials', title: 'Tutorials', color: '#06b6d4' },
]

export async function ensureBlogCategories(
  payload: Payload,
  log: (msg: string) => void = console.log,
  override = false,
): Promise<Record<string, string>> {
  const existingRoot = await payload.find({
    collection: 'categories' as any,
    where: { slug: { equals: 'posts' }, parent: { exists: false } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })

  let rootId: string
  if (existingRoot.docs.length > 0) {
    rootId = String(existingRoot.docs[0].id)
  } else {
    const bySlugOnly = await payload.find({
      collection: 'categories' as any,
      where: { slug: { equals: 'posts' } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    if (bySlugOnly.docs.length > 0) {
      rootId = String(bySlugOnly.docs[0].id)
    } else {
      const createdRoot = await payload.create({
        collection: 'categories' as any,
        data: { title: 'Blog Categories', slug: 'posts', rootSlug: 'posts' } as any,
        overrideAccess: true,
      })
      rootId = String(createdRoot.id)
      log(`  + Created Blog Categories root (id: ${rootId})`)
    }
  }

  const categoryIds: Record<string, string> = {}

  for (const cat of BLOG_CATEGORIES) {
    const found = await payload.find({
      collection: 'categories' as any,
      where: { slug: { equals: cat.slug } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })

    if (found.docs.length > 0) {
      const id = String(found.docs[0].id)
      if (override) {
        await payload.update({
          collection: 'categories' as any,
          id,
          data: {
            title: cat.title,
            color: cat.color,
            parent: rootId,
            rootSlug: 'posts',
          } as any,
          overrideAccess: true,
        })
        log(`  ~ Updated blog category "${cat.title}" (${cat.slug})`)
      } else {
        log(`  - Skipped existing blog category "${cat.title}" (${cat.slug})`)
      }
      categoryIds[cat.slug] = id
    } else {
      const created = await payload.create({
        collection: 'categories' as any,
        data: {
          title: cat.title,
          slug: cat.slug,
          color: cat.color,
          parent: rootId,
          rootSlug: 'posts',
        } as any,
        overrideAccess: true,
      })
      categoryIds[cat.slug] = String(created.id)
      log(`  + Created blog category "${cat.title}" (${cat.slug})`)
    }
  }

  return categoryIds
}

export async function seedWebsiteBlogPosts(
  payload: Payload,
  mediaIds: Record<string, string>,
  categoryIds: Record<string, string>,
  log: (msg: string) => void = console.log,
  override = false,
): Promise<{ postIds: Record<string, string>; featuredPostId: string | undefined }> {
  const postsSpec = [
    {
      slug: 'why-modern-teams-launch-faster-on-asaas-foundation',
      title: {
        en: 'Stop Rebuilding Boilerplate: Why Modern Teams Launch Faster on Asaas',
        ar: 'توقف عن إعادة بناء الأساسيات: كيف تطلق الفرق مشاريعها أسرع مع منصة أساس',
      },
      categorySlug: 'product-updates',
      mediaKey: 'postCoverFoundation',
      publishedAt: new Date(Date.now() - 1 * 86400_000).toISOString(),
      excerpt: {
        en: 'Authentication, multi-currency commerce, bookings, visual editing, and multi-channel alerts usually cost months of setup. See how Asaas unifies them cleanly.',
        ar: 'عادةً ما يستغرق بناء المصادقة والتجارة الإلكترونية والحجوزات والمحرر المرئي شهوراً. تعرّف على كيف توحد منصة أساس كل ذلك في نواة واحدة مرنة.',
      },
      paragraphs: [
        {
          type: 'paragraph' as const,
          runs: [
            'Most digital products stall long before they reach customers. Teams spend weeks wiring sign-in flows, shopping carts, payment webhooks, multilingual text switching, email templates, and admin permissions before building a single unique feature.',
          ],
        },
        {
          type: 'heading' as const,
          tag: 'h2' as const,
          text: 'Free Open-Source Plugin Bridging Developers & Content Creators',
        },
        {
          type: 'paragraph' as const,
          runs: [
            'Asaas is a free, open-source plugin for Payload CMS created and maintained by ',
            { text: 'Bunyaan Ltd', url: 'https://bunyaan.io', newTab: true },
            ' (a registered UK company). While Payload CMS naturally leans toward developers, Asaas leans toward content creators — delivering visual blocks, inline editing, and a complete Admin Panel (so you never need to build another admin panel) while saving engineers months of boilerplate so they can focus on their core business.',
          ],
        },
        {
          type: 'paragraph' as const,
          runs: [
            'Together, Payload CMS + Asaas form the best modern WordPress alternative: you own 100% of the code, infrastructure, and data, secured by Better Auth. Inspect the ',
            {
              text: 'Asaas GitHub Repository',
              url: 'https://github.com/bunyaan-tech/Asaas',
              newTab: true,
            },
            ', read the ',
            { text: 'Asaas Architecture Guide', url: docUrl('1.1-architecture.md'), newTab: true },
            ', or browse the ',
            { text: 'Master Documentation Index', url: docUrl('index.md'), newTab: true },
            '.',
          ],
        },
      ],
    },
    {
      slug: 'ai-assisted-vibe-coding-with-asaas-agent-skills',
      title: {
        en: 'Built for Developers and Vibe Coders: AI-Ready Scaffolding Out of the Box',
        ar: 'مصممة للمطورين وبناة المشاريع بالذكاء الاصطناعي: جاهزية كاملة منذ اليوم الأول',
      },
      categorySlug: 'development',
      mediaKey: 'postCoverVibeCoding',
      publishedAt: new Date(Date.now() - 3 * 86400_000).toISOString(),
      excerpt: {
        en: 'How built-in architecture guides and AI assistant instructions help engineers and vibe coders generate clean blocks and collections in minutes.',
        ar: 'كيف تساعد ملفات التوجيه المدمجة وقواعد المساعدات البرمجية المطورين على إنشاء صفحات ومكونات جديدة بدقة وسرعة.',
      },
      paragraphs: [
        {
          type: 'paragraph' as const,
          runs: [
            'AI coding tools work best when a project follows clear conventions. When you start a project with Asaas, you get more than templates — your repository comes with structured agent guidelines and clear extension points built in.',
          ],
        },
        {
          type: 'heading' as const,
          tag: 'h2' as const,
          text: 'Focus on Your Product Differentiator',
        },
        {
          type: 'paragraph' as const,
          runs: [
            'Developers keep full control over custom collections, page blocks, custom dashboards, and external integrations while relying on battle-tested defaults for auth, SEO, media storage, and theming.',
          ],
        },
        {
          type: 'paragraph' as const,
          runs: [
            'Follow the step-by-step walkthrough in the ',
            {
              text: 'Project Setup Guide',
              url: docUrl('1.0-project-setup-guide.md'),
              newTab: true,
            },
            ' and customize plugin modules via ',
            {
              text: 'Plugin Ecosystem Controls',
              url: docUrl('1.2-plugin-ecosystem-controls.md'),
              newTab: true,
            },
            '.',
          ],
        },
      ],
    },
    {
      slug: 'multi-currency-ecommerce-and-shipping-zones-without-limits',
      title: {
        en: 'Launching Global Online Stores With Multi-Currency Pricing and Smart Shipping Zones',
        ar: 'إطلاق متاجر إلكترونية عالمية بتسعير متعدد العملات ومناطق شحن ذكية',
      },
      categorySlug: 'e-commerce',
      mediaKey: 'postCoverEcommerce',
      publishedAt: new Date(Date.now() - 5 * 86400_000).toISOString(),
      excerpt: {
        en: 'Manage product variations, compare-at pricing, customer reviews, payment gateways, subscriptions, and flexible delivery zones from one workspace.',
        ar: 'أدر خيارات المنتجات وتقييمات العملاء وبوابات الدفع والاشتراكات ومناطق الشحن من لوحة تحكم واحدة.',
      },
      paragraphs: [
        {
          type: 'paragraph' as const,
          runs: [
            'Growing stores quickly outgrow simple checkout buttons. Real commerce requires regional shipping rates, variant stock control, multi-currency transparency, customer order timelines, and verified product reviews.',
          ],
        },
        {
          type: 'heading' as const,
          tag: 'h2' as const,
          text: 'Complete Store Operations Inside One Admin Hub',
        },
        {
          type: 'paragraph' as const,
          runs: [
            'Administrators can edit inventory in bulk, configure Stripe, PayPal, Mollie, or Cash on Delivery, and organize products inside unlimited category trees without touching source code.',
          ],
        },
        {
          type: 'paragraph' as const,
          runs: [
            'Technical teams can review pricing precision, shipping calculation, and gateway webhooks in the ',
            {
              text: 'eCommerce Architecture Guide',
              url: docUrl('4.2-ecommerce-system.md'),
              newTab: true,
            },
            ' and ',
            {
              text: 'Shipping System Reference',
              url: docUrl('4.3-shipping-system.md'),
              newTab: true,
            },
            '.',
          ],
        },
      ],
    },
    {
      slug: 'visual-inline-editing-and-true-bilingual-rtl-publishing',
      title: {
        en: 'Visual Editing Meets Native Arabic RTL: Empowering Content Creators',
        ar: 'التحرير المرئي المباشر مع دعم كامل للغة العربية RTL: تمكين صنّاع المحتوى',
      },
      categorySlug: 'cms-content-management',
      mediaKey: 'postCoverCreatorsRtl',
      publishedAt: new Date(Date.now() - 8 * 86400_000).toISOString(),
      excerpt: {
        en: 'See how marketing and editorial teams edit headlines, swap images inline, compose rich articles, and switch effortlessly between English LTR and Arabic RTL.',
        ar: 'اكتشف كيف يقوم فريق المحتوى بتعديل النصوص والصور مباشرة على الصفحة ونشر مقالات ثنائية اللغة بسهولة.',
      },
      paragraphs: [
        {
          type: 'paragraph' as const,
          runs: [
            'Content teams should never have to file an engineering ticket just to refine a headline, swap a banner image, or translate a landing page into Arabic.',
          ],
        },
        {
          type: 'heading' as const,
          tag: 'h2' as const,
          text: 'Click, Edit, Switch Languages, and Publish',
        },
        {
          type: 'paragraph' as const,
          runs: [
            'With Frontend Inline Editing enabled, authorized editors update text and upload visuals directly inside live blocks — and every built-in component automatically mirrors alignment, icons, and spacing for RTL readers.',
          ],
        },
        {
          type: 'paragraph' as const,
          runs: [
            'Learn more in the ',
            {
              text: 'Frontend Inline Editing Guide',
              url: docUrl('5.4-frontend-inline-editing.md'),
              newTab: true,
            },
            ', ',
            {
              text: 'Locale & i18n Guide',
              url: docUrl('2.5-locale-and-i18n-system.md'),
              newTab: true,
            },
            ', and ',
            {
              text: '@bunyaan/payload-frontend-editor README',
              url: pluginReadmeUrl('frontend-editor'),
              newTab: true,
            },
            '.',
          ],
        },
      ],
    },
    {
      slug: 'connecting-service-bookings-with-omnichannel-alerts',
      title: {
        en: 'Tutorial: Running Appointment Bookings With Real-Time SMS, WhatsApp & Email Alerts',
        ar: 'دليل عملي: تشغيل حجوزات المواعيد مع إشعارات فورية عبر البريد والرسائل وواتساب',
      },
      categorySlug: 'tutorials',
      mediaKey: 'postCoverBooking',
      publishedAt: new Date(Date.now() - 11 * 86400_000).toISOString(),
      excerpt: {
        en: 'A practical overview of setting up bookable services, staff schedules, deposits, and instant notifications so customers never miss an appointment.',
        ar: 'نظرة عملية على إعداد الخدمات وجداول الموظفين والدفع المسبق والتنبيهات الفورية للعملاء والمدراء.',
      },
      paragraphs: [
        {
          type: 'paragraph' as const,
          runs: [
            'Service-based businesses — from clinics and consulting studios to fitness trainers — rely on reliable slot availability and timely reminders.',
          ],
        },
        {
          type: 'heading' as const,
          tag: 'h2' as const,
          text: 'Powered by Payload-Realtime Across Every Channel',
        },
        {
          type: 'paragraph' as const,
          runs: [
            'Asaas integrates seamlessly with our standalone Payload-Realtime plugin, giving developers and site owners ready infrastructure to activate WebSockets, in-app notifications, Web Push notifications, Telegram, WhatsApp, SMS, and Email — managed from one single place at affordable prices that directly support the free open-source Asaas project.',
          ],
        },
        {
          type: 'paragraph' as const,
          runs: [
            'Explore developer setup inside the ',
            {
              text: 'Reservations & Bookings Guide',
              url: docUrl('4.6-reservations-and-bookings.md'),
              newTab: true,
            },
            ' and ',
            {
              text: 'Notifications Architecture Guide',
              url: docUrl('6.0-notifications-and-alerts.md'),
              newTab: true,
            },
            '.',
          ],
        },
      ],
    },
    {
      slug: 'guarded-ai-copilot-operations-in-your-admin-panel',
      title: {
        en: 'Inside Our Experimental AI Copilot: Smart Assistance With Human Guardrails',
        ar: 'نظرة على مساعد الذكاء الاصطناعي التجريبي: ذكاء عملي بصلاحيات محكمة',
      },
      categorySlug: 'product-updates',
      mediaKey: 'postCoverAiExperimental',
      publishedAt: new Date(Date.now() - 14 * 86400_000).toISOString(),
      excerpt: {
        en: 'Bring your preferred AI model into Payload Admin for content drafting, catalog insights, and guarded administrative proposals under strict access control.',
        ar: 'اربط نماذج الذكاء الاصطناعي المفضلة لديك بلوحة التحكم للمساعدة في صياغة المحتوى والمهام الإدارية وفق صلاحيات واضحة ومراجعة بشرية.',
      },
      paragraphs: [
        {
          type: 'paragraph' as const,
          runs: [
            'AI in the admin panel should feel reliable, transparent, and firmly under administrator control — never a black box making unapproved changes to your production site.',
          ],
        },
        {
          type: 'heading' as const,
          tag: 'h2' as const,
          text: 'Experimental Plugin With Clear Permission Controls',
        },
        {
          type: 'paragraph' as const,
          runs: [
            'Our optional `@bunyaan/payload-ai` package (currently Experimental `v0.0.1`) introduces collection-aware assistance, RAG knowledge-base grounding, and approval diffs so editors always review actions before applying changes.',
          ],
        },
        {
          type: 'paragraph' as const,
          runs: [
            'Read the full integration specification in the ',
            {
              text: 'AI Copilot Integration Guide',
              url: docUrl('7.0-ai-copilot-integration.md'),
              newTab: true,
            },
            ' and ',
            { text: '@bunyaan/payload-ai README', url: pluginReadmeUrl('ai'), newTab: true },
            '.',
          ],
        },
      ],
    },
  ]

  const postIds: Record<string, string> = {}

  for (const post of postsSpec) {
    const existing = await payload.find({
      collection: 'posts' as any,
      where: { slug: { equals: post.slug } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })

    const catId = categoryIds[post.categorySlug]
    const heroImageId = mediaIds[post.mediaKey]

    const enData: Record<string, any> = {
      title: post.title.en,
      slug: post.slug,
      generateSlug: false,
      _status: 'published',
      publishedAt: post.publishedAt,
      categories: catId ? [catId] : [],
      ...(heroImageId ? { heroImage: heroImageId } : {}),
      content: createRichLexical(post.paragraphs, 'ltr'),
      meta: {
        title: post.title.en,
        description: post.excerpt.en,
        ...(heroImageId ? { image: heroImageId } : {}),
      },
    }

    let docId: string
    if (existing.docs.length > 0) {
      docId = String(existing.docs[0].id)
      if (!override) {
        log(`  - Skipped existing blog post "${post.slug}"`)
        postIds[post.slug] = docId
        continue
      }
      await payload.update({
        collection: 'posts' as any,
        id: docId,
        locale: 'en',
        data: enData,
        overrideAccess: true,
      })
      log(`  ~ Updated blog post "${post.slug}" [en]`)
    } else {
      const created = await payload.create({
        collection: 'posts' as any,
        locale: 'en',
        data: enData,
        overrideAccess: true,
      })
      docId = String(created.id)
      log(`  + Created blog post "${post.slug}" [en]`)
    }

    // Update Arabic localized fields without clobbering shared rich-text `content`
    await payload.update({
      collection: 'posts' as any,
      id: docId,
      locale: 'ar',
      data: {
        title: post.title.ar,
        slug: post.slug,
        generateSlug: false,
        _status: 'published',
        meta: {
          title: post.title.ar,
          description: post.excerpt.ar,
        },
      } as any,
      overrideAccess: true,
    })

    postIds[post.slug] = docId
  }

  return {
    postIds,
    featuredPostId: postIds['why-modern-teams-launch-faster-on-asaas-foundation'],
  }
}

export async function seedWebsiteFaqs(
  payload: Payload,
  log: (msg: string) => void = console.log,
  override = false,
): Promise<void> {
  const faqItems = [
    {
      en: {
        question: 'Is Asaas free and open-source, and who created and maintains it?',
        answer:
          'Yes. Asaas is a free, open-source plugin for Payload CMS hosted at https://github.com/bunyaan-tech/Asaas. It is created and maintained by Bunyaan Ltd, a registered UK company (https://bunyaan.io), with all rights reserved for Bunyaan Ltd.',
      },
      ar: {
        question: 'هل إضافة أساس مجانية ومفتوحة المصدر، ومن أنشأها ويتولى صيانتها؟',
        answer:
          'نعم، أساس هي إضافة مجانية ومفتوحة المصدر بالكامل لنظام Payload CMS ومتوفرة على GitHub عبر https://github.com/bunyaan-tech/Asaas. الإضافة من تطوير وصيانة شركة بنيان المحدودة (Bunyaan Ltd) المسجلة في المملكة المتحدة (https://bunyaan.io)، وجميع الحقوق محفوظة لشركة Bunyaan Ltd.',
      },
    },
    {
      en: {
        question: 'How does Asaas bridge the gap between developers and content creators?',
        answer:
          'While Payload CMS naturally leans more toward developers, Asaas leans toward content creators — giving marketing and editorial teams ready visual blocks, inline frontend editing, bilingual RTL publishing, and a complete Admin Panel, while eliminating repetitive boilerplate so developers can focus on core business logic.',
      },
      ar: {
        question: 'كيف تسد إضافة أساس الفجوة بين المطورين وصنّاع المحتوى؟',
        answer:
          'بينما يميل نظام Payload CMS بطبيعته نحو المطورين، تمنح إضافة أساس الأولوية لتجربة صنّاع المحتوى عبر مكونات بصرية جاهزة، ومحرر مباشر على الواجهة، ونشر ثنائي اللغة RTL، ولوحة تحكم متكاملة — وفي الوقت نفسه تخلّص المطورين من كتابة الأكواد المتكررة ليركّزوا على جوهر المشروع.',
      },
    },
    {
      en: {
        question: 'Why is Payload CMS + Asaas the best modern WordPress alternative?',
        answer:
          'Payload CMS + Asaas is built on modern technologies (Next.js 16, React 19, TypeScript, and Payload v3), delivers rich features out of the box (eCommerce, Bookings, Auth, Notifications, SEO, Bilingual RTL) without fragile plugin bloat, and guarantees you own your code, own your infrastructure, and own your data.',
      },
      ar: {
        question: 'لماذا يُعد Payload CMS + أساس أفضل بديل عصري لووردبريس؟',
        answer:
          'لأنه مبني على تقنيات حديثة (Next.js 16 وReact 19 وTypeScript وPayload v3)، ويمنحك ميزات غنية جاهزة من اليوم الأول دون فوضى الإضافات المتعارضة، مع ضمان ملكيتك الكاملة للكود البرمجي والبنية التحتية والبيانات.',
      },
    },
    {
      en: {
        question:
          'Do I own the code, infrastructure, and data — and can I customize both in Admin and code?',
        answer:
          'Yes. With Asaas you own the code, you own the infrastructure, and you own the data. You can customize branding, themes, layouts, and visibility inside the Admin Panel and also customize anything in code — using an Asaas project exactly like any standard Payload CMS project.',
      },
      ar: {
        question:
          'هل أمتلك الكود والبنية التحتية والبيانات، وهل يمكن التخصيص من لوحة التحكم وبالكود؟',
        answer:
          'نعم بالكامل. مع أساس أنت تملك الكود وتملك البنية التحتية وتملك البيانات. يمكنك تخصيص الهوية والألوان والصفحات من لوحة التحكم، كما يمكنك تعديل وتوسيع أي شيء برمجياً والتعامل مع مشروع أساس مثل أي مشروع Payload CMS قياسي.',
      },
    },
    {
      en: {
        question: 'Do I need to build another Admin Panel for my project?',
        answer:
          'No. The Asaas Admin Panel is fully featured and contains everything you need out of the box — content pages, products, orders, shipping zones, bookings, user accounts, role permissions, themes, notifications, and analytics — so you never need to build a separate admin panel.',
      },
      ar: {
        question: 'هل أحتاج إلى بناء لوحة تحكم إضافية لمشروعي؟',
        answer:
          'إطلاقاً. تحتوي لوحة تحكم أساس على جميع الميزات والأدوات التي تحتاجها لإدارة المحتوى والمتجر والطلبات والشحن والحجوزات والمستخدمين والصلاحيات والإشعارات بشكل متكامل، لذا لن تحتاج لبناء أي لوحة تحكم أخرى.',
      },
    },
    {
      en: {
        question: 'Can the supported plugins be used independently without Asaas installed?',
        answer:
          'Yes. Every supported plugin in our ecosystem — including @bunyaan/payload-frontend-editor, @bunyaan/payload-social, Payload-Realtime, @bunyaan/payload-marketing, @bunyaan/payload-gamifications, @bunyaan/payload-categorization, and @bunyaan/payload-ai — can be installed and used independently in any Payload CMS project without requiring Asaas.',
      },
      ar: {
        question: 'هل يمكن استخدام الإضافات المدعومة بشكل مستقل دون تثبيت إضافة أساس؟',
        answer:
          'نعم. جميع الإضافات المدعومة ضمن منظومتنا (مثل المحرر المرئي، والتفاعل الاجتماعي، وPayload-Realtime، والتسويق، والشارات، والتصنيفات، والذكاء الاصطناعي) يمكن استخدامها بشكل مستقل تماماً في أي مشروع Payload CMS دون الحاجة لتثبيت أساس.',
      },
    },
    {
      en: {
        question: 'How fast can developers start a project using create-asaas-app?',
        answer:
          'Run `npx create-asaas-app@latest`, connect your MongoDB database (DATABASE_URL) and S3/R2 cloud storage credentials in `.env`, and run `pnpm dev`. Detailed setup instructions are available on our How to Build page (/how-to-build) and our GitHub documentation at https://github.com/bunyaan-tech/Asaas.',
      },
      ar: {
        question: 'كم من الوقت يحتاج المطور لبدء مشروع جديد باستخدام create-asaas-app؟',
        answer:
          'خلال دقائق فقط عبر أمر `npx create-asaas-app@latest`، ثم ربط قاعدة بيانات MongoDB وتخزين السحابة S3 في ملف `.env` وتشغيل `pnpm dev`. الخطوات المرتبة موضحة في صفحة «كيف تبني مشروعك» (/how-to-build) وفي التوثيق الرئيسي على GitHub.',
      },
    },
    {
      en: {
        question: 'How does Better Auth secure logins, account management, and access control?',
        answer:
          'Asaas integrates Better Auth to power secure authentication, full account management, access control, and an extensible role-based permission system (admin, editor, customer, plus custom roles) across your entire application.',
      },
      ar: {
        question: 'كيف يوفّر Better Auth المصادقة وإدارة الحسابات ونظام الصلاحيات؟',
        answer:
          'تعتمد أساس على Better Auth لتوفير تسجيل دخول آمن، وإدارة متكاملة لحسابات المستخدمين، وتحكم دقيق بالوصول، ونظام أدوار وصلاحيات قابل للتوسيع حسب متطلبات مشروعك.',
      },
    },
    {
      en: {
        question: 'What is Payload-Realtime and how does it support the Asaas project?',
        answer:
          'Payload-Realtime provides developers and site owners with ready infrastructure for real-time communication and alerts via WebSockets, In-App notifications, Web Push notifications, Telegram, WhatsApp, SMS, and Email — managed from one single place at affordable prices. Using its managed service directly supports the free open-source Asaas project.',
      },
      ar: {
        question: 'ما هي إضافة Payload-Realtime وكيف تدعم مشروع أساس؟',
        answer:
          'توفر إضافة Payload-Realtime للمطورين وأصحاب المواقع البنية التحتية الجاهزة لتفعيل الإشعارات والتواصل الفوري عبر WebSockets وإشعارات التطبيق والمتصفح Web Push وتيليجرام وواتساب والرسائل النصية SMS والبريد الإلكتروني وإدارة الاشتراك من مكان واحد وبأسعار مناسبة، ويساهم استخدامها مباشرة في دعم استمرار مشروع أساس المجاني.',
      },
    },
    {
      en: {
        question: 'Does Asaas support English, Arabic, and RTL layouts cleanly?',
        answer:
          'Yes. Multilingual localization and automatic LTR/RTL layout switching are built directly into pages, blocks, navigation, emails, forms, stores, and bookings from day one.',
      },
      ar: {
        question: 'هل تدعم منصة أساس اللغتين العربية والإنجليزية واتجاه RTL بشكل كامل؟',
        answer:
          'نعم. دعم تعدد اللغات والتحويل التلقائي بين LTR وRTL مدمج في جميع الصفحات والمكونات والقوائم والمتجر الإلكتروني ونظام الحجوزات منذ اللحظة الأولى.',
      },
    },
    {
      en: {
        question: 'How can I support the open-source Asaas project?',
        answer:
          'You can support us in 10 ways detailed on /support-us: contribute code on GitHub (https://github.com/bunyaan-tech/Asaas), report errors, suggest features, share feedback, spread the word, recommend Asaas to others, write a testimonial, purchase a product in our store (testing our live eCommerce system while supporting us), sponsor us on GitHub, or book a demo, consultation, or troubleshooting session.',
      },
      ar: {
        question: 'كيف يمكنني دعم مشروع أساس مفتوح المصدر؟',
        answer:
          'يمكنك دعمنا بعدة طرق موضحة في صفحة /support-us: المساهمة في مستودع GitHub، الإبلاغ عن الأخطاء، اقتراح ميزات جديدة، تقديم ملاحظاتك، نشر المشروع والتوصية به للآخرين، كتابة شهادة تجربة، شراء منتجات متجرنا (لتجربة نظام التجارة الإلكترونية ودعمنا في الوقت نفسه)، التبرع عبر صفحة الدعم على GitHub، أو حجز جلسة عرض أو استشارة أو حل مشكلات.',
      },
    },
    {
      en: {
        question: 'Can we book a consultation or hire Bunyaan Ltd to build our project with Asaas?',
        answer:
          'Yes. Visit our Work With Us page (/work-with-us) or Bunyaan Ltd (https://bunyaan.io) to book pre- or post-development consultations, or hire our core UK engineering team for high-quality, architecture-proven production builds rather than fragile AI vibe coding.',
      },
      ar: {
        question: 'هل يمكننا حجز استشارة أو توظيف شركة Bunyaan Ltd لتطوير مشروعنا باستخدام أساس؟',
        answer:
          'بكل تأكيد. تفضل بزيارة صفحة «اعمل معنا» (/work-with-us) أو موقع شركة Bunyaan Ltd (https://bunyaan.io) لحجز استشارة تقنية قبل أو بعد التطوير أو التعاقد مع فريقنا لبناء مشروعك بجودة هندسية موثوقة ومختبرة بعيداً عن هشة الحلول السريعة.',
      },
    },
  ]

  const existingFaqs = await payload.find({
    collection: 'faqs' as any,
    limit: 200,
    locale: 'all',
    depth: 0,
    overrideAccess: true,
  })

  const byQuestionEn = new Map<string, string>()
  for (const doc of existingFaqs.docs as any[]) {
    const qEn =
      typeof doc.question === 'object'
        ? doc.question?.en
        : typeof doc.question === 'string'
          ? doc.question
          : null
    if (qEn) byQuestionEn.set(qEn, String(doc.id))
  }

  if (override) {
    const activeQuestionsEn = new Set(faqItems.map((item) => item.en.question))
    for (const doc of existingFaqs.docs as any[]) {
      const qEn =
        typeof doc.question === 'object'
          ? doc.question?.en
          : typeof doc.question === 'string'
            ? doc.question
            : null
      if (qEn && !activeQuestionsEn.has(qEn)) {
        await payload.delete({
          collection: 'faqs' as any,
          id: String(doc.id),
          overrideAccess: true,
        })
        log(`  - Removed outdated FAQ "${qEn.slice(0, 42)}..."`)
      }
    }
  }

  for (const item of faqItems) {
    const existingId = byQuestionEn.get(item.en.question)
    if (existingId) {
      if (!override) {
        log(`  - Skipped existing FAQ "${item.en.question.slice(0, 42)}..."`)
        continue
      }
      await payload.update({
        collection: 'faqs' as any,
        id: existingId,
        locale: 'en',
        data: { question: item.en.question, answer: item.en.answer } as any,
        overrideAccess: true,
      })
      await payload.update({
        collection: 'faqs' as any,
        id: existingId,
        locale: 'ar',
        data: { question: item.ar.question, answer: item.ar.answer } as any,
        overrideAccess: true,
      })
      log(`  ~ Updated FAQ "${item.en.question.slice(0, 42)}..."`)
    } else {
      const created = await payload.create({
        collection: 'faqs' as any,
        locale: 'en',
        data: { question: item.en.question, answer: item.en.answer } as any,
        overrideAccess: true,
      })
      await payload.update({
        collection: 'faqs' as any,
        id: created.id,
        locale: 'ar',
        data: { question: item.ar.question, answer: item.ar.answer } as any,
        overrideAccess: true,
      })
      log(`  + Created FAQ "${item.en.question.slice(0, 42)}..."`)
    }
  }
}
