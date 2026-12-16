import type { Payload } from 'payload'

interface ShowcasePageSeedSpec {
  slug: string
  enTitle: string
  arTitle: string
  enLayout: Array<Record<string, any>>
  arLayout: Array<Record<string, any>>
}

const SHOWCASE_PAGES: ShowcasePageSeedSpec[] = [
  {
    slug: 'platform-booking',
    enTitle: 'Platform Booking',
    arTitle: 'حجز المنصة',
    enLayout: [
      {
        blockType: 'platformBooking',
        alternateBgColor: false,
        eyebrow: 'Concierge Studio · Powered by Asaas SDK',
        heading: 'Reserve Your Studio Session',
        subtitle:
          'Select an experience, specialist, and real-time slot on the left while your live reservation pass updates on the right.',
        allowResourceSelection: true,
        showSearchFilter: true,
        checkoutSlug: 'platform-checkout',
      },
    ],
    arLayout: [
      {
        blockType: 'platformBooking',
        alternateBgColor: false,
        eyebrow: 'حجز فوري · مبني بحزمة Asaas SDK',
        heading: 'صمّم موعدك بالطريقة التي تناسبك',
        subtitle:
          'اختر الخدمة والمختص والموعد المتاح في اللوحة الجانبية مع تحديث مباشر للتفاصيل والأسعار قبل المتابعة إلى صفحة دفع المنصة.',
        allowResourceSelection: true,
        showSearchFilter: true,
        checkoutSlug: 'platform-checkout',
      },
    ],
  },
  {
    slug: 'platform-checkout',
    enTitle: 'Platform Checkout',
    arTitle: 'دفع المنصة',
    enLayout: [
      {
        blockType: 'platformCheckout',
        alternateBgColor: false,
        eyebrow: 'Express Checkout · Powered by Asaas SDK',
        heading: 'Complete Your Platform Checkout',
        subtitle:
          'Verify your contact details, apply a promo code or gift card, and complete payment safely using your held reservation slot.',
        returnBookingSlug: 'platform-booking',
        showPromoCode: true,
        showTrustStrip: true,
      },
    ],
    arLayout: [
      {
        blockType: 'platformCheckout',
        alternateBgColor: false,
        eyebrow: 'الدفع السريع · مبني بحزمة Asaas SDK',
        heading: 'إتمام دفع حجز المنصة',
        subtitle:
          'تأكد من بيانات التواصل وأضف رمز الخصم أو بطاقة الإهداء ثم أكمل الدفع بأمان لتأكيد موعدك فوراً.',
        returnBookingSlug: 'platform-booking',
        showPromoCode: true,
        showTrustStrip: true,
      },
    ],
  },
  {
    slug: 'learning-hero',
    enTitle: 'Learning Hero Showcase',
    arTitle: 'عرض الواجهة التعليمية',
    enLayout: [
      {
        blockType: 'learningHero',
        alternateBgColor: false,
        headline: 'Investing in\nKnowledge and',
        headlineAccent: 'Your Future',
        subtitle:
          'Our e-learning programs have been developed to be a vehicle of delivering multimedia learning solutions for your business.',
        ctaButton: {
          variant: 'primary',
          size: 'large',
          link: {
            type: 'custom',
            url: '/contact',
            label: 'Contact',
          },
        },
        primaryStatValue: '50+',
        primaryStatLabel: 'Career Courses',
        secondaryStatValue: '1M+',
        secondaryStatLabel: 'Our Students',
        floatingStatValue: '175K',
        floatingStatLabel: 'Assisted Students',
        showChartCard: true,
        chartTitle: 'Learning Chart',
        chartScaleTop: '20k',
        chartScaleMid: '10k',
        chartScaleLow: '1k',
        chartBars: [
          { label: 'Foundations', percentage: '54' },
          { label: 'Video Labs', percentage: '72' },
          { label: 'Workshops', percentage: '60' },
          { label: 'Quizzes', percentage: '42' },
          { label: 'Projects', percentage: '82' },
          { label: 'Mentorship', percentage: '94' },
        ],
      },
    ],
    arLayout: [
      {
        blockType: 'learningHero',
        alternateBgColor: false,
        headline: 'استثمر في المعرفة\nوابنِ',
        headlineAccent: 'مستقبلك المهني',
        subtitle:
          'صُمّمت برامجنا التعليمية الرقمية لتقديم حلول تدريب تفاعلية ومتعددة الوسائط تواكب طموحات فريقك وأعمالك.',
        ctaButton: {
          variant: 'primary',
          size: 'large',
          link: {
            type: 'custom',
            url: '/contact',
            label: 'تواصل معنا',
          },
        },
        primaryStatValue: '+50',
        primaryStatLabel: 'دورة مهنية متخصصة',
        secondaryStatValue: '+1M',
        secondaryStatLabel: 'طالب وطالبة',
        floatingStatValue: '175 ألف',
        floatingStatLabel: 'متعلم مستفيد',
        showChartCard: true,
        chartTitle: 'مؤشر التعلّم',
        chartScaleTop: '20 ألف',
        chartScaleMid: '10 آلاف',
        chartScaleLow: '1 ألف',
        chartBars: [
          { label: 'الأساسيات', percentage: '54' },
          { label: 'المعامل المرئية', percentage: '72' },
          { label: 'ورش العمل', percentage: '60' },
          { label: 'الاختبارات', percentage: '42' },
          { label: 'المشاريع', percentage: '82' },
          { label: 'الإرشاد', percentage: '94' },
        ],
      },
    ],
  },
]

/**
 * Seeds published bilingual (EN + AR) CMS pages for `/platform-booking`, `/platform-checkout`,
 * and `/learning-hero` idempotently, preserving created block IDs across locales so inline editing works seamlessly.
 */
export async function seedPlatformShowcasePages(
  payload: Payload,
  options: { override?: boolean } = {},
): Promise<void> {
  const { override = false } = options

  for (const spec of SHOWCASE_PAGES) {
    const existing = await payload.find({
      collection: 'pages',
      where: { slug: { equals: spec.slug } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })

    const existingDoc = existing.docs?.[0] as Record<string, any> | undefined
    if (existingDoc && !override) {
      continue
    }

    if (existingDoc) {
      const updated = (await payload.update({
        collection: 'pages',
        id: existingDoc.id,
        data: {
          title: spec.enTitle,
          slug: spec.slug,
          _status: 'published',
          publishedAt: existingDoc.publishedAt || new Date().toISOString(),
          layout: spec.enLayout as any,
        },
        locale: 'en',
        overrideAccess: true,
      })) as Record<string, any>

      const syncedArLayout = spec.arLayout.map((block, idx) => ({
        ...block,
        ...(updated?.layout?.[idx]?.id ? { id: updated.layout[idx].id } : {}),
      }))

      await payload.update({
        collection: 'pages',
        id: existingDoc.id,
        data: {
          title: spec.arTitle,
          _status: 'published',
          layout: syncedArLayout as any,
        },
        locale: 'ar',
        overrideAccess: true,
      })
      continue
    }

    const created = (await payload.create({
      collection: 'pages',
      data: {
        title: spec.enTitle,
        slug: spec.slug,
        _status: 'published',
        publishedAt: new Date().toISOString(),
        layout: spec.enLayout as any,
      },
      locale: 'en',
      overrideAccess: true,
    })) as Record<string, any>

    const syncedArLayout = spec.arLayout.map((block, idx) => ({
      ...block,
      ...(created?.layout?.[idx]?.id ? { id: created.layout[idx].id } : {}),
    }))

    await payload.update({
      collection: 'pages',
      id: created.id,
      data: {
        title: spec.arTitle,
        _status: 'published',
        layout: syncedArLayout as any,
      },
      locale: 'ar',
      overrideAccess: true,
    })
  }
}
