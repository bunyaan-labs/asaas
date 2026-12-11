import type { Payload } from 'payload'
import { toSmallestUnit } from '@/core'
import { seedDefaultPageTemplates } from './seedDefaultPageTemplates'

export interface DemoSeedResult {
  success: boolean
  created: string[]
  skipped: string[]
  errors: string[]
  message: string
}

function createLexicalContent(text: string, direction: 'ltr' | 'rtl' = 'ltr') {
  return {
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction,
      children: [
        {
          type: 'paragraph',
          format: '',
          indent: 0,
          version: 1,
          direction,
          textFormat: 0,
          children: [
            {
              type: 'text',
              detail: 0,
              format: 0,
              mode: 'normal',
              style: '',
              text,
              version: 1,
            },
          ],
        },
      ],
    },
  }
}

export async function seedDemoContent(
  payload: Payload,
  options: { locale?: string; override?: boolean } = {},
): Promise<DemoSeedResult> {
  const created: string[] = []
  const skipped: string[] = []
  const errors: string[] = []

  // ── 0. Default Page Templates (non-destructive unless override) ───────────
  try {
    await seedDefaultPageTemplates(payload, { override: options.override })
  } catch (err: any) {
    errors.push(`Page templates: ${err.message || String(err)}`)
  }

  // ── 1. Categories (shared) ────────────────────────────────────────────────
  const categoriesData = [
    { title: { en: 'Technology', ar: 'التقنية' }, slug: 'technology', color: '#6366f1' },
    { title: { en: 'Business', ar: 'الأعمال' }, slug: 'business', color: '#0ea5e9' },
    { title: { en: 'Design', ar: 'التصميم' }, slug: 'design', color: '#f59e0b' },
    { title: { en: 'Health', ar: 'الصحة' }, slug: 'health', color: '#22c55e' },
    { title: { en: 'Lifestyle', ar: 'أسلوب الحياة' }, slug: 'lifestyle', color: '#ec4899' },
  ]

  const categoryMap = new Map<string, string>()

  for (const cat of categoriesData) {
    try {
      const existing = await payload.find({
        collection: 'categories',
        where: { slug: { equals: cat.slug } },
        limit: 1,
        overrideAccess: true,
      })

      if (existing.docs.length > 0) {
        categoryMap.set(cat.slug, String(existing.docs[0].id))
        skipped.push(`Category: ${cat.slug}`)
      } else {
        const createdDoc = await payload.create({
          collection: 'categories',
          data: {
            title: cat.title.en,
            slug: cat.slug,
            color: cat.color,
          } as any,
          locale: 'en',
          overrideAccess: true,
        })

        if (cat.title.ar) {
          try {
            await payload.update({
              collection: 'categories',
              id: createdDoc.id,
              data: {
                title: cat.title.ar,
              } as any,
              locale: 'ar',
              overrideAccess: true,
            })
          } catch {}
        }

        categoryMap.set(cat.slug, String(createdDoc.id))
        created.push(`Category: ${cat.slug}`)
      }
    } catch (err: any) {
      errors.push(`Category ${cat.slug}: ${err.message || String(err)}`)
    }
  }

  // ── 2. Posts (6 bilingual articles) ───────────────────────────────────────
  const postsData = [
    {
      title: { en: 'Building with Payload CMS v3', ar: 'البناء باستخدام Payload CMS v3' },
      slug: 'building-with-payload-v3',
      category: 'technology',
      readingTime: 5,
      bodyEn:
        'Payload CMS v3 represents a massive leap forward for modern web development, running natively inside the Next.js App Router. This unified architecture eliminates the boundary between CMS backend and frontend application, giving developers unprecedented speed and type safety.',
      bodyAr:
        'يمثل Payload CMS v3 قفزة نوعية في تطوير الويب الحديث، حيث يعمل أصلياً داخل Next.js App Router. هذه البنية الموحدة تلغي الحاجة لفصل الخادم عن الواجهة الأمامية، مما يوفر سرعة استثنائية وأماناً متكاملاً للأنواع البرمجية.',
    },
    {
      title: { en: 'Design Systems for Scale', ar: 'أنظمة التصميم للتوسع المستمر' },
      slug: 'design-systems-for-scale',
      category: 'design',
      readingTime: 7,
      bodyEn:
        'A comprehensive design system is the backbone of any scalable enterprise application. Learn how design tokens, accessible components, and unified guidelines empower multidisciplinary teams to deliver cohesive user experiences.',
      bodyAr:
        'نظام التصميم الشامل هو العمود الفقري لأي تطبيق مؤسسي قابل للتوسع. تعرف على كيفية مساهمة الرموز التصميمية والمكونات سهلة الوصول في مساعدة الفرق متعددة التخصصات على تقديم تجارب متناسقة ومبهرة.',
    },
    {
      title: { en: 'Ecommerce Trends in 2026', ar: 'اتجاهات التجارة الإلكترونية لعام 2026' },
      slug: 'ecommerce-trends-2026',
      category: 'business',
      readingTime: 6,
      bodyEn:
        'From AI-driven personalized product discovery to zero-friction one-click checkout flows, discover the key innovations shaping the future of global online commerce.',
      bodyAr:
        'من تجارب التسوق المخصصة بالذكاء الاصطناعي إلى آليات الدفع الفوري بنقرة واحدة، استكشف أبرز الابتكارات التي تشكل مستقبل التجارة الرقمية العالمية.',
    },
    {
      title: { en: 'Mindful Productivity', ar: 'الإنتاجية الواعية وإدارة الطاقة' },
      slug: 'mindful-productivity',
      category: 'lifestyle',
      readingTime: 4,
      bodyEn:
        'True productivity is not about cramming more tasks into the day, but managing your cognitive energy and focusing deeply on high-leverage outcomes.',
      bodyAr:
        'الإنتاجية الحقيقية لا تعني حشر المزيد من المهام في يومك، بل إدارة طاقتك الذهنية والتركيز العميق على النتائج ذات التأثير الأعلى.',
    },
    {
      title: { en: 'Healthcare AI Revolution', ar: 'ثورة الذكاء الاصطناعي في الرعاية الصحية' },
      slug: 'healthcare-ai-revolution',
      category: 'health',
      readingTime: 8,
      bodyEn:
        'Machine learning algorithms are assisting diagnosticians, streamlining clinic workflows, and predicting patient wellness outcomes with remarkable precision.',
      bodyAr:
        'تساعد خوارزميات التعلم الآلي الأطباء في التشخيص الدقيق، وتسهيل سير العمل في العيادات، والتنبؤ بصحة المرضى بدرجات دقة مذهلة.',
    },
    {
      title: { en: 'RTL Websites: A Deep Dive', ar: 'مواقع RTL: دراسة معمقة وتجارب عملية' },
      slug: 'rtl-websites-deep-dive',
      category: 'technology',
      readingTime: 6,
      bodyEn:
        'Building fully bidirectional websites requires careful attention to logical CSS properties, reading patterns, and cultural iconography.',
      bodyAr:
        'يتطلب بناء مواقع ثنائية الاتجاه اهتماماً دقيقاً بخصائص CSS المنطقية، وأنماط القراءة البصرية، والدلالات الثقافية للأيقونات والتخطيط.',
    },
  ]

  for (const post of postsData) {
    try {
      const existing = await payload.find({
        collection: 'posts',
        where: { slug: { equals: post.slug } },
        limit: 1,
        overrideAccess: true,
      })

      if (existing.docs.length > 0) {
        skipped.push(`Post: ${post.slug}`)
      } else {
        const catId = categoryMap.get(post.category)
        const doc = await payload.create({
          collection: 'posts',
          data: {
            title: post.title.en,
            slug: post.slug,
            _status: 'published',
            publishedAt: new Date().toISOString(),
            categories: catId ? [catId] : [],
            readingTime: `${post.readingTime} min read`,
            content: createLexicalContent(post.bodyEn, 'ltr') as any,
          },
          locale: 'en',
          overrideAccess: true,
        })

        if (post.title.ar) {
          try {
            await payload.update({
              collection: 'posts',
              id: doc.id,
              data: {
                title: post.title.ar,
                content: createLexicalContent(post.bodyAr, 'rtl') as any,
              },
              locale: 'ar',
              overrideAccess: true,
            })
          } catch {}
        }

        created.push(`Post: ${post.slug}`)
      }
    } catch (err: any) {
      errors.push(`Post ${post.slug}: ${err.message || String(err)}`)
    }
  }

  // ── 3. Products (8 bilingual products) ────────────────────────────────────
  const productsData = [
    {
      name: { en: 'Pro Wireless Headphones', ar: 'سماعات لاسلكية احترافية' },
      slug: 'pro-wireless-headphones',
      price: 149,
      category: 'technology',
      descriptionEn: 'High-fidelity audio with active noise cancellation and 30-hour battery life.',
      descriptionAr: 'صوت عالي الدقة مع ميزة إلغاء الضوضاء النشطة وبطارية تدوم حتى 30 ساعة.',
    },
    {
      name: { en: 'Ergonomic Keyboard', ar: 'لوحة مفاتيح مريحة' },
      slug: 'ergonomic-keyboard',
      price: 89,
      category: 'technology',
      descriptionEn: 'Split design mechanical keyboard designed to prevent wrist strain.',
      descriptionAr: 'لوحة مفاتيح ميكانيكية بتصميم منقسم مصممة لمنع إجهاد المعصم أثناء العمل.',
    },
    {
      name: { en: 'Leather Business Planner', ar: 'مخطط أعمال من الجلد' },
      slug: 'leather-business-planner',
      price: 45,
      category: 'business',
      descriptionEn: 'Handcrafted genuine leather journal with undated monthly and weekly spreads.',
      descriptionAr: 'دفتر جلدي فاخر مصنوع يدوياً يتضمن صفحات تخطيط أسبوعية وشهرية غير مؤرخة.',
    },
    {
      name: { en: 'Premium Notebook Set', ar: 'مجموعة دفاتر مميزة' },
      slug: 'premium-notebook-set',
      price: 29,
      category: 'business',
      descriptionEn: 'Pack of three linen-bound notebooks with 120gsm fountain-pen friendly paper.',
      descriptionAr:
        'مجموعة من ثلاثة دفاتر مغلفة بالكتان مع ورق عالي الجودة مناسب للأقلام السائلة.',
    },
    {
      name: { en: 'UI Design Masterclass', ar: 'دورة تصميم UI احترافية' },
      slug: 'ui-design-masterclass',
      price: 199,
      category: 'design',
      descriptionEn:
        'Complete 20-hour video course covering design systems, typography, and UX layout.',
      descriptionAr:
        'دورة فيديو شاملة مدتها 20 ساعة تغطي أنظمة التصميم، والخطوط، وهيكلة تجربة المستخدم.',
    },
    {
      name: { en: 'Brand Identity Kit', ar: 'حزمة هوية العلامة التجارية' },
      slug: 'brand-identity-kit',
      price: 79,
      category: 'design',
      descriptionEn:
        'Production-ready Figma templates for logos, color palettes, and social assets.',
      descriptionAr: 'قوالب Figma جاهزة للاستخدام للشعارات، ولوحات الألوان، ومواد وسائل التواصل.',
    },
    {
      name: { en: 'Wellness Journal', ar: 'مجلة الصحة والعافية' },
      slug: 'wellness-journal',
      price: 25,
      category: 'health',
      descriptionEn: 'Daily reflection and habit tracking journal designed for mental clarity.',
      descriptionAr: 'دفتر متابعة العادات والتأمل اليومي مصمم لتعزيز الصفاء الذهني والصحة.',
    },
    {
      name: { en: 'Meditation Timer Device', ar: 'جهاز مؤقت التأمل' },
      slug: 'meditation-timer-device',
      price: 59,
      category: 'health',
      descriptionEn: 'Minimalist ambient timer with soothing acoustic chime sounds.',
      descriptionAr: 'جهاز مؤقت هادئ بتصميم بسيط وأصوات رنين صوتية ناعمة للاسترخاء.',
    },
  ]

  for (const prod of productsData) {
    try {
      const existing = await payload.find({
        collection: 'products' as any,
        where: { slug: { equals: prod.slug } },
        limit: 1,
        overrideAccess: true,
      })

      if (existing.docs.length > 0) {
        skipped.push(`Product: ${prod.slug}`)
      } else {
        const catId = categoryMap.get(prod.category)
        const doc = await payload.create({
          collection: 'products' as any,
          data: {
            title: prod.name.en,
            slug: prod.slug,
            priceInUSD: toSmallestUnit(prod.price, 'USD'),
            priceInUSDEnabled: true,
            priceInEUR: toSmallestUnit(Math.round(prod.price * 0.92 * 100) / 100, 'EUR'),
            priceInEUREnabled: true,
            priceInGBP: toSmallestUnit(Math.round(prod.price * 0.79 * 100) / 100, 'GBP'),
            priceInGBPEnabled: true,
            inventory: 50,
            _status: 'published',
            categories: catId ? [catId] : [],
            description: createLexicalContent(prod.descriptionEn, 'ltr') as any,
          },
          locale: 'en',
          overrideAccess: true,
        })

        if (prod.name.ar) {
          try {
            await payload.update({
              collection: 'products' as any,
              id: doc.id,
              data: {
                title: prod.name.ar,
                description: createLexicalContent(prod.descriptionAr, 'rtl') as any,
              },
              locale: 'ar',
              overrideAccess: true,
            })
          } catch {}
        }

        created.push(`Product: ${prod.slug}`)
      }
    } catch (err: any) {
      errors.push(`Product ${prod.slug}: ${err.message || String(err)}`)
    }
  }

  // ── 4. Services (4 bilingual services) ────────────────────────────────────
  const servicesData = [
    {
      name: { en: 'Strategic Consulting Session', ar: 'جلسة استشارية استراتيجية' },
      slug: 'strategic-consulting-session',
      duration: 60,
      price: 250,
      businessType: 'consultation',
      descEn: '1-on-1 strategy session with a senior technology & growth consultant.',
      descAr: 'جلسة استراتيجية فردية مع مستشار أول في التقنية وتطوير الأعمال.',
    },
    {
      name: { en: 'UI/UX Design Review', ar: 'مراجعة وتدقيق تصميم UI/UX' },
      slug: 'ui-ux-design-review',
      duration: 45,
      price: 120,
      businessType: 'consultation',
      descEn: 'Detailed usability, accessibility, and visual polish evaluation for your app.',
      descAr: 'تقييم شامل لسهولة الاستخدام، وإمكانية الوصول، والجودة البصرية لتطبيقك.',
    },
    {
      name: { en: 'Technical Code Audit', ar: 'تدقيق الكود المعماري والتقني' },
      slug: 'technical-code-audit',
      duration: 90,
      price: 350,
      businessType: 'general',
      descEn: 'In-depth code quality, security, and performance architecture assessment.',
      descAr: 'فحص معمق لجودة الكود البرمجي، والأمان، والأداء المعماري لتطبيقك.',
    },
    {
      name: { en: 'Wellness Coaching Call', ar: 'جلسة تدريب وتطوير شخصي' },
      slug: 'wellness-coaching-call',
      duration: 30,
      price: 80,
      businessType: 'consultation',
      descEn: 'Personalized wellness and stress management coaching session.',
      descAr: 'جلسة تدريب مخصصة لتعزيز العافية، والتوازن النفسي، وإدارة ضغوط الحياة.',
    },
  ]

  const serviceIds: string[] = []

  for (const s of servicesData) {
    try {
      const existing = await payload.find({
        collection: 'services' as any,
        where: { slug: { equals: s.slug } },
        limit: 1,
        overrideAccess: true,
      })

      if (existing.docs.length > 0) {
        serviceIds.push(String(existing.docs[0].id))
        skipped.push(`Service: ${s.slug}`)
      } else {
        const doc = await payload.create({
          collection: 'services' as any,
          data: {
            name: s.name.en,
            slug: s.slug,
            duration: s.duration,
            price: s.price,
            currency: 'USD',
            businessType: s.businessType,
            active: true,
            shortDescription: s.descEn,
          },
          locale: 'en',
          overrideAccess: true,
        })

        if (s.name.ar) {
          try {
            await payload.update({
              collection: 'services' as any,
              id: doc.id,
              data: {
                name: s.name.ar,
                shortDescription: s.descAr,
              },
              locale: 'ar',
              overrideAccess: true,
            })
          } catch {}
        }

        serviceIds.push(String(doc.id))
        created.push(`Service: ${s.slug}`)
      }
    } catch (err: any) {
      errors.push(`Service ${s.slug}: ${err.message || String(err)}`)
    }
  }

  // ── 5. Resources (Specialists) ────────────────────────────────────────────
  if (serviceIds.length > 0) {
    const resourcesData = [
      { name: 'Dr. Sarah Mitchell', email: 'sarah@example.com' },
      { name: 'Alex Rivers', email: 'alex@example.com' },
    ]

    for (const res of resourcesData) {
      try {
        const existing = await payload.find({
          collection: 'resources' as any,
          where: { name: { equals: res.name } },
          limit: 1,
          overrideAccess: true,
        })

        if (existing.docs.length > 0) {
          skipped.push(`Resource: ${res.name}`)
        } else {
          await payload.create({
            collection: 'resources' as any,
            data: {
              name: res.name,
              active: true,
              services: serviceIds,
            },
            overrideAccess: true,
          })
          created.push(`Resource: ${res.name}`)
        }
      } catch (err: any) {
        errors.push(`Resource ${res.name}: ${err.message || String(err)}`)
      }
    }
  }

  // ── 6. FAQs (5 bilingual entries) ─────────────────────────────────────────
  const faqsData = [
    {
      question: { en: 'How do I track my order?', ar: 'كيف يمكنني تتبع طلبي؟' },
      answer: {
        en: 'Once your order has been dispatched, you will receive an email confirmation with your tracking link. You can also view live status in your Account dashboard under Orders.',
        ar: 'بمجرد شحن طلبك، ستتلقى بريداً إلكترونياً يتضمن رابط التتبع المباشر. يمكنك أيضاً متابعة حالة الشحنة من خلال لوحة حسابك ضمن قسم الطلبات.',
      },
    },
    {
      question: { en: 'Can I reschedule a booking?', ar: 'هل يمكنني إعادة جدولة الحجز أو الموعد؟' },
      answer: {
        en: 'Yes, you can reschedule up to 2 hours before your scheduled appointment time directly from your confirmation email or via your Account profile.',
        ar: 'نعم، يمكنك تعديل موعدك حتى ساعتين قبل التوقيت المحدد مباشرة عبر رابط البريد الإلكتروني للتأكيد أو من خلال صفحة حسابك الشخصي.',
      },
    },
    {
      question: {
        en: 'What payment methods do you accept?',
        ar: 'ما هي طرق الدفع المتاحة والمقبولة؟',
      },
      answer: {
        en: 'We accept all major credit cards (Visa, Mastercard, AMEX), Apple Pay, Google Pay, PayPal, and regional gateways including Mada, STC Pay, and BenefitPay.',
        ar: 'نقبل جميع بطاقات الائتمان الرئيسية، بالإضافة إلى Apple Pay و Google Pay و PayPal، وبوابات الدفع المحلية مثل مدى و STC Pay وغيرها.',
      },
    },
    {
      question: { en: 'Do you offer refunds?', ar: 'هل تقدمون سياسة استرداد للمبالغ؟' },
      answer: {
        en: 'Yes, physical products can be returned within 14 days of delivery in original condition. Digital services and consultation bookings cancelled in advance qualify for a full refund.',
        ar: 'نعم، يمكن إرجاع المنتجات المادية خلال 14 يوماً من الاستلام بحالتها الأصلية. كما يحق للمواعيد المسترجعة مسبقاً استرداد كامل للمبلغ.',
      },
    },
    {
      question: { en: 'How do I contact support?', ar: 'كيف يمكنني التواصل مع فريق الدعم؟' },
      answer: {
        en: 'Our support team is available 24/7 via the Contact page form, direct email at support@example.com, or through WhatsApp assistance.',
        ar: 'فريق الدعم لدينا متاح على مدار الساعة عبر نموذج صفحة "اتصل بنا"، أو البريد المباشر، أو عبر محادثة واتساب الفورية.',
      },
    },
  ]

  for (const faq of faqsData) {
    try {
      const existing = await payload.find({
        collection: 'faqs',
        where: { question: { equals: faq.question.en } },
        limit: 1,
        overrideAccess: true,
      })

      if (existing.docs.length > 0) {
        skipped.push(`FAQ: ${faq.question.en}`)
      } else {
        const doc = await payload.create({
          collection: 'faqs',
          data: {
            question: faq.question.en,
            answer: faq.answer.en,
          },
          locale: 'en',
          overrideAccess: true,
        })

        if (faq.question.ar) {
          try {
            await payload.update({
              collection: 'faqs',
              id: doc.id,
              data: {
                question: faq.question.ar,
                answer: faq.answer.ar,
              },
              locale: 'ar',
              overrideAccess: true,
            })
          } catch {}
        }

        created.push(`FAQ: ${faq.question.en}`)
      }
    } catch (err: any) {
      errors.push(`FAQ: ${err.message || String(err)}`)
    }
  }

  // ── 7. Header Navigation (Bilingual — skip when populated unless override)
  try {
    const existingHeader = await payload
      .findGlobal({
        slug: 'header',
        overrideAccess: true,
      })
      .catch(() => null)
    const hasNavItems =
      Array.isArray((existingHeader as any)?.navItems) && (existingHeader as any).navItems.length > 0

    if (hasNavItems && !options.override) {
      skipped.push('Header: existing navigation')
    } else {
      await payload.updateGlobal({
        slug: 'header',
        data: {
          showCurrency: true,
          showLanguage: true,
          showCart: true,
          navItems: [
            { link: { type: 'custom', url: '/', label: 'Home' } },
            { link: { type: 'custom', url: '/posts', label: 'Blog' } },
            { link: { type: 'custom', url: '/products', label: 'Shop' } },
            { link: { type: 'custom', url: '/services', label: 'Services' } },
            { link: { type: 'custom', url: '/contact', label: 'Contact' } },
          ],
        } as any,
        locale: 'en',
        overrideAccess: true,
      })

      await payload.updateGlobal({
        slug: 'header',
        data: {
          showCurrency: true,
          showLanguage: true,
          showCart: true,
          navItems: [
            { link: { type: 'custom', url: '/', label: 'الرئيسية' } },
            { link: { type: 'custom', url: '/posts', label: 'المدونة' } },
            { link: { type: 'custom', url: '/products', label: 'المتجر' } },
            { link: { type: 'custom', url: '/services', label: 'الخدمات' } },
            { link: { type: 'custom', url: '/contact', label: 'اتصل بنا' } },
          ],
        } as any,
        locale: 'ar',
        overrideAccess: true,
      })

      created.push('Header: bilingual navigation')
    }
  } catch (err: any) {
    errors.push(`Header navigation: ${err.message || String(err)}`)
  }

  const message = `Demo content seeding complete: ${created.length} items created, ${skipped.length} skipped, ${errors.length} errors.`

  return {
    success: errors.length === 0,
    created,
    skipped,
    errors,
    message,
  }
}
