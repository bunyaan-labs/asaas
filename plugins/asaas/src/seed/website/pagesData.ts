import {
  BUNYAAN_URL,
  customRouteLink,
  DOCS_INDEX_URL,
  DOCS_SETUP_URL,
  docUrl,
  externalDocLink,
  GITHUB_SUPPORT_URL,
  internalPageLink,
  pluginReadmeUrl,
  REPO_BASE_URL,
  type BilingualPageDefinition,
} from './helpers'

export interface WebsitePagesBuildArgs {
  mediaIds: Record<string, string>
  pageIds: Record<string, string>
  featuredPostId?: string
  blogCategoryIds: Record<string, string>
}

export function buildWebsitePages({
  mediaIds,
  pageIds,
  featuredPostId,
}: WebsitePagesBuildArgs): BilingualPageDefinition[] {
  const buildBlogLayout = (isArabic: boolean) => {
    const t = isArabic
      ? {
          home: 'الرئيسية',
          blog: 'المدونة',
          badge: 'مجلة أساس',
          title: 'المدونة والأدلة العملية',
          subtitle:
            'رؤى عملية، قصص إطلاق، وتحديثات المنصة لتمكين المؤسسين والمدراء وصنّاع المحتوى والمطورين من بناء حضور رقمي أسرع.',
          featuredBadge: 'مقال مميز',
          featuredTitle: 'بداية ذكية لبناء منصتك الرقمية',
          featuredCta: 'اقرأ المقال كاملاً',
          listTitle: 'أحدث المقالات والتجارب',
          listSubtitle: 'تصفح حسب التصنيف أو ابحث عن موضوع محدد',
          subTitle: 'ابقَ على اطلاع بجديد أساس',
          subDesc:
            'اشترك لتصلك أبرز الأدلة العملية وإصدارات الإضافات الجديدة وملاحظات التحسين مباشرة إلى بريدك.',
        }
      : {
          home: 'Home',
          blog: 'Blog',
          badge: 'Asaas Journal',
          title: 'Insights, Practical Guides & Platform Updates',
          subtitle:
            'Actionable stories, launch guides, and release highlights crafted for founders, administrators, content teams, and builders.',
          featuredBadge: 'Editor Pick',
          featuredTitle: 'Featured Architecture & Strategy Read',
          featuredCta: 'Read Full Article',
          listTitle: 'All Published Articles',
          listSubtitle: 'Filter by category or search across guides and product updates',
          subTitle: 'Never Miss a Platform Release',
          subDesc:
            'Subscribe for practical playbooks, new plugin announcements, and curated case studies.',
        }

    return [
      {
        blockType: 'pageHeader',
        alternateBgColor: false,
        showBreadcrumbs: true,
        breadcrumbs: [
          { label: t.home, url: '/' },
          { label: t.blog, url: '/blog' },
        ],
        badge: t.badge,
        alignment: 'start',
        title: t.title,
        subtitle: t.subtitle,
        primaryButton: {
          link: internalPageLink(
            pageIds,
            'features',
            isArabic ? 'استكشف المميزات' : 'Explore Features',
          ),
          variant: 'primary',
          size: 'default',
        },
        secondaryButton: {
          link: externalDocLink(
            docUrl('index.md'),
            isArabic ? 'الوثائق التقنية' : 'Developer Documentation',
          ),
          variant: 'outline',
          size: 'default',
        },
      },
      ...(featuredPostId
        ? [
            {
              blockType: 'featuredPost',
              alternateBgColor: true,
              badge: t.featuredBadge,
              sectionTitle: t.featuredTitle,
              post: featuredPostId,
              ctaLabel: t.featuredCta,
            },
          ]
        : []),
      {
        blockType: 'postsList',
        title: t.listTitle,
        subtitle: t.listSubtitle,
        heroImage: { image: mediaIds.blogHeroVisual, fit: 'cover' },
        postsPerPage: 9,
        layout: 'grid',
        defaultSort: 'newest',
        showSearch: true,
        showCategories: true,
        showFeaturedImage: true,
        showAuthor: true,
        showReadingTime: true,
      },
      {
        blockType: 'subscriptionBlock',
        alternateBgColor: true,
        title: t.subTitle,
        description: t.subDesc,
      },
    ]
  }

  const buildContactLayout = (isArabic: boolean) => {
    const t = isArabic
      ? {
          home: 'الرئيسية',
          contact: 'تواصل معنا',
          badge: 'تواصل مع فريق أساس',
          title: 'يسعدنا مساعدتك في إطلاق منصتك القادمة',
          subtitle:
            'سواء كنت تستكشف أساس لموقع شركة، متجر إلكتروني، نظام حجوزات، أو مشروع وكالة — تواصل معنا لعرض تجريبي أو إرشاد مباشر.',
          btnFaq: 'الأسئلة الشائعة',
          btnDocs: 'دليل البدء التقني',
          cardsTitle: 'قنوات التواصل والمعلومات المرجعية',
          cardsSub:
            'بيانات التواصل التالية نصوص تجريبية مؤقتة يتم تحديثها قبل الإطلاق الفعلي (مُسجلة في ملف placeholders.md).',
          emailBadge: 'بريد إلكتروني مؤقت',
          emailTitle: 'hello@asaas.example',
          emailDesc:
            'للاستفسارات العامة والشراكات وتنسيق العروض التجريبية. أرسل لنا عبر النموذج أدناه أو استبدل هذا العنوان لاحقاً.',
          phoneBadge: 'هاتف مؤقت',
          phoneTitle: '+44 20 7946 0000',
          phoneDesc:
            'ساعات التواصل المقترحة: الإثنين – الجمعة، 9:00 صباحاً – 5:00 مساءً بتوقيت غرينتش (رقم تجريبي).',
          addrBadge: 'عنوان تجريبي',
          addrTitle: '221B Foundation Way, London',
          addrDesc:
            'عنوان مقر تجريبي — يُرجى استبداله بعنوان الشركة الفعلي في هذه الصفحة وفي إعدادات الموقع العامة.',
          formTitle: 'أرسل لنا رسالة مباشرة',
          formMessage: 'شاركنا أهداف مشروعك، وسيرد عليك فريقنا بخطة واضحة أو جلسة استعراض مناسبة.',
          faqBadge: 'إجابات سريعة',
          faqTitle: 'أسئلة شائعة قبل البدء',
          faqDesc: 'تعرّف على إجابات أهم الاستفسارات حول التجربة، الإدارة، والدعم متعدد اللغات.',
        }
      : {
          home: 'Home',
          contact: 'Contact Us',
          badge: 'Get In Touch',
          title: 'Let Us Help You Launch Faster',
          subtitle:
            'Whether you are evaluating Asaas for a branded website, online store, booking business, or multi-client agency workflow — our team is here to help.',
          btnFaq: 'Browse FAQ',
          btnDocs: 'Technical Docs Index',
          cardsTitle: 'Contact Channels & Workspace Details',
          cardsSub:
            'Sample placeholder contact channels below are listed in placeholders.md for replacement with your live business info.',
          emailBadge: 'Placeholder Email',
          emailTitle: 'hello@asaas.example',
          emailDesc:
            'For partnerships, live demos, and onboarding questions. Reach us directly via the contact form below.',
          phoneBadge: 'Placeholder Phone',
          phoneTitle: '+44 20 7946 0000',
          phoneDesc:
            'Demo support hours: Monday – Friday, 9:00 AM – 5:00 PM UTC (placeholder telephone number).',
          addrBadge: 'Placeholder Address',
          addrTitle: '221B Foundation Way, London',
          addrDesc:
            'Sample office location placeholder — replace in both this page and your Workspace Settings Global.',
          formTitle: 'Send Us a Direct Inquiry',
          formMessage:
            'Tell us what you are building — from digital stores to bilingual community portals — and our team will respond promptly.',
          faqBadge: 'Quick Answers',
          faqTitle: 'Common Questions Before You Start',
          faqDesc:
            'Explore quick answers on administration, visual editing, commerce, and extensibility.',
        }

    return [
      {
        blockType: 'pageHeader',
        alternateBgColor: false,
        showBreadcrumbs: true,
        breadcrumbs: [
          { label: t.home, url: '/' },
          { label: t.contact, url: '/contact-us' },
        ],
        badge: t.badge,
        alignment: 'center',
        title: t.title,
        subtitle: t.subtitle,
        primaryButton: {
          link: internalPageLink(pageIds, 'work-with-us', isArabic ? 'اعمل معنا' : 'Work With Us'),
          variant: 'primary',
          size: 'default',
        },
        secondaryButton: {
          link: internalPageLink(
            pageIds,
            'how-to-build',
            isArabic ? 'كيف تبني مشروعك مع أساس' : 'How to Build with Asaas',
          ),
          variant: 'outline',
          size: 'default',
        },
      },
      {
        blockType: 'featureCardsGrid',
        alternateBgColor: true,
        title: t.cardsTitle,
        subtitle: t.cardsSub,
        columns: '3',
        variant: 'bordered',
        items: [
          {
            badge: isArabic ? 'استشارة وتوظيف' : 'Consult & Hire Us',
            title: isArabic ? 'شركة Bunyaan Ltd (المملكة المتحدة)' : 'Bunyaan Ltd (bunyaan.io)',
            description: isArabic
              ? 'احجز استشارة قبل التطوير أو بعده، أو تعاقد معنا لتطوير مشروعك القادم بجودة هندسية موثوقة ومختبرة.'
              : 'Book pre/post-development consultations or hire Bunyaan Ltd (UK) for proven production engineering — not AI vibe coding.',
            link: externalDocLink(BUNYAAN_URL, isArabic ? 'زيارة bunyaan.io' : 'Visit bunyaan.io'),
          },
          {
            badge: isArabic ? 'ادعم المشروع' : 'Support Open Source',
            title: isArabic ? 'مستودع GitHub والدعم المالي' : 'Support & Contribute on GitHub',
            description: isArabic
              ? 'ساهم في الكود، بلّغ عن الأخطاء، اقترح ميزات، أو ادعم استمرار المشروع المجاني مفتوح المصدر.'
              : 'Contribute PRs, report issues, suggest features, or sponsor the free open-source Asaas project.',
            link: externalDocLink(
              GITHUB_SUPPORT_URL,
              isArabic ? 'ادعمنا على GitHub' : 'GitHub Support Page',
            ),
          },
          {
            badge: isArabic ? 'تجربة المتجر والدعم' : 'Ways to Support',
            title: isArabic ? 'صفحة دعم أساس' : 'All 10 Ways to Support Us',
            description: isArabic
              ? 'اكتشف كل طرق دعم أساس بما في ذلك شراء منتجات المتجر لتجربة النظام ودعمنا أو كتابة شهادة تجربة.'
              : 'Explore all ways to help — from writing testimonials and recommending Asaas to buying supporter store items.',
            link: internalPageLink(
              pageIds,
              'support-us',
              isArabic ? 'صفحة الدعم' : 'Open Support Us',
            ),
          },
        ],
      },
      {
        blockType: 'ctaBanner',
        variant: 'gradient',
        title: isArabic
          ? 'تواصل معنا مباشرة عبر موقع شركة بنيان'
          : 'Contact Us Directly on the Bunyaan Website',
        subtitle: isArabic
          ? 'تم تطوير وصيانة منصة أساس بواسطة شركة بنيان المحدودة Bunyaan Ltd (https://bunyaan.io). للاستفسارات المباشرة، الاستشارات التقنية، الشراكات، أو طلبات الدعم، يرجى التواصل معنا مباشرة عبر نموذج التواصل في موقع بنيان.'
          : 'Asaas is developed and maintained by Bunyaan Ltd (https://bunyaan.io). For direct inquiries, project consultations, partnerships, or support, please reach out directly on the Bunyaan website.',
        primaryButton: {
          link: externalDocLink(
            `${BUNYAAN_URL}/#contact`,
            isArabic ? 'تواصل معنا على bunyaan.io' : 'Contact Us on bunyaan.io',
          ),
          variant: 'secondary',
          size: 'lg',
        },
        secondaryButton: {
          link: externalDocLink(
            BUNYAAN_URL,
            isArabic ? 'زيارة موقع Bunyaan Ltd' : 'Visit Bunyaan Website',
          ),
          variant: 'outline',
          size: 'lg',
        },
      },
      {
        blockType: 'faq',
        alternateBgColor: true,
        badge: t.faqBadge,
        title: t.faqTitle,
        description: t.faqDesc,
        faqSelectionMode: 'all',
      },
    ]
  }

  const stackCardsEn = [
    {
      card: {
        image: { image: mediaIds.techPayload, fit: 'contain' },
        title: 'Payload CMS v3',
        link: externalDocLink(docUrl('1.1-architecture.md'), 'Explore CMS Architecture'),
      },
    },
    {
      card: {
        image: { image: mediaIds.techNextjs, fit: 'contain' },
        title: 'Next.js 16',
        link: externalDocLink(docUrl('2.0-cms-pages-and-routing.md'), 'App Router & Delivery'),
      },
    },
    {
      card: {
        image: { image: mediaIds.techReact, fit: 'contain' },
        title: 'React 19',
        link: externalDocLink(
          docUrl('2.1-interactive-blocks-and-services.md'),
          'Interactive Blocks',
        ),
      },
    },
    {
      card: {
        image: { image: mediaIds.techNodejs, fit: 'contain' },
        title: 'Node.js Runtime',
        link: externalDocLink(docUrl('3.2-api-routes-and-server-actions.md'), 'APIs & Actions'),
      },
    },
    {
      card: {
        image: { image: mediaIds.techTypeScript, fit: 'contain' },
        title: 'TypeScript',
        link: externalDocLink(docUrl('2.3-custom-fields-reference.md'), 'Type-Safe Models'),
      },
    },
    {
      card: {
        image: { image: mediaIds.techMongoDb, fit: 'contain' },
        title: 'MongoDB Atlas',
        link: externalDocLink(docUrl('1.0-project-setup-guide.md'), 'Setup & Database'),
      },
    },
  ]

  const stackCardsAr = [
    {
      card: {
        image: { image: mediaIds.techPayload, fit: 'contain' },
        title: 'Payload CMS v3',
        link: externalDocLink(docUrl('1.1-architecture.md'), 'معمارية نظام المحتوى'),
      },
    },
    {
      card: {
        image: { image: mediaIds.techNextjs, fit: 'contain' },
        title: 'Next.js 16',
        link: externalDocLink(docUrl('2.0-cms-pages-and-routing.md'), 'التوجيه والأداء'),
      },
    },
    {
      card: {
        image: { image: mediaIds.techReact, fit: 'contain' },
        title: 'React 19',
        link: externalDocLink(
          docUrl('2.1-interactive-blocks-and-services.md'),
          'المكونات التفاعلية',
        ),
      },
    },
    {
      card: {
        image: { image: mediaIds.techNodejs, fit: 'contain' },
        title: 'بيئة Node.js',
        link: externalDocLink(
          docUrl('3.2-api-routes-and-server-actions.md'),
          'نقاط الاتصال البرمجية',
        ),
      },
    },
    {
      card: {
        image: { image: mediaIds.techTypeScript, fit: 'contain' },
        title: 'TypeScript',
        link: externalDocLink(docUrl('2.3-custom-fields-reference.md'), 'أمان الأنواع'),
      },
    },
    {
      card: {
        image: { image: mediaIds.techMongoDb, fit: 'contain' },
        title: 'قاعدة بيانات MongoDB',
        link: externalDocLink(docUrl('1.0-project-setup-guide.md'), 'دليل التثبيت'),
      },
    },
  ]

  const showcaseItemsEn = [
    {
      tag: 'Storefront + Hero',
      span: 'wide',
      title: 'Storefront & Conversion Hero Blocks',
      description:
        'Combine high-converting hero splits with featured product catalogs, badges, and adaptive light/dark branding.',
      image: { image: mediaIds.blockHeroStorefront, fit: 'cover' },
      link: internalPageLink(pageIds, 'features', 'Explore Commerce Blocks'),
    },
    {
      tag: 'Booking Engine',
      span: 'standard',
      title: '5-Step Appointment Wizard',
      description:
        'Let customers pick services, specialists, time slots, and optional payment deposits effortlessly.',
      image: { image: mediaIds.blockBookingWizard, fit: 'cover' },
      link: internalPageLink(pageIds, 'use-cases', 'View Service Scenarios'),
    },
    {
      tag: 'Visual Editor',
      span: 'standard',
      title: 'Live Frontend Inline Editing',
      description:
        'Authorized editors click headings and upload fresh visuals directly on live pages without opening code.',
      image: { image: mediaIds.blockVisualEditor, fit: 'cover' },
      link: internalPageLink(pageIds, 'for-content-creators', 'For Content Creators'),
    },
    {
      tag: 'Operations Hub',
      span: 'standard',
      title: 'Unified Admin & Notifications',
      description:
        'Keep orders, media folders, role permissions, and instant multi-channel notifications in one workspace.',
      image: { image: mediaIds.blockAdminAnalytics, fit: 'cover' },
      link: internalPageLink(pageIds, 'for-admins', 'For Administrators'),
    },
    {
      tag: 'Checkout & Currencies',
      span: 'standard',
      title: 'Multi-Currency Cart & Shipping Zones',
      description:
        'Support transparent pricing in local currencies, dynamic checkout, and country/city shipping rules.',
      image: { image: mediaIds.blockCartCheckout, fit: 'cover' },
      link: internalPageLink(pageIds, 'features', 'Shipping & Checkout'),
    },
    {
      tag: 'Growth & Community',
      span: 'wide',
      title: 'Forms, Blogs, Member Profiles & Achievement Badges',
      description:
        'Engage audiences with searchable articles, newsletter signups, custom intake forms, and gamified loyalty badges.',
      image: { image: mediaIds.blockFormsCommunity, fit: 'cover' },
      link: internalPageLink(pageIds, 'ecosystem', 'Explore All Plugins'),
    },
  ]

  const showcaseItemsAr = [
    {
      tag: 'المتجر والواجهة',
      span: 'wide',
      title: 'مكونات الواجهة الرئيسية وعرض المنتجات',
      description:
        'ادمج واجهات الترحيب الجذابة مع شبكات المنتجات المميزة ودعم كامل للوضعين الفاتح والداكن.',
      image: { image: mediaIds.blockHeroStorefront, fit: 'cover' },
      link: internalPageLink(pageIds, 'features', 'استكشف مكونات التجارة'),
    },
    {
      tag: 'نظام الحجوزات',
      span: 'standard',
      title: 'معالج حجز المواعيد في 5 خطوات',
      description:
        'اسمح لعملائك باختيار الخدمة والموظف المختص والموعد المناسب مع الدفع المسبق بسهولة.',
      image: { image: mediaIds.blockBookingWizard, fit: 'cover' },
      link: internalPageLink(pageIds, 'use-cases', 'حالات استخدام الحجوزات'),
    },
    {
      tag: 'المحرر المرئي',
      span: 'standard',
      title: 'التحرير المباشر على الصفحة الحية',
      description:
        'عدّل العناوين واستبدل الصور مباشرة من واجهة الموقع الأمامية بضغطة واحدة ودون تعقيد.',
      image: { image: mediaIds.blockVisualEditor, fit: 'cover' },
      link: internalPageLink(pageIds, 'for-content-creators', 'لصنّاع المحتوى'),
    },
    {
      tag: 'مركز الإدارة',
      span: 'standard',
      title: 'إدارة موحدة وتنبيهات فورية',
      description: 'تابع الطلبات ومكتبة الوسائط والصلاحيات والإشعارات الفورية من لوحة تحكم واحدة.',
      image: { image: mediaIds.blockAdminAnalytics, fit: 'cover' },
      link: internalPageLink(pageIds, 'for-admins', 'لمدراء المواقع'),
    },
    {
      tag: 'السلة والشحن',
      span: 'standard',
      title: 'تعدد العملات ومناطق الشحن الذكية',
      description:
        'عرض الأسعار بالعملات المناسبة للعملاء مع حساب دقيق لتكلفة الشحن حسب الدولة والمدينة.',
      image: { image: mediaIds.blockCartCheckout, fit: 'cover' },
      link: internalPageLink(pageIds, 'features', 'مزايا الدفع والشحن'),
    },
    {
      tag: 'المجتمع والنمو',
      span: 'wide',
      title: 'النماذج والمدونة والنشرات البريدية وشارات التفاعل',
      description:
        'ابنِ مجتمعاً متفاعلاً عبر مقالات قابلة للبحث ونشرات بريدية ونماذج تواصل وشارات تحفيزية.',
      image: { image: mediaIds.blockFormsCommunity, fit: 'cover' },
      link: internalPageLink(pageIds, 'ecosystem', 'استكشف منظومة الإضافات'),
    },
  ]

  return [
    // ── 1. HOME ────────────────────────────────────────────────────────────────
    {
      slug: 'home',
      title: { en: 'Home', ar: 'الرئيسية' },
      metaTitle: {
        en: 'Asaas — Free Open-Source Plugin for Payload CMS | By Bunyaan Ltd',
        ar: 'أساس — إضافة مجانية ومفتوحة المصدر لـ Payload CMS | من شركة بنيان المحدودة',
      },
      metaDescription: {
        en: 'Asaas is a free open-source Payload CMS plugin by Bunyaan Ltd (bunyaan.io) that bridges developers and content creators — making Payload CMS + Asaas the best modern WordPress alternative where you own the code, infrastructure, and data.',
        ar: 'أساس إضافة مجانية ومفتوحة المصدر لـ Payload CMS من شركة Bunyaan Ltd البريطانية، تسد الفجوة بين المطورين وصنّاع المحتوى وتقدّم أفضل بديل عصري لووردبريس بملكية كاملة للكود والبنية والبيانات.',
      },
      layoutEn: [
        {
          blockType: 'heroSplit',
          alternateBgColor: false,
          badge: 'Free & Open-Source Plugin for Payload CMS • By Bunyaan Ltd (UK)',
          title: 'The Free Open-Source Plugin for Payload CMS.',
          titleHighlight: 'Bridging Developers & Content Creators.',
          subtitle:
            'While Payload CMS leans toward developers, Asaas leans toward content creators — delivering a full-featured Admin Panel (so you never need to build another admin panel), rich out-of-the-box modules, Better Auth security, and zero boilerplate. You own the code, infrastructure, and data.',
          mockupPosition: 'end',
          showTrustProof: true,
          mockupImage: { image: mediaIds.heroDashboard, fit: 'cover' },
          ratingScore: 'Open Source',
          trustText:
            'Created & maintained by Bunyaan Ltd (registered UK company • bunyaan.io) — All rights reserved for Bunyaan Ltd',
          floatingStatValue: '100% Free',
          floatingStatLabel: 'Open-Source Payload Plugin',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'Get Started with Asaas'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: externalDocLink(REPO_BASE_URL, 'GitHub Monorepo'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'logoCards',
          alternateBgColor: true,
          title: 'Payload CMS + Asaas — Engineered on Modern Open Technologies',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'How to Build Your Project'),
            variant: 'outline',
            size: 'default',
          },
          cards: stackCardsEn,
        },
        {
          blockType: 'imageText',
          alternateBgColor: false,
          imagePosition: 'left',
          title: 'Created & Maintained by Bunyaan Ltd',
          description:
            'Asaas is engineered, supported, and maintained by Bunyaan Ltd (UK) — https://bunyaan.io. Explore our commercial engineering services, technical consultations, and enterprise solutions built around Payload CMS and modern open-source software.',
          image: { image: mediaIds.bunyaanLogo, fit: 'contain' },
          primaryButton: {
            link: externalDocLink(BUNYAAN_URL, 'Visit bunyaan.io'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: externalDocLink(`${BUNYAAN_URL}/#contact`, 'Contact Bunyaan Ltd'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'Why Payload CMS + Asaas Is the Best WordPress Alternative',
          subtitle:
            'Built on modern technologies, endlessly customizable in the Admin Panel and in code (just like any Payload CMS project), and created to give teams total ownership.',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              badge: 'Free & Open Source',
              title: 'Free Open-Source Payload CMS Plugin',
              description:
                'Inspect, fork, and contribute freely in our GitHub monorepo (github.com/bunyaan-tech/Asaas). Created and maintained by Bunyaan Ltd (bunyaan.io), a registered UK company.',
              link: externalDocLink(REPO_BASE_URL, 'Explore GitHub Repo'),
            },
            {
              badge: 'Devs Meet Creators',
              title: 'Bridging Developers & Content Creators',
              description:
                'Where Payload leans toward developers, Asaas empowers content creators with visual blocks, inline editing, and bilingual RTL — while giving engineers clean boilerplate-free architecture.',
              link: internalPageLink(pageIds, 'for-content-creators', 'See Creator Experience'),
            },
            {
              badge: 'Complete Admin Panel',
              title: 'Full-Featured Admin — No Extra Panel Needed',
              description:
                'Asaas improves Payload Admin with 100% auth/role control, theme presets, unlimited LTR/RTL languages, conditional headers, commerce, bookings & alerts — no extra panel needed.',
              link: internalPageLink(pageIds, 'admin-features', 'Explore Detailed Admin Features'),
            },
            {
              badge: 'Total Ownership',
              title: 'Own the Code, Infrastructure & Data',
              description:
                'Customizing is effortless both inside the Admin Panel and in code. Use an Asaas project just like any standard Payload CMS project with zero SaaS lock-in.',
              link: internalPageLink(pageIds, 'for-developers', 'Developer Freedom'),
            },
            {
              badge: 'Better Auth + RBAC',
              title: 'Enterprise Security & Extensible Roles',
              description:
                'Powered by Better Auth for secure login, account management, granular access control, and an extensible role system ready for multi-role organizations.',
              link: externalDocLink(
                docUrl('3.0-authentication-and-rbac.md'),
                'Auth & Access Control Docs',
              ),
            },
            {
              badge: 'Standalone Plugins',
              title: 'Independent Supported Plugins + Payload-Realtime',
              description:
                'Every companion plugin can be used independently in any Payload CMS project without Asaas installed — including Payload-Realtime for sockets and omnichannel notifications.',
              link: internalPageLink(pageIds, 'ecosystem', 'Browse Standalone Plugins'),
            },
          ],
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'surface',
          mediaPosition: 'end',
          badge: 'Best Modern WordPress Alternative',
          title: 'Payload CMS + Asaas:',
          titleHighlight: 'Own Your Code, Infrastructure & Data',
          description:
            'Built on Next.js 16, React 19, TypeScript, and Payload CMS v3, Asaas replaces fragile WordPress plugin stacks with a cohesive, modern platform. Customize branding, pages, and workflows directly in the full-featured Admin Panel or write anything you want in TypeScript just like any standard Payload CMS project.',
          highlights: [
            {
              icon: 'shield',
              text: 'You own 100% of the source code, database schema, S3 storage, and hosting',
            },
            {
              icon: 'layers',
              text: 'Full-featured Admin Panel included — never build a separate admin panel again',
            },
            {
              icon: 'code',
              text: 'Customize visually in Admin or extend everything in code like any Payload project',
            },
            {
              icon: 'check',
              text: 'Powered by Better Auth: secure login, account management & extensible roles',
            },
          ],
          media: { image: mediaIds.wordpressAlternativeSpotlight, fit: 'cover' },
          mediaCaption:
            'Architecture graphic comparing modern Payload CMS + Asaas vs legacy WordPress plugins.',
          primaryButton: {
            link: internalPageLink(pageIds, 'features', 'Compare Full Capabilities'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'for-developers', 'For Developers'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'default',
          mediaPosition: 'start',
          badge: 'Get Started with Asaas',
          title: 'How to Build Your Next Project',
          titleHighlight: 'with create-asaas-app in Minutes',
          description:
            'Eliminate weeks of repetitive setup so developers can focus exclusively on core business logic. Run create-asaas-app, connect your MongoDB database and S3 cloud storage, and launch an extensible Payload CMS project with an upgraded Admin experience right away.',
          highlights: [
            { icon: 'zap', text: 'Step 1: Scaffold cleanly with npx create-asaas-app@latest' },
            { icon: 'layers', text: 'Step 2: Connect your own MongoDB database (DATABASE_URL)' },
            { icon: 'globe', text: 'Step 3: Connect Amazon S3 or Cloudflare R2 storage (S3_*)' },
            {
              icon: 'check',
              text: 'Step 4: Run pnpm dev, sign in with Better Auth, and customize in Admin or code',
            },
          ],
          media: { image: mediaIds.howToBuildHero, fit: 'cover' },
          mediaCaption:
            'Composite screenshot of create-asaas-app CLI, .env database/S3 setup, and running Admin UI.',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'Get Started Step-by-Step'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(DOCS_INDEX_URL, 'Read Main GitHub Docs'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'contrast',
          mediaPosition: 'end',
          badge: 'Standalone Plugins & Payload-Realtime',
          title: 'Use Our Plugins Independently in Any Payload Project',
          titleHighlight: '& Support Asaas with Payload-Realtime',
          description:
            'Asaas ships a suite of supported companion plugins that work independently in any Payload CMS project — even without Asaas installed. Activate Payload-Realtime to power WebSockets, in-app alerts, Web Push, Telegram, WhatsApp, SMS, and Email from one unified hub at affordable prices, directly supporting open-source Asaas development.',
          highlights: [
            { icon: 'zap', text: 'Sockets & Live In-App Notifications + Web Push out of the box' },
            {
              icon: 'globe',
              text: 'Telegram, WhatsApp, SMS, and Email orchestrated in one single dashboard',
            },
            {
              icon: 'layers',
              text: 'Manage plans, quotas & usage analytics from one place at affordable pricing',
            },
            {
              icon: 'check',
              text: 'All supported plugins work standalone in any Payload CMS project without Asaas',
            },
          ],
          media: { image: mediaIds.payloadRealtimeSpotlight, fit: 'cover' },
          mediaCaption:
            'Screenshot of Payload-Realtime multi-channel dashboard and Usage & Analytics view.',
          primaryButton: {
            link: internalPageLink(pageIds, 'ecosystem', 'Explore Standalone Plugins'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'support-us', 'See All Ways to Support Asaas'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featuredProducts',
          alternateBgColor: false,
          heading: 'Test Live Checkout & Support Open-Source Asaas',
          subheading:
            'Every product below runs on our live multi-currency eCommerce engine. Buying any item lets you test the full checkout experience firsthand while directly supporting the free open-source Asaas project.',
          selectionMode: 'dynamic',
          limit: 4,
          sort: '-createdAt',
          layout: 'grid',
          viewAllLink: '/products',
        },
        {
          blockType: 'services-grid',
          alternateBgColor: true,
          heading: 'Book a Live Demo, Consultation or Troubleshooting Session',
          subheading:
            'Experience our built-in booking engine while scheduling 1-on-1 architecture guidance, project discovery, or troubleshooting with the core team at Bunyaan Ltd.',
          mode: 'auto',
          limit: 6,
          columns: '3',
          showViewAll: true,
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'surface',
          mediaPosition: 'start',
          badge: 'Build Your Next Project With Asaas • Bunyaan Ltd (UK)',
          title: 'Want to Build Your Next Project with Asaas?',
          titleHighlight: 'Consult With Us or Hire Bunyaan Ltd',
          description:
            'Whether you want pre- or post-development architecture consulting, troubleshooting, or a turnkey custom build by Bunyaan Ltd (bunyaan.io — a registered UK company), we deliver production-grade, architecture-proven engineering — not fragile AI vibe coding.',
          highlights: [
            {
              icon: 'shield',
              text: 'Created & maintained by Bunyaan Ltd — registered UK engineering company',
            },
            {
              icon: 'code',
              text: 'Architecture-proven, tested production builds instead of brittle AI vibe coding',
            },
            {
              icon: 'sparkles',
              text: 'Pre-development planning & post-development code audits or troubleshooting',
            },
            {
              icon: 'check',
              text: '100% handover of code, infrastructure & data — all rights clear',
            },
          ],
          media: { image: mediaIds.workWithUsHero, fit: 'cover' },
          mediaCaption: 'Bunyaan Ltd (bunyaan.io) engineering team & consultation showcase visual.',
          primaryButton: {
            link: internalPageLink(pageIds, 'work-with-us', 'Work With Us'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'contact-us', 'Contact Us or Book Consultation'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'showcaseBento',
          surfaceVariant: 'default',
          layoutMode: 'bento',
          badge: 'Included Out of the Box',
          title: 'One Platform. Everything You Need Without Rebuilding Admin.',
          subtitle:
            'Storefronts, bookings, live inline content editing, Better Auth security, and Payload-Realtime notifications unified into one clean project.',
          items: showcaseItemsEn,
          primaryButton: {
            link: internalPageLink(pageIds, 'use-cases', 'See Industry Use Cases'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(
              docUrl('2.1-interactive-blocks-and-services.md'),
              'Blocks Guide in Docs',
            ),
            variant: 'outline',
            size: 'default',
          },
        },
        ...(featuredPostId
          ? [
              {
                blockType: 'featuredPost',
                alternateBgColor: true,
                badge: 'From the Blog',
                sectionTitle: 'Featured Story: Why Teams Choose Payload CMS + Asaas',
                post: featuredPostId,
                ctaLabel: 'Read Full Article',
              },
            ]
          : []),
        {
          blockType: 'subscriptionBlock',
          alternateBgColor: false,
          title: 'Follow Asaas Releases & Open-Source Updates',
          description:
            'Subscribe for release notes, new standalone Payload plugins, and practical architecture playbooks.',
        },
        {
          blockType: 'ctaBanner',
          title: 'Support Open-Source Innovation on GitHub & Build with Confidence',
          subtitle:
            'Star, sponsor, and contribute to github.com/bunyaan-tech/Asaas — created and maintained by Bunyaan Ltd (bunyaan.io), UK. All rights reserved for Bunyaan Ltd.',
          variant: 'gradient',
          primaryButton: {
            link: internalPageLink(pageIds, 'support-us', 'Support Us'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: externalDocLink(GITHUB_SUPPORT_URL, 'Support Us on GitHub'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
      layoutAr: [
        {
          blockType: 'heroSplit',
          alternateBgColor: false,
          badge: 'إضافة مجانية ومفتوحة المصدر لـ Payload CMS • من شركة Bunyaan Ltd البريطانية',
          title: 'الإضافة المجانية مفتوحة المصدر لـ Payload CMS.',
          titleHighlight: 'الجسر الذكي بين المطورين وصنّاع المحتوى.',
          subtitle:
            'بينما يميل Payload CMS نحو المطورين، تمنحك إضافة أساس قوة كاملة لصنّاع المحتوى عبر لوحة تحكم شاملة متكاملة (تغنيك عن بناء أي لوحة تحكم أخرى)، ومكونات بصرية جاهزة، وأمان Better Auth، مع اختصار الأكواد المتكررة وملكية كاملة للكود والبنية التحتية والبيانات.',
          mockupPosition: 'end',
          showTrustProof: true,
          mockupImage: { image: mediaIds.heroDashboard, fit: 'cover' },
          ratingScore: 'مفتوح المصدر',
          trustText:
            'من تطوير وصيانة شركة بنيان المحدودة Bunyaan Ltd (شركة مسجلة في المملكة المتحدة • bunyaan.io) — جميع الحقوق محفوظة لشركة Bunyaan Ltd',
          floatingStatValue: 'مجانية 100%',
          floatingStatLabel: 'إضافة Payload مفتوحة المصدر',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'ابدأ مشروعك مع أساس'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: externalDocLink(REPO_BASE_URL, 'مستودع GitHub'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'logoCards',
          alternateBgColor: true,
          title: 'Payload CMS + أساس — مبنية على أحدث التقنيات المفتوحة',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'كيف تبني مشروعك'),
            variant: 'outline',
            size: 'default',
          },
          cards: stackCardsAr,
        },
        {
          blockType: 'imageText',
          alternateBgColor: false,
          imagePosition: 'left',
          title: 'من تطوير وصيانة شركة بنيان المحدودة Bunyaan Ltd',
          description:
            'يتم تطوير وصيانة ودعم منصة أساس بواسطة شركة بنيان المحدودة Bunyaan Ltd (المملكة المتحدة) — https://bunyaan.io. تعرّف على خدماتنا الهندسية المتكاملة، والاستشارات التقنية، والحلول المخصصة المبنية على Payload CMS والبرمجيات مفتوحة المصدر.',
          image: { image: mediaIds.bunyaanLogo, fit: 'contain' },
          primaryButton: {
            link: externalDocLink(BUNYAAN_URL, 'زيارة موقع bunyaan.io'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: externalDocLink(`${BUNYAAN_URL}/#contact`, 'تواصل مع شركة بنيان'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'لماذا يُعد Payload CMS + أساس أفضل بديل عصري لووردبريس؟',
          subtitle:
            'تقنيات حديثة، تخصيص كامل من لوحة التحكم وبالكود البرمجي تماماً كأي مشروع Payload CMS قياسي، مع ملكية حقيقية لكل سطر كود وبيانات.',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              badge: 'مجانية ومفتوحة المصدر',
              title: 'إضافة مجانية مفتوحة المصدر لـ Payload CMS',
              description:
                'تصفح الكود وشارك في التطوير عبر مستودع GitHub (github.com/bunyaan-tech/Asaas). من إنشاء وصيانة شركة Bunyaan Ltd المسجلة في المملكة المتحدة.',
              link: externalDocLink(REPO_BASE_URL, 'زيارة مستودع GitHub'),
            },
            {
              badge: 'بين المطورين وصنّاع المحتوى',
              title: 'جسر متوازن بين المطور وصانع المحتوى',
              description:
                'بينما ينحاز Payload للمطورين، تنحاز أساس لصنّاع المحتوى بالتحرير المباشر والمكونات الجاهزة، مع تخلص المطورين من كتابة الأساسيات المتكررة.',
              link: internalPageLink(pageIds, 'for-content-creators', 'تجربة صنّاع المحتوى'),
            },
            {
              badge: 'لوحة تحكم شاملة',
              title: 'لوحة تحكم كاملة — لا حاجة لبناء لوحة أخرى',
              description:
                'تحكّم كامل 100% بالمصادقة والأدوار، نظام الثيمات والألوان، تعدد اللغات LTR/RTL، وتخصيص الهيدر والشروط، والمتجر والحجوزات من مكان واحد.',
              link: internalPageLink(pageIds, 'admin-features', 'المميزات التفصيلية للوحة التحكم'),
            },
            {
              badge: 'ملكية كاملة 100%',
              title: 'تملك الكود، البنية التحتية، والبيانات',
              description:
                'خصّص التصميم والمزايا من لوحة التحكم أو عبر الكود البرمجي بحرية تامة، واستخدم مشروع أساس كما تستخدم أي مشروع Payload CMS عادي دون قيود.',
              link: internalPageLink(pageIds, 'for-developers', 'حرية المطورين'),
            },
            {
              badge: 'أمان Better Auth',
              title: 'تسجيل دخول آمن وصلاحيات قابلة للتوسيع',
              description:
                'نعتمد Better Auth لدعم تسجيل الدخول الآمن، وإدارة الحسابات، والتحكم بالوصول، ونظام أدوار وصلاحيات مرن وقابل للتوسيع.',
              link: externalDocLink(
                docUrl('3.0-authentication-and-rbac.md'),
                'وثائق المصادقة والصلاحيات',
              ),
            },
            {
              badge: 'إضافات مستقلة',
              title: 'إضافات مستقلة مدعومة + Payload-Realtime',
              description:
                'يمكن استخدام كل إضافة مدعومة بشكل مستقل تماماً في أي مشروع Payload CMS دون الحاجة لتثبيت أساس — ومنها Payload-Realtime.',
              link: internalPageLink(pageIds, 'ecosystem', 'استعرض الإضافات المستقلة'),
            },
          ],
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'surface',
          mediaPosition: 'end',
          badge: 'أفضل بديل لووردبريس',
          title: 'Payload CMS + أساس:',
          titleHighlight: 'ملكية كاملة للكود والبنية التحتية والبيانات',
          description:
            'مبنية على Next.js 16 وReact 19 وTypeScript وPayload v3، لتقدم بديلاً عصرياً متفوقاً عن ووردبريس بميزات متكاملة جاهزة من الصندوق دون تعارض الإضافات. يمكنك التخصيص من لوحة التحكم أو بالكود كما في أي مشروع Payload CMS.',
          highlights: [
            {
              icon: 'shield',
              text: 'أنت تملك الكود وتملك البنية التحتية وتملك قاعدة البيانات بالكامل',
            },
            { icon: 'layers', text: 'لوحة تحكم شاملة تضم كل ما تحتاجه فلا تحتاج لبناء لوحة أخرى' },
            { icon: 'code', text: 'قابلة للتخصيص العالي من لوحة التحكم ومن الكود البرمجي معاً' },
            {
              icon: 'check',
              text: 'مدعومة بـ Better Auth لإدارة الحسابات والأمان ونظام الأدوار المرن',
            },
          ],
          media: { image: mediaIds.wordpressAlternativeSpotlight, fit: 'cover' },
          mediaCaption:
            'مخطط يوضح مقارنة Payload CMS + أساس كبديل حديث لووردبريس مع ملكية الكود والبيانات.',
          primaryButton: {
            link: internalPageLink(pageIds, 'features', 'مقارنة المميزات الكاملة'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'for-developers', 'للمطورين'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'default',
          mediaPosition: 'start',
          badge: 'ابدأ مع أساس',
          title: 'كيف تبني مشروعك باستخدام أساس',
          titleHighlight: 'عبر create-asaas-app في دقائق',
          description:
            'وفّر على فريقك بناء الأساسيات المتكررة وركّز على جوهر أعمالك. اتبع خطواتنا المرتبة لتأسيس المشروع عبر create-asaas-app، وربط قاعدة البيانات وتخزين السحابة S3، والانطلاق فوراً.',
          highlights: [
            { icon: 'zap', text: 'الخطوة 1: إنشاء المشروع بأمر npx create-asaas-app@latest' },
            { icon: 'layers', text: 'الخطوة 2: ربط قاعدة بيانات MongoDB عبر DATABASE_URL' },
            { icon: 'globe', text: 'الخطوة 3: ربط تخزين الملفات السحابي S3 أو Cloudflare R2' },
            {
              icon: 'check',
              text: 'الخطوة 4: تشغيل الموقع والبدء بالتخصيص من لوحة التحكم أو الكود',
            },
          ],
          media: { image: mediaIds.howToBuildHero, fit: 'cover' },
          mediaCaption:
            'لقطة شاشة لتشغيل create-asaas-app وإعداد قاعدة البيانات وS3 وفتح لوحة الإدارة.',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'كيف تبني مشروعك خطوة بخطوة'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(DOCS_INDEX_URL, 'التوثيق الكامل على GitHub'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'contrast',
          mediaPosition: 'end',
          badge: 'إضافات مستقلة + Payload-Realtime',
          title: 'إضافات تعمل باستقلالية في أي مشروع Payload',
          titleHighlight: 'وادعم أساس عبر Payload-Realtime',
          description:
            'تضم أساس مجموعة إضافات مدعومة تعمل بشكل مستقل في أي مشروع CMS دون اشتراط تثبيت أساس. وتمنحك إضافة Payload-Realtime البنية التحتية لتفعيل الإشعارات والتواصل الفوري عبر WebSockets وإشعارات التطبيق والمتصفح وتيليجرام وواتساب والرسائل النصية والبريد الإلكتروني مع إدارة الاشتراك من مكان واحد وبأسعار مناسبة تدعم استمرار مشروع أساس.',
          highlights: [
            { icon: 'zap', text: 'تواصل فوري عبر WebSockets وإشعارات التطبيق والمتصفح Web Push' },
            { icon: 'globe', text: 'تيليجرام وواتساب وSMS والبريد الإلكتروني من مكان واحد' },
            {
              icon: 'layers',
              text: 'إدارة الاشتراك والاستهلاك والإحصائيات من لوحة موحدة وبأسعار مناسبة',
            },
            {
              icon: 'check',
              text: 'جميع الإضافات المدعومة تعمل مستقلة في أي مشروع Payload CMS بدون أساس',
            },
          ],
          media: { image: mediaIds.payloadRealtimeSpotlight, fit: 'cover' },
          mediaCaption: 'لقطة لوحة Payload-Realtime وتحليلات القنوات الفورية.',
          primaryButton: {
            link: internalPageLink(pageIds, 'ecosystem', 'استعرض الإضافات المستقلة'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'support-us', 'طرق دعم مشروع أساس'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featuredProducts',
          alternateBgColor: false,
          heading: 'جرّب نظام المتجر الإلكتروني وادعم مشروع أساس',
          subheading:
            'تتيح لك شراء أي منتج أدناه تجربة نظام التجارة الإلكترونية والدفع الفعلي في أساس، وفي الوقت نفسه تدعم بشكل مباشر تطوير هذا المشروع المجاني مفتوح المصدر.',
          selectionMode: 'dynamic',
          limit: 4,
          sort: '-createdAt',
          layout: 'grid',
          viewAllLink: '/products',
        },
        {
          blockType: 'services-grid',
          alternateBgColor: true,
          heading: 'احجز عرضاً تعريفياً أو جلسة استشارية أو حل مشكلات',
          subheading:
            'جرّب نظام الحجوزات المدمج أثناء حجز جلسة استشارية قبل التطوير أو بعده مع الفريق الهندسي لشركة Bunyaan Ltd.',
          mode: 'auto',
          limit: 6,
          columns: '3',
          showViewAll: true,
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'surface',
          mediaPosition: 'start',
          badge: 'ابنِ مشروعك القادم مع أساس • شركة بنيان Bunyaan Ltd',
          title: 'هل ترغب في تطوير مشروعك القادم باستخدام أساس؟',
          titleHighlight: 'تواصل معنا أو احجز استشارة أو وظّف فريقنا',
          description:
            'سواء كنت تحتاج إلى استشارة قبل أو بعد التطوير، أو ترغب في توظيف شركة بنيان المحدودة (Bunyaan Ltd — شركة مسجلة في المملكة المتحدة • bunyaan.io) لتطوير مشروعك بالكامل، نقدم بناءً هندسياً متيناً ومختبراً بجودة إنتاجية حقيقية — وليس مجرد كود سريع هش بالذكاء الاصطناعي.',
          highlights: [
            {
              icon: 'shield',
              text: 'إبداع وصيانة شركة Bunyaan Ltd البريطانية المسجلة (bunyaan.io)',
            },
            {
              icon: 'code',
              text: 'هندسة برمجية عالية الجودة ومختبرة بعيداً عن هشة الحلول السريعة',
            },
            {
              icon: 'sparkles',
              text: 'استشارات معمارية ومراجعة كود وحل مشكلات قبل أو بعد الإطلاق',
            },
            { icon: 'check', text: 'تسليم كامل للكود والبنية التحتية والبيانات بملكية خالصة لك' },
          ],
          media: { image: mediaIds.workWithUsHero, fit: 'cover' },
          mediaCaption: 'صورة فريق الهندسة والاستشارات في شركة Bunyaan Ltd (bunyaan.io).',
          primaryButton: {
            link: internalPageLink(pageIds, 'work-with-us', 'اعمل معنا'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'contact-us', 'تواصل معنا أو احجز استشارة'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'showcaseBento',
          surfaceVariant: 'default',
          layoutMode: 'bento',
          badge: 'جاهز من اليوم الأول',
          title: 'كل ما تحتاجه في منصة واحدة — دون بناء لوحة تحكم أخرى',
          subtitle:
            'تعرّف بصرياً على تكامل المتجر الإلكتروني، نظام الحجوزات، التحرير المرئي المباشر، أمان Better Auth، وتنبيهات Payload-Realtime.',
          items: showcaseItemsAr,
          primaryButton: {
            link: internalPageLink(pageIds, 'use-cases', 'شاهد حالات الاستخدام'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(
              docUrl('2.1-interactive-blocks-and-services.md'),
              'دليل المكونات التفاعلية',
            ),
            variant: 'outline',
            size: 'default',
          },
        },
        ...(featuredPostId
          ? [
              {
                blockType: 'featuredPost',
                alternateBgColor: true,
                badge: 'من المدونة',
                sectionTitle: 'مقال مميز: لماذا تختار الفرق Payload CMS + أساس',
                post: featuredPostId,
                ctaLabel: 'اقرأ المقال كاملاً',
              },
            ]
          : []),
        {
          blockType: 'subscriptionBlock',
          alternateBgColor: false,
          title: 'تابع أحدث إصدارات أساس والمستجدات مفتوحة المصدر',
          description:
            'اشترك لتصلك أخبار الإضافات المستقلة الجديدة وأدلة التطوير العملية أولاً بأول.',
        },
        {
          blockType: 'ctaBanner',
          title: 'ادعم الابتكار مفتوح المصدر على GitHub وابنِ مشروعك بثقة',
          subtitle:
            'ادعمنا على github.com/bunyaan-tech/Asaas أو استعرض طرق الدعم — أساس منتج من إنشاء وصيانة شركة Bunyaan Ltd البريطانية (bunyaan.io)، وجميع الحقوق محفوظة لشركة Bunyaan Ltd.',
          variant: 'gradient',
          primaryButton: {
            link: internalPageLink(pageIds, 'support-us', 'ادعم المشروع'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: externalDocLink(GITHUB_SUPPORT_URL, 'ادعمنا على GitHub'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
    },

    // ── 2. FEATURES ────────────────────────────────────────────────────────────
    {
      slug: 'features',
      title: { en: 'Features', ar: 'المميزات' },
      metaTitle: {
        en: 'Features — Best Modern WordPress Alternative for Payload CMS | Asaas',
        ar: 'المميزات — أفضل بديل عصري لووردبريس على Payload CMS | أساس',
      },
      metaDescription: {
        en: 'Explore every feature of Asaas: free open-source Payload CMS plugin by Bunyaan Ltd, full-featured Admin Panel, Better Auth, Payload-Realtime, eCommerce, Bookings, and 100% ownership.',
        ar: 'اكتشف مميزات أساس: إضافة مجانية مفتوحة المصدر لـ Payload CMS من Bunyaan Ltd، لوحة تحكم متكاملة، Better Auth، Payload-Realtime، متاجر وحجوزات وملكية كاملة.',
      },
      layoutEn: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'Home', url: '/' },
            { label: 'Features', url: '/features' },
          ],
          badge: 'Free Open-Source Plugin for Payload CMS • Best WordPress Alternative',
          alignment: 'center',
          title: 'Built on Modern Technologies. Full Admin Panel. Total Ownership.',
          subtitle:
            'Payload CMS + Asaas is the best WordPress alternative — bridging developers and content creators with a full-featured Admin Panel (so you never need another admin panel), Better Auth security, and customizable code where you own your code, infrastructure, and data.',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'Get Started with Asaas'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: externalDocLink(REPO_BASE_URL, 'GitHub Repository'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'surface',
          mediaPosition: 'end',
          badge: 'Best Modern WordPress Alternative',
          title: 'Customizable in Admin Panel & Code',
          titleHighlight: 'Like Any Standard Payload CMS Project',
          description:
            'Where Payload CMS leans toward developers, Asaas leans toward content creators — offering 50+ visual blocks, inline frontend editing, dynamic themes, Better Auth roles, and a full-featured Admin Panel that contains everything you need. At the same time, engineers can customize anything in code with 100% ownership.',
          highlights: [
            {
              icon: 'layers',
              text: 'Full-featured Admin Panel — no need to ever build another admin panel',
            },
            {
              icon: 'code',
              text: 'Customize both visually in Admin and in code like any Payload CMS project',
            },
            {
              icon: 'shield',
              text: 'Better Auth for secure login, account management & extensible role system',
            },
            {
              icon: 'globe',
              text: 'Own your code, own your infrastructure, and own your data forever',
            },
          ],
          media: { image: mediaIds.featuresCmsBuilder, fit: 'cover' },
          mediaCaption: 'Visual page builder alongside theme controls & admin experience.',
          primaryButton: {
            link: externalDocLink(docUrl('2.0-cms-pages-and-routing.md'), 'CMS & Routing Docs'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(docUrl('2.4-theme-system.md'), 'Theme System Docs'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'Nine Integrated Pillars — Ready Out of the Box',
          subtitle:
            'Use the complete suite inside Asaas or install companion plugins independently in any Payload CMS project without Asaas installed.',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              badge: '01 · Content Creators First',
              title: 'Visual Page Builder & Inline Editor',
              description:
                'Build responsive landing pages, FAQs, and comparison tables visually, or edit text and swap photos directly on live pages.',
              link: internalPageLink(pageIds, 'for-content-creators', 'For Content Creators'),
            },
            {
              badge: '02 · Better Auth Security',
              title: 'Auth, Accounts & Extensible RBAC',
              description:
                'Secured login, account management, fine-grained access control, and an extensible role system powered by Better Auth.',
              link: externalDocLink(
                docUrl('3.0-authentication-and-rbac.md'),
                'Read Auth & RBAC Docs',
              ),
            },
            {
              badge: '03 · Payload-Realtime',
              title: 'Sockets & Omnichannel Notifications',
              description:
                'Activate WebSockets, in-app, Web Push, Telegram, WhatsApp, SMS & Email managed from one affordable hub that supports Asaas.',
              link: internalPageLink(pageIds, 'ecosystem', 'Explore Payload-Realtime'),
            },
            {
              badge: '04 · Online Storefront',
              title: 'Multi-Currency eCommerce & Zones',
              description:
                'Manage product variants, digital products, regional shipping zones, multi-gateway checkout (Stripe, PayPal, COD) & verified reviews.',
              link: externalDocLink(docUrl('4.2-ecommerce-system.md'), 'Read Commerce Docs'),
            },
            {
              badge: '05 · Scheduling',
              title: '5-Step Appointment Bookings',
              description:
                'Run clinics, studios, and consulting calendars with staff availability schedules, double-booking guards, and automated reminders.',
              link: externalDocLink(
                docUrl('4.6-reservations-and-bookings.md'),
                'Read Booking Docs',
              ),
            },
            {
              badge: '06 · Complete Admin Panel',
              title: 'Everything Built Into One Admin Hub',
              description:
                '100% auth & role control, themes, unlimited LTR/RTL languages, conditional headers, orders, bookings & live notifications — no separate admin panel required.',
              link: internalPageLink(pageIds, 'admin-features', 'Detailed Admin Features'),
            },
            {
              badge: '07 · Developer Freedom',
              title: 'Zero Boilerplate + Pure Payload Code',
              description:
                'Use your project exactly like any standard Payload CMS app — focus on your core business instead of rewriting auth & billing.',
              link: internalPageLink(pageIds, 'for-developers', 'For Developers'),
            },
            {
              badge: '09 · Intelligent Assistance',
              title: 'AI Copilot — @bunyaan/payload-ai',
              description:
                'Optional permission-guarded AI assistance connected to your content and knowledge base with review diffs before applying changes.',
              link: externalDocLink(
                docUrl('7.0-ai-copilot-integration.md'),
                'Read AI Copilot Docs',
              ),
            },
          ],
        },
        {
          blockType: 'comparisonTable',
          alternateBgColor: true,
          badge: 'Why Payload CMS + Asaas Wins',
          title: 'Payload CMS + Asaas vs. Legacy WordPress vs. Disconnected SaaS',
          subtitle:
            'Keep 100% ownership of your code, infrastructure, and data with modern TypeScript speed — created and maintained by Bunyaan Ltd (UK).',
          columnHeaders: [
            { title: 'Payload CMS + Asaas', badge: 'Free & Open Source', isHighlight: true },
            {
              title: 'Legacy WordPress',
              badge: 'Plugin Bloat & Security Risk',
              isHighlight: false,
            },
            { title: 'Closed SaaS Builders', badge: 'Zero Ownership', isHighlight: false },
          ],
          categories: [
            {
              categoryName: 'Ownership, Stack & Extensibility',
              features: [
                {
                  name: 'You Own the Code, Infrastructure & Data',
                  col1Type: 'check',
                  col2Type: 'text',
                  col2Value: 'PHP monolith / mixed plugins',
                  col3Type: 'cross',
                },
                {
                  name: 'Modern Stack (Next.js 16, React 19, TypeScript)',
                  col1Type: 'check',
                  col2Type: 'cross',
                  col3Type: 'text',
                  col3Value: 'Proprietary templates',
                },
                {
                  name: 'Customizable in Both Admin Panel & Code',
                  col1Type: 'check',
                  col2Type: 'text',
                  col2Value: 'Fragile theme hooks',
                  col3Type: 'cross',
                },
              ],
            },
            {
              categoryName: 'Admin Experience, Security & Real-Time',
              features: [
                {
                  name: 'Full-Featured Admin Panel (No Extra Panel Needed)',
                  col1Type: 'check',
                  col2Type: 'text',
                  col2Value: 'Cluttered dashboard',
                  col3Type: 'text',
                  col3Value: 'Locked per plan tier',
                },
                {
                  name: 'Better Auth Login, Account Management & Extensible RBAC',
                  col1Type: 'check',
                  col2Type: 'text',
                  col2Value: 'Basic role tables / add-ons',
                  col3Type: 'text',
                  col3Value: 'Limited SSO upsells',
                },
                {
                  name: 'Built-In Payload-Realtime (Sockets, WhatsApp, SMS, Telegram, Push, Email)',
                  col1Type: 'check',
                  col2Type: 'cross',
                  col3Type: 'cross',
                },
              ],
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'Ready to Build Your Next Project with Asaas?',
          subtitle:
            'Follow our create-asaas-app quickstart guide, explore standalone plugins, or work with Bunyaan Ltd (bunyaan.io).',
          variant: 'gradient',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'How to Build Your Project'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'work-with-us', 'Work With Us'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
      layoutAr: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'الرئيسية', url: '/' },
            { label: 'المميزات', url: '/features' },
          ],
          badge: 'إضافة مجانية مفتوحة المصدر لـ Payload CMS • أفضل بديل لووردبريس',
          alignment: 'center',
          title: 'تقنيات حديثة. لوحة تحكم متكاملة. وملكية كاملة لمشروعك.',
          subtitle:
            'يُعد Payload CMS + أساس أفضل بديل عصري لووردبريس — فهو يسد الفجوة بين المطورين وصنّاع المحتوى، ويوفر لوحة تحكم شاملة تضم كل ما تحتاجه فلا تضطر لبناء لوحة أخرى، مع أمان Better Auth وملكية كاملة للكود والبنية التحتية والبيانات.',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'ابدأ مشروعك مع أساس'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: externalDocLink(REPO_BASE_URL, 'مستودع GitHub'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'surface',
          mediaPosition: 'end',
          badge: 'أفضل بديل عصري لووردبريس',
          title: 'قابلة للتخصيص من لوحة التحكم وبالكود',
          titleHighlight: 'تماماً كأي مشروع Payload CMS قياسي',
          description:
            'بينما يميل Payload CMS نحو المطورين، تنحاز أساس لصنّاع المحتوى عبر أكثر من 50 مكوّناً بصرياً ومحرر الواجهة المباشر والثيمات المرنة ولوحة الإدارة الشاملة — مع منح المطورين حرية التعديل الكاملة في الكود وملكية 100% للمشروع.',
          highlights: [
            {
              icon: 'layers',
              text: 'لوحة تحكم شاملة لكل احتياجاتك — لا تحتاج لبناء لوحة تحكم أخرى أبداً',
            },
            {
              icon: 'code',
              text: 'قابلة للتخصيص من لوحة التحكم ومن الكود مثل أي مشروع Payload CMS',
            },
            {
              icon: 'shield',
              text: 'Better Auth لتسجيل الدخول وإدارة الحسابات والصلاحيات القابلة للتوسيع',
            },
            { icon: 'globe', text: 'أنت تملك الكود، وتملك البنية التحتية، وتملك البيانات بالكامل' },
          ],
          media: { image: mediaIds.featuresCmsBuilder, fit: 'cover' },
          mediaCaption: 'منشئ الصفحات البصري مع لوحة التحكم بالثيمات.',
          primaryButton: {
            link: externalDocLink(docUrl('2.0-cms-pages-and-routing.md'), 'وثائق الصفحات والتوجيه'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(docUrl('2.4-theme-system.md'), 'وثائق نظام الثيمات'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'تسع ركائز متكاملة — جاهزة من الصندوق',
          subtitle:
            'استفد من المنظومة كاملة داخل أساس، أو ثبّت أي إضافة مدعومة بشكل مستقل في أي مشروع Payload CMS بدون أساس.',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              badge: '01 · لصنّاع المحتوى',
              title: 'منشئ الصفحات والمحرر المرئي',
              description:
                'صمّم صفحات هبوط متكاملة بصرياً وعدّل النصوص والصور مباشرة على الواجهة الحية مع دعم العربية RTL.',
              link: internalPageLink(pageIds, 'for-content-creators', 'لصنّاع المحتوى'),
            },
            {
              badge: '02 · أمان Better Auth',
              title: 'المصادقة والحسابات ونظام الأدوار',
              description:
                'دعم شامل لتسجيل الدخول الآمن، وإدارة الحسابات، والتحكم بالوصول، ونظام أدوار قابل للتوسيع.',
              link: externalDocLink(
                docUrl('3.0-authentication-and-rbac.md'),
                'وثائق الصلاحيات والأمان',
              ),
            },
            {
              badge: '03 · Payload-Realtime',
              title: 'المقابس اللحظية والإشعارات الشاملة',
              description:
                'تفعيل WebSockets وإشعارات التطبيق والمتصفح وتيليجرام وواتساب وSMS والبريد من مكان واحد بسعر مناسب يدعم أساس.',
              link: internalPageLink(pageIds, 'ecosystem', 'استكشف Payload-Realtime'),
            },
            {
              badge: '04 · التجارة الإلكترونية',
              title: 'متجر متعدد العملات ومناطق الشحن',
              description:
                'إدارة المنتجات والمتغيرات والمنتجات الرقمية ومناطق الشحن وبوابات الدفع Stripe وPayPal والدفع عند الاستلام.',
              link: externalDocLink(docUrl('4.2-ecommerce-system.md'), 'وثائق التجارة الإلكترونية'),
            },
            {
              badge: '05 · نظام الحجوزات',
              title: 'حجوزات المواعيد من 5 خطوات',
              description:
                'تنظيم مواعيد العيادات والمستشارين وجداول الفريق ومنع تضارب الحجوزات مع تنبيهات فورية.',
              link: externalDocLink(docUrl('4.6-reservations-and-bookings.md'), 'وثائق الحجوزات'),
            },
            {
              badge: '06 · لوحة إدارة متكاملة',
              title: 'كل الأدوات في لوحة تحكم واحدة',
              description:
                'تحكم كامل بالمصادقة والأدوار، الثيمات، اللغات LTR/RTL، شروط الهيدر، الطلبات والمواعيد — فلا تحتاج لبناء لوحة تحكم إضافية.',
              link: internalPageLink(pageIds, 'admin-features', 'المميزات التفصيلية للإدارة'),
            },
            {
              badge: '07 · راحة المطورين',
              title: 'إلغاء الأكواد المتكررة + قوة Payload',
              description:
                'استخدم المشروع مثل أي تطبيق Payload CMS وركّز على منطق عملك الأساسي بدلاً من إعادة بناء الأساسيات.',
              link: internalPageLink(pageIds, 'for-developers', 'للمطورين'),
            },
            {
              badge: '09 · مساعدة ذكية',
              title: 'مساعد الذكاء الاصطناعي payload-ai',
              description:
                'حزمة اختيارية للمساعدة في الصياغة والبحث ضمن صلاحيات واضحة ومراجعة التعديلات قبل اعتمادها.',
              link: externalDocLink(
                docUrl('7.0-ai-copilot-integration.md'),
                'وثائق الذكاء الاصطناعي',
              ),
            },
          ],
        },
        {
          blockType: 'comparisonTable',
          alternateBgColor: true,
          badge: 'لماذا يتفوق Payload CMS + أساس',
          title: 'مقارنة Payload CMS + أساس مع ووردبريس التقليدي ومنصات SaaS المغلقة',
          subtitle:
            'احتفظ بملكية 100% للكود والبنية التحتية والبيانات مع سرعة TypeScript الحديثة — من تطوير Bunyaan Ltd (UK).',
          columnHeaders: [
            { title: 'Payload CMS + أساس', badge: 'مجاني ومفتوح المصدر', isHighlight: true },
            { title: 'ووردبريس التقليدي', badge: 'تعارض الإضافات وبطء', isHighlight: false },
            { title: 'منصات SaaS المغلقة', badge: 'بدون ملكية حقيقية', isHighlight: false },
          ],
          categories: [
            {
              categoryName: 'الملكية، التقنيات، والمرونة',
              features: [
                {
                  name: 'ملكية كاملة للكود والبنية التحتية والبيانات',
                  col1Type: 'check',
                  col2Type: 'text',
                  col2Value: 'كود PHP قديم وإضافات مبعثرة',
                  col3Type: 'cross',
                },
                {
                  name: 'تقنيات حديثة (Next.js 16 وReact 19 وTypeScript)',
                  col1Type: 'check',
                  col2Type: 'cross',
                  col3Type: 'text',
                  col3Value: 'قوالب مقيدة ومغلقة',
                },
                {
                  name: 'تخصيص عالٍ من لوحة التحكم ومن الكود البرمجي معاً',
                  col1Type: 'check',
                  col2Type: 'text',
                  col2Value: 'قيود في القوالب والإضافات',
                  col3Type: 'cross',
                },
              ],
            },
            {
              categoryName: 'تجربة الإدارة، الأمان، والتواصل الفوري',
              features: [
                {
                  name: 'لوحة تحكم شاملة تغنيك عن بناء أي لوحة أخرى',
                  col1Type: 'check',
                  col2Type: 'text',
                  col2Value: 'لوحة مزدحمة بالإضافات',
                  col3Type: 'text',
                  col3Value: 'مقيدة بباقات الاشتراك',
                },
                {
                  name: 'Better Auth للمصادقة وإدارة الحسابات والأدوار المرنة',
                  col1Type: 'check',
                  col2Type: 'text',
                  col2Value: 'أدوار محدودة تحتاج إضافات',
                  col3Type: 'text',
                  col3Value: 'ترقيات مدفوعة للـ SSO',
                },
                {
                  name: 'دعم أصيل لـ Payload-Realtime (Sockets، واتساب، SMS، تيليجرام، Push، بريد)',
                  col1Type: 'check',
                  col2Type: 'cross',
                  col3Type: 'cross',
                },
              ],
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'هل أنت مستعد لبناء مشروعك القادم باستخدام أساس؟',
          subtitle:
            'ابدأ بخطوات create-asaas-app أو تصفح الإضافات المستقلة أو اعمل مباشرة مع شركة Bunyaan Ltd (bunyaan.io).',
          variant: 'gradient',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'كيف تبني مشروعك'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'work-with-us', 'اعمل معنا'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
    },

    // ── 3. FOR DEVELOPERS ──────────────────────────────────────────────────────
    {
      slug: 'for-developers',
      title: { en: 'For Developers', ar: 'للمطورين' },
      metaTitle: {
        en: 'For Developers — Free Open-Source Payload CMS Plugin with Zero Boilerplate | Asaas',
        ar: 'للمطورين — إضافة مجانية مفتوحة المصدر لـ Payload CMS بلا أكواد متكررة | أساس',
      },
      metaDescription: {
        en: 'Use your Asaas project just like any standard Payload CMS project — with full code, infra, and data ownership, Better Auth RBAC, Payload-Realtime, and create-asaas-app.',
        ar: 'استخدم مشروع أساس تماماً كأي مشروع Payload CMS قياسي مع ملكية كاملة للكود والبنية والبيانات وBetter Auth وPayload-Realtime وcreate-asaas-app.',
      },
      layoutEn: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'Home', url: '/' },
            { label: 'For Developers', url: '/for-developers' },
          ],
          badge: 'Engineers & Payload Teams • Free & Open Source',
          alignment: 'start',
          title: 'Zero Boilerplate. Full Code Ownership. Just Like Any Payload Project.',
          subtitle:
            'Asaas provides Payload CMS projects with an upgraded Admin Panel experience and production-tested boilerplate so developers can focus on their project core business. Customize freely in both the Admin Panel and TypeScript code — you own the code, you own the infrastructure, and you own the data.',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'How to Build with create-asaas-app'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: externalDocLink(REPO_BASE_URL, 'GitHub Monorepo'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'contrast',
          mediaPosition: 'end',
          badge: 'Full Payload CMS Power + Better Auth + S3',
          title: 'Use Asaas Exactly Like',
          titleHighlight: 'Any Standard Payload CMS Project',
          description:
            'Nothing is hidden or locked down. Scaffold with npx create-asaas-app, connect your MongoDB database and S3 storage, and extend collections, hooks, blocks, and APIs in code while your content creators enjoy a complete, polished Admin Panel. Security is backed by Better Auth with extensible RBAC.',
          highlights: [
            {
              icon: 'zap',
              text: 'Scaffold fast via create-asaas-app and eliminate repetitive setup boilerplate',
            },
            {
              icon: 'code',
              text: 'Do whatever you want in code: custom collections, hooks, blocks & endpoints',
            },
            {
              icon: 'shield',
              text: 'Better Auth for secure login, account management & extensible role system',
            },
            {
              icon: 'layers',
              text: 'All supported companion plugins can also be used independently without Asaas',
            },
          ],
          media: { image: mediaIds.devsVibeCoding, fit: 'cover' },
          mediaCaption:
            'Developer workspace scaffolded via npx create-asaas-app with Payload config & AI rules.',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'Step-by-Step Build Guide'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(DOCS_SETUP_URL, 'GitHub Setup Guide'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'logoCards',
          alternateBgColor: false,
          title: 'Modern WordPress Alternative Stack — 100% Owned by You',
          primaryButton: {
            link: externalDocLink(DOCS_INDEX_URL, 'Browse Main Docs on GitHub'),
            variant: 'outline',
            size: 'default',
          },
          cards: stackCardsEn,
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: true,
          title: 'Clean Extension Points Documented End to End',
          subtitle:
            'Every plugin and module follows standard Payload CMS conventions and links directly to its GitHub docs.',
          columns: '3',
          variant: 'bordered',
          items: [
            {
              badge: 'UI & Blocks',
              title: 'Create & Override Page Blocks',
              description:
                'Register custom blocks into the page builder picker or swap any built-in block layout cleanly.',
              link: externalDocLink(
                docUrl('2.1-interactive-blocks-and-services.md'),
                'Blocks Guide',
              ),
            },
            {
              badge: 'Standalone Plugins',
              title: 'Independent Supported Plugins',
              description:
                'Use @bunyaan companion packages together inside Asaas or independently in any standalone Payload CMS project.',
              link: internalPageLink(pageIds, 'ecosystem', 'Explore Independent Plugins'),
            },
            {
              badge: 'Better Auth & RBAC',
              title: 'Secure Login & Extensible Roles',
              description:
                'Full support for Better Auth authentication, account management, granular access control, and extensible roles.',
              link: externalDocLink(docUrl('3.0-authentication-and-rbac.md'), 'Auth & RBAC Docs'),
            },
            {
              badge: 'Commerce & Money',
              title: 'Payments & Multi-Currency Contract',
              description:
                'Build safely on consistent currency math, shipping zone hooks, and multi-gateway webhooks.',
              link: externalDocLink(docUrl('4.5-payment-architecture.md'), 'Payment Architecture'),
            },
            {
              badge: 'Payload-Realtime',
              title: 'Sockets & 6-Channel Notifications',
              description:
                'Connect WebSockets, In-App, Web Push, Telegram, WhatsApp, SMS & Email managed from one affordable place.',
              link: externalDocLink(
                docUrl('6.1-realtime-notifications-architecture.md'),
                'Realtime Docs',
              ),
            },
            {
              badge: 'Proven Consultation',
              title: 'Need Architecture Help or a Build?',
              description:
                'Consult with Bunyaan Ltd (UK) before or after development — real proven engineering, not brittle AI vibe coding.',
              link: internalPageLink(pageIds, 'work-with-us', 'Work With Bunyaan Ltd'),
            },
          ],
        },
        {
          blockType: 'showcaseBento',
          surfaceVariant: 'default',
          layoutMode: 'grid-3',
          badge: 'Ready UI Library',
          title: 'Full-Featured Admin & Storefront Components Ready to Customize',
          subtitle:
            'Every component supports RTL mirroring, dark/light themes, localized CMS editing, and code-level overrides.',
          items: showcaseItemsEn,
          primaryButton: {
            link: externalDocLink(
              docUrl('2.2-admin-panel-and-components.md'),
              'Admin & Components Docs',
            ),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(REPO_BASE_URL, 'Asaas GitHub Monorepo'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'processSteps',
          alternateBgColor: true,
          badge: 'create-asaas-app Workflow',
          title: 'From npx create-asaas-app to Production in Four Clear Steps',
          subtitle: 'View the full walkthrough on our How to Build page or GitHub documentation.',
          layout: 'cards',
          steps: [
            {
              stepNumber: '01',
              title: 'Run create-asaas-app',
              description:
                'Run npx create-asaas-app@latest to scaffold Next.js 16, Payload v3, Better Auth, and boilerplate configuration.',
              icon: 'Zap',
            },
            {
              stepNumber: '02',
              title: 'Connect MongoDB & S3 Storage',
              description:
                'Set DATABASE_URL for MongoDB and S3_* credentials for Amazon S3 or Cloudflare R2 media storage.',
              icon: 'Settings',
            },
            {
              stepNumber: '03',
              title: 'Customize in Admin or Code',
              description:
                'Use the complete Admin Panel visually and extend collections, blocks, or plugins in code just like any Payload app.',
              icon: 'Layers',
            },
            {
              stepNumber: '04',
              title: 'Own Code, Infra & Data',
              description:
                'Deploy to any cloud or VPS you choose with 100% ownership and zero vendor lock-in.',
              icon: 'Rocket',
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'Ready to Build with Payload CMS + Asaas?',
          subtitle:
            'Open the step-by-step How to Build guide, browse GitHub docs, or hire Bunyaan Ltd (bunyaan.io) for expert engineering.',
          variant: 'gradient',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'How to Build Your Project'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: externalDocLink(DOCS_INDEX_URL, 'Main Docs on GitHub'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
      layoutAr: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'الرئيسية', url: '/' },
            { label: 'للمطورين', url: '/for-developers' },
          ],
          badge: 'للمطورين والفرق • مجانية ومفتوحة المصدر',
          alignment: 'start',
          title: 'بلا أكواد متكررة. بملكية كاملة للكود. مثل أي مشروع Payload قياسي.',
          subtitle:
            'توفر أساس لمشاريع Payload CMS لوحة إدارة محسّنة وكوداً تأسيسياً متيناً يتيح للمطورين التركيز على جوهر أعمالهم. خصّص من لوحة التحكم وبالكود كما تريد تماماً كأي مشروع Payload CMS — أنت تملك الكود والبنية التحتية والبيانات.',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'كيف تبني مشروعك بـ create-asaas-app'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: externalDocLink(REPO_BASE_URL, 'مستودع GitHub'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'contrast',
          mediaPosition: 'end',
          badge: 'قوة Payload CMS + Better Auth + S3',
          title: 'استخدم مشروع أساس تماماً',
          titleHighlight: 'مثل أي مشروع Payload CMS عادي',
          description:
            'لا توجد قيود أو تعقيدات مخفية. أنشئ المشروع بأمر npx create-asaas-app، اربط قاعدة بيانات MongoDB وتخزين السحابة S3، وأضف الجداول والمكونات والخدمات كما تشاء في الكود بينما يستمتع صنّاع المحتوى بلوحة تحكم كاملة المزايا مدعومة بأمان Better Auth.',
          highlights: [
            { icon: 'zap', text: 'ابدأ بسرعة عبر create-asaas-app وتخلص من إعادة كتابة الأساسيات' },
            { icon: 'code', text: 'خصّص أي شيء برمجياً: جداول، خطافات، مكونات وصفحات كما تشاء' },
            {
              icon: 'shield',
              text: 'Better Auth لتسجيل الدخول الآمن وإدارة الحسابات ونظام الأدوار المرن',
            },
            {
              icon: 'layers',
              text: 'الإضافات المدعومة يمكن استخدامها أيضاً باستقلالية دون تثبيت أساس',
            },
          ],
          media: { image: mediaIds.devsVibeCoding, fit: 'cover' },
          mediaCaption: 'مساحة عمل المطور بعد التشغيل بـ npx create-asaas-app.',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'دليل البناء خطوة بخطوة'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(DOCS_SETUP_URL, 'دليل الإعداد على GitHub'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'logoCards',
          alternateBgColor: false,
          title: 'بديل ووردبريس العصري — بملكية 100% لك',
          primaryButton: {
            link: externalDocLink(DOCS_INDEX_URL, 'تصفح التوثيق الرئيسي على GitHub'),
            variant: 'outline',
            size: 'default',
          },
          cards: stackCardsAr,
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: true,
          title: 'نقاط توسعة واضحة وموثقة بالكامل',
          subtitle:
            'تتبع جميع الوحدات معايير Payload CMS القياسية وترتبط مباشرة بوثائق مستودع GitHub.',
          columns: '3',
          variant: 'bordered',
          items: [
            {
              badge: 'الواجهات والمكونات',
              title: 'إنشاء وتخصيص مكونات الصفحات',
              description:
                'أضف مكونات جديدة مخصصة لهوية مشروعك أو خصّص سلوك المكونات الحالية بسهولة.',
              link: externalDocLink(
                docUrl('2.1-interactive-blocks-and-services.md'),
                'دليل المكونات',
              ),
            },
            {
              badge: 'إضافات مستقلة',
              title: 'استخدام الإضافات بشكل مستقل',
              description:
                'ثبّت أي إضافة مدعومة من منظومتنا في أي مشروع Payload CMS دون الحاجة لتثبيت أساس.',
              link: internalPageLink(pageIds, 'ecosystem', 'تصفح الإضافات المستقلة'),
            },
            {
              badge: 'Better Auth والصلاحيات',
              title: 'حماية الحسابات ونظام أدوار مرن',
              description:
                'دعم مدمج للمصادقة وإدارة الحسابات والتحكم بالوصول وتوسيع الأدوار via Better Auth.',
              link: externalDocLink(
                docUrl('3.0-authentication-and-rbac.md'),
                'وثائق الصلاحيات والأمان',
              ),
            },
            {
              badge: 'المال والمدفوعات',
              title: 'تعدد العملات وبوابات الدفع',
              description: 'بنية موحدة لحسابات الأسعار والعملات ومناطق الشحن ومعالجة الدفع بأمان.',
              link: externalDocLink(docUrl('4.5-payment-architecture.md'), 'معمارية المدفوعات'),
            },
            {
              badge: 'Payload-Realtime',
              title: 'المقابس اللحظية و6 قنوات تنبيه',
              description:
                'ربط WebSockets وإشعارات التطبيق والمتصفح وتيليجرام وواتساب وSMS والبريد من مكان واحد.',
              link: externalDocLink(
                docUrl('6.1-realtime-notifications-architecture.md'),
                'معمارية التواصل الفوري',
              ),
            },
            {
              badge: 'الاستشارة والتنفيذ',
              title: 'تحتاج استشارة أو تنفيذاً احترافياً؟',
              description:
                'استشر فريق شركة Bunyaan Ltd (bunyaan.io) قبل أو بعد التطوير — بناء هندسي موثوق وليس كوداً عشوائياً.',
              link: internalPageLink(pageIds, 'work-with-us', 'اعمل مع Bunyaan Ltd'),
            },
          ],
        },
        {
          blockType: 'showcaseBento',
          surfaceVariant: 'default',
          layoutMode: 'grid-3',
          badge: 'مكتبة واجهات جاهزة',
          title: 'لوحة تحكم كاملة ومكونات قابلة للتخصيص في الكود والإدارة',
          subtitle:
            'تدعم جميعها العربية RTL، الوضع الفاتح والداكن، والتعديل المباشر من لوحة التحكم أو الكود.',
          items: showcaseItemsAr,
          primaryButton: {
            link: externalDocLink(
              docUrl('2.2-admin-panel-and-components.md'),
              'وثائق لوحة الإدارة والمكونات',
            ),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(REPO_BASE_URL, 'مستودع GitHub الرئيسي'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'processSteps',
          alternateBgColor: true,
          badge: 'مسار create-asaas-app',
          title: 'من npx create-asaas-app إلى الإنتاج في 4 خطوات',
          subtitle: 'راجع الدليل الكامل في صفحة «كيف تبني مشروعك» أو في توثيق GitHub.',
          layout: 'cards',
          steps: [
            {
              stepNumber: '01',
              title: 'تشغيل create-asaas-app',
              description:
                'شغّل npx create-asaas-app@latest لتجهيز Next.js وPayload وBetter Auth تلقائياً.',
              icon: 'Zap',
            },
            {
              stepNumber: '02',
              title: 'ربط MongoDB وتخزين S3',
              description:
                'اضبط DATABASE_URL لقاعدة البيانات وبيانات S3 أو Cloudflare R2 لتخزين الوسائط سحابياً.',
              icon: 'Settings',
            },
            {
              stepNumber: '03',
              title: 'التخصيص من الإدارة أو الكود',
              description:
                'استخدم لوحة التحكم المتكاملة أو وسّع الجداول والمكونات برمجياً كأي تطبيق Payload.',
              icon: 'Layers',
            },
            {
              stepNumber: '04',
              title: 'ملكيتك الكاملة للكود والبنية والبيانات',
              description: 'انشر على أي خادم خاص بك بملكية كاملة 100% ودون قيود.',
              icon: 'Rocket',
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'مستعد لبناء مشروعك على Payload CMS + أساس؟',
          subtitle:
            'اتبع دليل البناء المرتب، تصفح التوثيق على GitHub، أو اعمل مع فريق Bunyaan Ltd (bunyaan.io).',
          variant: 'gradient',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'كيف تبني مشروعك'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: externalDocLink(DOCS_INDEX_URL, 'التوثيق الرئيسي على GitHub'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
    },

    // ── 4. FOR ADMINS ──────────────────────────────────────────────────────────
    {
      slug: 'for-admins',
      title: { en: 'For Admins', ar: 'لمدراء المواقع' },
      metaTitle: {
        en: 'For Administrators — Manage Operations, Store & Content in One Place | Asaas',
        ar: 'لمدراء المواقع — إدارة المتجر والمحتوى والحجوزات من لوحة واحدة | أساس',
      },
      metaDescription: {
        en: 'Take full control of pages, products, bookings, team permissions, and instant multi-channel notifications without writing a line of code.',
        ar: 'تحكم بالكامل في الصفحات والمنتجات والحجوزات وصلاحيات الفريق والإشعارات الفورية دون كتابة سطر كود واحد.',
      },
      layoutEn: [
        {
          blockType: 'heroSplit',
          alternateBgColor: false,
          badge: 'Full-Featured Admin Panel • No Extra Panel Needed',
          title: 'Complete Business Admin Built In —',
          titleHighlight: 'Never Build Another Admin Panel Again',
          subtitle:
            'Asaas transforms Payload into a full-featured Admin Panel containing everything you need out of the box: pages, eCommerce orders, bookings, Better Auth roles & account management, Payload-Realtime omnichannel tracking, and visual editing — customizable right inside Admin or in code.',
          mockupPosition: 'end',
          showTrustProof: true,
          mockupImage: { image: mediaIds.adminsHeroControl, fit: 'cover' },
          ratingScore: 'All-in-One',
          trustText:
            'Contains every admin view, setting & analytics tool you need without building another dashboard',
          floatingStatValue: '1 Admin',
          floatingStatLabel: 'Everything You Need Inside',
          primaryButton: {
            link: internalPageLink(pageIds, 'for-content-creators', 'Visual Content Studio'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'work-with-us', 'Book a Demo or Consultation'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'surface',
          mediaPosition: 'start',
          badge: 'Command Center',
          title: 'Clarity Over Orders,',
          titleHighlight: 'Schedules & Team Activity',
          description:
            'Every workflow inside the admin panel is organized into clean groups — from website themes and SEO settings to fulfillment tracking, specialist booking calendars, media folders, and instant unread notifications.',
          highlights: [
            {
              icon: 'layers',
              text: 'Categorized collections for Content, Shop, Reservations, Users & Alerts',
            },
            {
              icon: 'check',
              text: 'Visual media previews and organized assets before publishing anything',
            },
            {
              icon: 'shield',
              text: 'Role-based permissions for Managers, Editors, Staff & Customers',
            },
            { icon: 'zap', text: 'Hide unused sections cleanly so staff only see what they need' },
          ],
          media: { image: mediaIds.adminsDashboardOverview, fit: 'cover' },
          mediaCaption: 'Admin dashboard tabs for settings, store orders & calendars.',
          primaryButton: {
            link: externalDocLink(
              docUrl('2.2-admin-panel-and-components.md'),
              'Admin Workspace Docs',
            ),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'features', 'All Platform Features'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'Six Everyday Operations Simplified',
          subtitle: 'Designed so operations teams move swiftly and safely every single day.',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              badge: 'Store Fulfillment',
              title: 'Products, Variants & Orders',
              description:
                'Update pricing, manage stock and digital files, inspect shipment details, and keep buyers informed step by step.',
              link: internalPageLink(pageIds, 'features', 'Commerce Overview'),
            },
            {
              badge: 'Calendar Control',
              title: 'Service Bookings & Staff Hours',
              description:
                'Approve or reschedule client bookings, adjust holiday availability, and monitor deposits with clarity.',
              link: internalPageLink(pageIds, 'use-cases', 'Booking Use Cases'),
            },
            {
              badge: 'Brand Settings',
              title: 'Header, Footer & Theme Control',
              description:
                'Change navigation links, contact channels, brand colors, logos, and light/dark palettes from Settings.',
              link: externalDocLink(docUrl('2.4-theme-system.md'), 'Theme & Settings Docs'),
            },
            {
              badge: 'Multi-Channel Reach',
              title: 'Automated Customer Alerts',
              description:
                'Track sent Email, SMS, WhatsApp, Telegram, and live bell notifications across every key business event.',
              link: externalDocLink(docUrl('6.0-notifications-and-alerts.md'), 'Alerts Docs'),
            },
            {
              badge: 'Governance',
              title: 'Team Roles & Comment Moderation',
              description:
                'Control exactly who can publish, edit orders, approve registrations, or moderate blog comments.',
              link: externalDocLink(
                docUrl('3.0-authentication-and-rbac.md'),
                'Roles & Safety Docs',
              ),
            },
            {
              badge: 'Audience & Forms',
              title: 'Inquiries & Newsletter Lists',
              description:
                'Review incoming contact messages, attachment uploads, and newsletter subscribers in organized tables.',
              link: internalPageLink(pageIds, 'contact-us', 'See Live Form Demo'),
            },
          ],
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'contrast',
          mediaPosition: 'end',
          badge: 'Zero Bottleneck Editing',
          title: 'Spot a Typo on the Live Site?',
          titleHighlight: 'Fix It Right There in Seconds.',
          description:
            'Instead of hunting through deep admin menus for a single headline or banner photo, enable Frontend Visual Editing: click any highlighted element on the actual website, adjust it, and save immediately.',
          highlights: [
            {
              icon: 'sparkles',
              text: 'Inline click-to-edit text across headings, subtitles, and captions',
            },
            { icon: 'check', text: 'One-click image replacement directly over any visual block' },
            {
              icon: 'globe',
              text: 'Works identically across both English LTR and Arabic RTL views',
            },
            {
              icon: 'shield',
              text: 'Visible exclusively to signed-in administrators and approved editors',
            },
          ],
          media: { image: mediaIds.adminsFrontendEditor, fit: 'cover' },
          mediaCaption: 'Admin editing headlines and swapping photos directly on the site.',
          primaryButton: {
            link: internalPageLink(pageIds, 'for-content-creators', 'Explore Creator Studio'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(pluginReadmeUrl('frontend-editor'), 'Frontend Editor README'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'ctaBanner',
          title: 'Want to Inspect Every Admin Setting in Detail?',
          subtitle:
            'Explore our full breakdown of Admin Auth/SSO/2FA/Roles, Theme Palettes & Fonts, Unlimited LTR/RTL Languages, and Conditional Header Controls.',
          variant: 'simple',
          primaryButton: {
            link: internalPageLink(pageIds, 'admin-features', 'Detailed Admin Features'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'for-content-creators', 'For Content Creators'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
      layoutAr: [
        {
          blockType: 'heroSplit',
          alternateBgColor: false,
          badge: 'لوحة تحكم شاملة • تغنيك عن بناء أي لوحة أخرى',
          title: 'لوحة إدارة أعمال متكاملة جاهزة —',
          titleHighlight: 'لن تحتاج إلى بناء لوحة تحكم أخرى أبداً',
          subtitle:
            'تطوّر أساس تجربة Payload CMS إلى لوحة تحكم كاملة تضم كل ما تحتاجه لإدارة الصفحات والمتجر والحجوزات وأمان Better Auth والأدوار المرنة وتنبيهات Payload-Realtime الفورية، مع قابلية تخصيص كاملة من الإدارة وبالكود.',
          mockupPosition: 'end',
          showTrustProof: true,
          mockupImage: { image: mediaIds.adminsHeroControl, fit: 'cover' },
          ratingScore: 'شاملة 100%',
          trustText: 'تحتوي على جميع شاشات الإدارة وإدارة الحسابات والتقارير دون بناء لوحة إضافية',
          floatingStatValue: 'لوحة 1',
          floatingStatLabel: 'كل ما تحتاجه بالداخل',
          primaryButton: {
            link: internalPageLink(pageIds, 'for-content-creators', 'استوديو صنّاع المحتوى'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'work-with-us', 'احجز عرضاً أو استشارة'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'surface',
          mediaPosition: 'start',
          badge: 'مركز القيادة',
          title: 'رؤية واضحة للطلبات،',
          titleHighlight: 'الجداول الزمنية وحركة الفريق',
          description:
            'جميع العمليات مرتبة في أقسام واضحة داخل لوحة التحكم: من إعدادات الموقع والألوان والسيو إلى إدارة الشحن وجداول حجوزات المختصين وسجل الإشعارات.',
          highlights: [
            { icon: 'layers', text: 'تنظيم واضح للمحتوى والمتجر والحجوزات والمستخدمين والتنبيهات' },
            { icon: 'check', text: 'معاينة فورية للصور والملفات داخل مكتبة الوسائط قبل النشر' },
            { icon: 'shield', text: 'صلاحيات دقيقة للمدراء والمحررين والموظفين والعملاء' },
            { icon: 'zap', text: 'إمكانية إخفاء الأقسام غير المستخدمة لتبسيط الواجهة للفريق' },
          ],
          media: { image: mediaIds.adminsDashboardOverview, fit: 'cover' },
          mediaCaption: 'صورة تجريبية توضيحية: تبويبات لوحة الإدارة للطلبات والجداول والإعدادات.',
          primaryButton: {
            link: externalDocLink(
              docUrl('2.2-admin-panel-and-components.md'),
              'وثائق لوحة الإدارة',
            ),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'features', 'جميع مميزات المنصة'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'ست مهام يومية صارت أسهل بكثير',
          subtitle: 'صُممت ليعمل فريق العمليات بثقة وسرعة كل يوم.',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              badge: 'إدارة المبيعات',
              title: 'المنتجات والطلبات والشحن',
              description: 'عدّل الأسعار والمخزون والملفات الرقمية وتابع مراحل تسليم كل طلب بوضوح.',
              link: internalPageLink(pageIds, 'features', 'نظرة على التجارة'),
            },
            {
              badge: 'إدارة المواعيد',
              title: 'جداول الحجوزات والمختصين',
              description:
                'اعتمد الحجوزات أو أعد جدولتها، وحدّد أيام العطل والأوقات المتاحة بسهولة.',
              link: internalPageLink(pageIds, 'use-cases', 'تطبيقات الحجوزات'),
            },
            {
              badge: 'الهوية والإعدادات',
              title: 'القوائم والألوان والروابط',
              description:
                'غيّر روابط الهيدر والفوتر وبيانات التواصل والشعار والألوان من الإعدادات العامة.',
              link: externalDocLink(docUrl('2.4-theme-system.md'), 'وثائق الثيمات والإعدادات'),
            },
            {
              badge: 'الوصول للعملاء',
              title: 'سجل التنبيهات متعددة القنوات',
              description: 'تابع حالة رسائل البريد والـ SMS وواتساب وتيليجرام والإشعارات الحية.',
              link: externalDocLink(docUrl('6.0-notifications-and-alerts.md'), 'وثائق الإشعارات'),
            },
            {
              badge: 'الحوكمة والأمان',
              title: 'اعتماد الأعضاء والتعليقات',
              description:
                'تحكم بمن يحق له النشر أو تعديل الطلبات أو اعتماد الحسابات والتعليقات الجديدة.',
              link: externalDocLink(docUrl('3.0-authentication-and-rbac.md'), 'وثائق الصلاحيات'),
            },
            {
              badge: 'النماذج والنشرات',
              title: 'استقبال الاستفسارات والقوائم البريدية',
              description: 'استعرض رسائل العملاء ومرفقاتهم وقوائم المشتركين في جداول منظمة.',
              link: internalPageLink(pageIds, 'contact-us', 'جرّب نموذج التواصل الحي'),
            },
          ],
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'contrast',
          mediaPosition: 'end',
          badge: 'تعديل فوري دون انتظار',
          title: 'لاحظت تعديلاً على الصفحة الحية؟',
          titleHighlight: 'صحّحه في مكانه خلال ثوانٍ.',
          description:
            'بدلاً من البحث داخل قوائم طويلة لتغيير عنوان رئيسي أو صورة قسم، فعّل المحرر المرئي المباشر: انقر على العنصر المظلّل مباشرة في الموقع، عدّله، واحفظ التغيير فوراً.',
          highlights: [
            { icon: 'sparkles', text: 'تعديل مباشر للنصوص والعناوين والوصف داخل الواجهة الأمامية' },
            { icon: 'check', text: 'رفع واستبدال الصور بنقرة واحدة من مكان العرض الفعلي' },
            { icon: 'globe', text: 'يعمل بسلاسة في الواجهتين العربية RTL والإنجليزية LTR' },
            { icon: 'shield', text: 'يظهر للمدراء والمحررين المصرح لهم فقط وبأمان تام' },
          ],
          media: { image: mediaIds.adminsFrontendEditor, fit: 'cover' },
          mediaCaption: 'صورة تجريبية توضيحية: تعديل النصوص والصور مباشرة على الصفحة.',
          primaryButton: {
            link: internalPageLink(pageIds, 'for-content-creators', 'مسار صنّاع المحتوى'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(pluginReadmeUrl('frontend-editor'), 'README المحرر المرئي'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'ctaBanner',
          title: 'هل تريد استعراض كل إعدادات لوحة التحكم بالتفصيل؟',
          subtitle:
            'تعرّف على تفاصيل التحكم الكامل بالمصادقة و2FA والأدوار، نظام الثيمات والألوان والخطوط، تعدد اللغات LTR/RTL، وتخصيص الهيدر والشروط.',
          variant: 'simple',
          primaryButton: {
            link: internalPageLink(pageIds, 'admin-features', 'المميزات التفصيلية للوحة التحكم'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'for-content-creators', 'لصنّاع المحتوى'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
    },

    // ── 5. FOR CONTENT CREATORS ────────────────────────────────────────────────
    {
      slug: 'for-content-creators',
      title: { en: 'For Content Creators', ar: 'لصنّاع المحتوى' },
      metaTitle: {
        en: 'For Content Creators — Visual Editing & True Bilingual RTL Publishing | Asaas',
        ar: 'لصنّاع المحتوى — نشر إبداعي مباشر ودعم أصيل للعربية والإنجليزية | أساس',
      },
      metaDescription: {
        en: 'Compose rich interactive landing pages, blog stories, multilingual RTL articles, and curated media collections without waiting on developers.',
        ar: 'صمّم صفحات هبوط غنية، واكتب مقالات احترافية باللغتين العربية والإنجليزية مباشرة على الواجهة ودون انتظار الفرق التقنية.',
      },
      layoutEn: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'Home', url: '/' },
            { label: 'For Content Creators', url: '/for-content-creators' },
          ],
          badge: 'Bridging Developers & Content Creators',
          alignment: 'center',
          title: 'Where Payload Leans Toward Developers — Asaas Leans Toward Content Creators.',
          subtitle:
            'Create, translate, and publish visual pages, swap media inline on live views, and launch campaigns in minutes — giving editorial teams effortless control while preserving 100% developer code freedom.',
          primaryButton: {
            link: internalPageLink(pageIds, 'blog', 'Read Live Blog Journal'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'for-admins', 'Admin Controls Overview'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'surface',
          mediaPosition: 'end',
          badge: 'Multilingual & Native RTL',
          title: 'Built From Ground Up for',
          titleHighlight: 'English LTR & Arabic RTL Excellence',
          description:
            'Every headline, button, breadcrumb, blog card, checkout drawer, and calendar automatically mirrors alignment, icons, spacing, and typography when switching languages — delivering authentic native readability in both English and Arabic.',
          highlights: [
            { icon: 'globe', text: 'Per-field translation workflows with safe locale switching' },
            {
              icon: 'layers',
              text: 'Automatic RTL/LTR direction mirroring across all 50+ page blocks',
            },
            {
              icon: 'sparkles',
              text: 'Clean typographic hierarchy curated for Arabic and Latin scripts',
            },
            { icon: 'check', text: 'Localized SEO titles, descriptions, and social sharing cards' },
          ],
          media: { image: mediaIds.creatorsBilingualRtl, fit: 'cover' },
          mediaCaption: 'Side-by-side EN (LTR) and AR (RTL) publishing experience.',
          primaryButton: {
            link: externalDocLink(docUrl('2.5-locale-and-i18n-system.md'), 'i18n & RTL Docs'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(
              docUrl('5.0-categories-and-tags.md'),
              'Categories & Tagging Docs',
            ),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'contrast',
          mediaPosition: 'start',
          badge: 'Visual Inline Editing',
          title: 'Click Text. Swap Photos.',
          titleHighlight: 'Preview Exactly How Visitors See It.',
          description:
            'Turn on the Frontend Visual Editor while browsing your website. Refine copy directly in place, swap product or hero imagery cleanly, and ship campaign updates right on schedule.',
          highlights: [
            {
              icon: 'sparkles',
              text: 'Highlight editable headlines, subheadings, and call-to-action copy',
            },
            {
              icon: 'zap',
              text: 'Instant image replacement popover synced directly to Media collections',
            },
            {
              icon: 'shield',
              text: 'Powered by @bunyaan/payload-frontend-editor with permission safety',
            },
          ],
          media: { image: mediaIds.adminsFrontendEditor, fit: 'cover' },
          mediaCaption: 'Inline text & photo toolbar live on page.',
          primaryButton: {
            link: externalDocLink(pluginReadmeUrl('frontend-editor'), 'Frontend Editor README'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(docUrl('5.4-frontend-inline-editing.md'), 'Inline Editing Guide'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'Creative Tools Crafted for Speed and Craftsmanship',
          subtitle:
            'Publish deeper stories and convert more visitors from one editorial workspace.',
          columns: '3',
          variant: 'glass',
          items: [
            {
              badge: 'Modular Landing Pages',
              title: 'Drag-and-Reorder Section Blocks',
              description:
                'Build product launches using heroes, bento galleries, FAQs, stats, testimonials, and CTAs in minutes.',
              link: internalPageLink(pageIds, 'features', 'View Block Capabilities'),
            },
            {
              badge: 'Rich Article Studio',
              title: 'Interactive RichText Storytelling',
              description:
                'Embed banners, callout notes, tables, formatted sections, and media seamlessly inside blog posts.',
              link: internalPageLink(pageIds, 'blog', 'See Blog Layout Live'),
            },
            {
              badge: 'Media Hub',
              title: 'Visual Asset Previews & Alt Text',
              description:
                'Keep filenames crisp, see instant thumbnails, and manage accessible alt text and captions effortlessly.',
              link: externalDocLink(docUrl('2.6-media-storage.md'), 'Media Storage Docs'),
            },
            {
              badge: 'Discoverability',
              title: 'Built-In SEO & Auto Sitemaps',
              description:
                'Control meta previews per locale alongside clean canonical slugs and automatic search indexing.',
              link: externalDocLink(
                docUrl('7.2-search-and-related-items.md'),
                'Search & Discovery Docs',
              ),
            },
            {
              badge: 'Community Feedback',
              title: 'Likes, Comments & Gamification',
              description:
                'Grow loyal readership with moderated article comments, reactions, bookmarks, and achievement badges.',
              link: externalDocLink(pluginReadmeUrl('gamification'), 'Gamification README'),
            },
            {
              badge: 'Audience Capture',
              title: 'Newsletters & Custom Forms',
              description:
                'Turn readers into subscribers using native subscription blocks and dynamic lead-capture forms.',
              link: externalDocLink(pluginReadmeUrl('marketing'), 'Marketing Plugin README'),
            },
          ],
        },
        {
          blockType: 'imageText',
          alternateBgColor: true,
          imagePosition: 'left',
          title: 'Write With Confidence — Preview Every Media Asset Visually',
          description:
            'Whether organizing hero photography, editorial illustrations, or downloadable PDFs, Asaas keeps every asset searchable with crisp admin thumbnails, descriptive captions, and cloud delivery out of the box.',
          image: { image: mediaIds.creatorsMediaLexical, fit: 'cover' },
          primaryButton: {
            link: internalPageLink(pageIds, 'blog', 'Visit Asaas Journal'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(docUrl('2.6-media-storage.md'), 'Read Media Hub Docs'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'ctaBanner',
          title: 'Empower Your Marketing & Editorial Team Today',
          subtitle:
            'See live articles in action or talk with our team about your content workflow.',
          variant: 'gradient',
          primaryButton: {
            link: internalPageLink(pageIds, 'blog', 'Explore Blog Showcase'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'contact-us', 'Talk With Us'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
      layoutAr: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'الرئيسية', url: '/' },
            { label: 'لصنّاع المحتوى', url: '/for-content-creators' },
          ],
          badge: 'الجسر بين المطورين وصنّاع المحتوى',
          alignment: 'center',
          title: 'حيث يميل Payload نحو المطورين — تنحاز أساس لصنّاع المحتوى.',
          subtitle:
            'صمّم، ترجم، وانشر صفحات مرئية، وبدّل الصور والنصوص مباشرة على الواجهة الحية خلال دقائق — لتمنح فريق المحتوى استقلالية كاملة دون المساس بحرية المطور في الكود.',
          primaryButton: {
            link: internalPageLink(pageIds, 'blog', 'تصفح المدونة الحية'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'for-admins', 'نظرة على لوحة الإدارة'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'surface',
          mediaPosition: 'end',
          badge: 'دعم أصيل للتعدد اللغوي وRTL',
          title: 'بُنيت منذ اليوم الأول',
          titleHighlight: 'لإتقان العربية RTL والإنجليزية LTR معاً',
          description:
            'كل عنوان وزر ومكوّن وشريط تنقل وسلة تسوق ونظام مواعيد ينعكس تلقائياً بدقة بصرية عالية عند تبديل اللغة، لتقديم تجربة قراءة طبيعية وأنيقة للقارئ العربي والإنجليزي.',
          highlights: [
            { icon: 'globe', text: 'ترجمة مرنة لكل حقل نصي مع الحفاظ الكامل على التنسيق' },
            { icon: 'layers', text: 'انعكاس تلقائي للاتجاه والتباعد عبر أكثر من 50 مكوّن صفحة' },
            { icon: 'sparkles', text: 'تناسق خطي مخصص للغة العربية والنصوص الإنجليزية' },
            { icon: 'check', text: 'تهيئة سيو مستقلة لكل لغة في العناوين والوصف والمشاركة' },
          ],
          media: { image: mediaIds.creatorsBilingualRtl, fit: 'cover' },
          mediaCaption: 'صورة تجريبية توضيحية: مقارنة النشر المتوازي بالإنجليزية LTR والعربية RTL.',
          primaryButton: {
            link: externalDocLink(docUrl('2.5-locale-and-i18n-system.md'), 'وثائق اللغات والـ RTL'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(docUrl('5.0-categories-and-tags.md'), 'وثائق التصنيفات والوسوم'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'contrast',
          mediaPosition: 'start',
          badge: 'المحرر المرئي المباشر',
          title: 'انقر على النص. بدّل الصورة.',
          titleHighlight: 'شاهد النتيجة تماماً كما يراها الزائر.',
          description:
            'فعّل شريط التحرير المباشر أثناء تصفح الموقع. حسّن صياغة العناوين، استبدل الصور الرئيسية، واعتمد تحديثات الحملة بنفسك وفي وقتها المحدد.',
          highlights: [
            { icon: 'sparkles', text: 'تحديد بصري واضح للعناوين والفقرات القابلة للتعديل المباشر' },
            { icon: 'zap', text: 'نافذة رفع واستبدال فورية مرتبطة بمكتبة الوسائط' },
            { icon: 'shield', text: 'تعمل بأمان عبر حزمة @bunyaan/payload-frontend-editor' },
          ],
          media: { image: mediaIds.adminsFrontendEditor, fit: 'cover' },
          mediaCaption: 'صورة تجريبية توضيحية: شريط التحرير المباشر فوق الصفحة الحية.',
          primaryButton: {
            link: externalDocLink(pluginReadmeUrl('frontend-editor'), 'README المحرر المرئي'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(docUrl('5.4-frontend-inline-editing.md'), 'دليل التحرير المباشر'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'أدوات تحرير تجمع بين السرعة وجودة الإخراج',
          subtitle: 'انشر محتوى متجدداً واجذب المزيد من القراء من مساحة عمل متكاملة.',
          columns: '3',
          variant: 'glass',
          items: [
            {
              badge: 'صفحات مرنة',
              title: 'ترتيب مكونات الهبوط بالسحب',
              description:
                'أنشئ صفحات الحملات باستخدام العروض والأسئلة الشائعة والإحصائيات والمقارنات سريعاً.',
              link: internalPageLink(pageIds, 'features', 'استكشف قدرات المكونات'),
            },
            {
              badge: 'محرر المقالات الغني',
              title: 'تأليف مقالات تفاعلية متكاملة',
              description:
                'أضف الجداول والملاحظات والتنسيقات والروابط المرجعية بسلاسة داخل المقال.',
              link: internalPageLink(pageIds, 'blog', 'تصفح عرض المدونة'),
            },
            {
              badge: 'مكتبة الوسائط',
              title: 'معاينة سريعة ووصف بديل للصور',
              description: 'أدر الصور بوضوح عبر مصغّرات فورية ووصف Alt احترافي لتحسين الوصول.',
              link: externalDocLink(docUrl('2.6-media-storage.md'), 'وثائق تخزين الوسائط'),
            },
            {
              badge: 'الظهور في البحث',
              title: 'سيو مدمج وخريطة موقع تلقائية',
              description: 'تحكم بظهور كل صفحة في محركات البحث مع روابط نظيفة وبحث داخلي سريع.',
              link: externalDocLink(
                docUrl('7.2-search-and-related-items.md'),
                'وثائق البحث والمحتوى المرتبط',
              ),
            },
            {
              badge: 'تفاعل القراء',
              title: 'الإعجابات والتعليقات والشارات',
              description: 'نمِّ ولاء قرائك بتعليقات خاضعة للإشراف وتفاعلات وشارات تحفيزية.',
              link: externalDocLink(pluginReadmeUrl('gamification'), 'README نظام الشارات'),
            },
            {
              badge: 'بناء القائمة البريدية',
              title: 'النشرات والنماذج التسويقية',
              description:
                'حوّل الزوار إلى مشتركين عبر مكونات الاشتراك والنماذج التفاعلية المدمجة.',
              link: externalDocLink(pluginReadmeUrl('marketing'), 'README إضافة التسويق'),
            },
          ],
        },
        {
          blockType: 'imageText',
          alternateBgColor: true,
          imagePosition: 'left',
          title: 'اكتب بثقة — واستعرض جميع الأصول البصرية بسهولة',
          description:
            'سواء كنت تنظّم صور الواجهات الرئيسية أو أغلفة المقالات أو الملفات، تحفظ لك منصة أساس كل أصل بمصغّر واضح ووصف وتوصيل سحابي سريع.',
          image: { image: mediaIds.creatorsMediaLexical, fit: 'cover' },
          primaryButton: {
            link: internalPageLink(pageIds, 'blog', 'زيارة مدونة أساس'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(docUrl('2.6-media-storage.md'), 'وثائق مكتبة الوسائط'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'ctaBanner',
          title: 'مكّن فريق المحتوى والتسويق لديك اليوم',
          subtitle: 'استعرض المقالات المنشورة أو تواصل معنا لتجربة سير العمل التحريري.',
          variant: 'gradient',
          primaryButton: {
            link: internalPageLink(pageIds, 'blog', 'تصفح المدونة'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'contact-us', 'تواصل معنا'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
    },

    // ── 6. USE CASES ───────────────────────────────────────────────────────────
    {
      slug: 'use-cases',
      title: { en: 'Use Cases', ar: 'حالات الاستخدام' },
      metaTitle: {
        en: 'Use Cases — Stores, Clinics, Portals & Agencies Powered by Asaas',
        ar: 'حالات الاستخدام — المتاجر، العيادات، البوابات الرقمية والوكالات | أساس',
      },
      metaDescription: {
        en: 'Explore how organizations launch bilingual corporate websites, multi-currency retail stores, appointment clinics, publications, and WordPress migrations on Asaas.',
        ar: 'اكتشف كيف تطلق الشركات المتاجر متعددة العملات والعيادات والمواقع التعريفية والمنصات المجتمعية أو تنتقل من ووردبريس على أساس.',
      },
      layoutEn: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'Home', url: '/' },
            { label: 'Use Cases', url: '/use-cases' },
          ],
          badge: 'Real-World Solutions',
          alignment: 'center',
          title: 'From Digital Stores to Appointment Clinics & Agencies',
          subtitle:
            'Because every core pillar sits inside one cohesive foundation, Asaas adapts smoothly across industries without stitching disconnected plugins.',
          primaryButton: {
            link: internalPageLink(pageIds, 'features', 'Compare All Features'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'contact-us', 'Discuss Your Project'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'showcaseBento',
          surfaceVariant: 'surface',
          layoutMode: 'bento',
          badge: 'Visual Blueprints',
          title: 'Six Ready-Made Archetypes Out of the Box',
          subtitle: 'Combine modules to launch the exact digital experience your customers expect.',
          items: showcaseItemsEn,
          primaryButton: {
            link: internalPageLink(pageIds, 'ecosystem', 'Explore Plugins'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(
              docUrl('1.2-plugin-ecosystem-controls.md'),
              'Module Configuration Guide',
            ),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'Built Around Practical Industry Needs',
          subtitle:
            'Choose what to launch first — then turn on new capabilities cleanly as you grow.',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              badge: 'E-Commerce Retail',
              title: 'Multi-Currency Brands & Catalogs',
              description:
                'Showcase product variants, digital products, regional shipping zones, discount compare pricing, and smooth checkout.',
              link: externalDocLink(docUrl('4.2-ecommerce-system.md'), 'eCommerce Reference'),
            },
            {
              badge: 'Clinics & Coaching',
              title: 'Health, Consulting & Studio Bookings',
              description:
                'Pair public service directories with specialist schedules, time-slot conflict guards, and WhatsApp/SMS reminders.',
              link: externalDocLink(
                docUrl('4.6-reservations-and-bookings.md'),
                'Booking Engine Docs',
              ),
            },
            {
              badge: 'Corporate & MENA Teams',
              title: 'Bilingual Company Websites',
              description:
                'Deliver crisp corporate messaging with built-in English LTR & Arabic RTL switching, SEO, and visual page editing.',
              link: internalPageLink(pageIds, 'for-content-creators', 'See Bilingual Workflow'),
            },
            {
              badge: 'Publications & Clubs',
              title: 'Journals, Blogs & Communities',
              description:
                'Launch category-organized articles, reader engagement, achievement badges, and native email newsletters.',
              link: internalPageLink(pageIds, 'blog', 'Explore Blog Journal'),
            },
            {
              badge: 'Digital Agencies',
              title: 'Repeatable Client Delivery Engine',
              description:
                'Standardize deployments across clients with one flexible starter, theme palettes, and customizable block overrides.',
              link: internalPageLink(pageIds, 'for-developers', 'For Agencies & Developers'),
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'Building One of These — or Want Bunyaan Ltd to Build It With You?',
          subtitle:
            'Book a pre/post-development consultation or hire Bunyaan Ltd (bunyaan.io) for a high-quality proven build — not AI vibe coding.',
          variant: 'gradient',
          primaryButton: {
            link: internalPageLink(pageIds, 'work-with-us', 'Work With Us'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'How to Build Yourself'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
      layoutAr: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'الرئيسية', url: '/' },
            { label: 'حالات الاستخدام', url: '/use-cases' },
          ],
          badge: 'حلول عملية لمختلف القطاعات',
          alignment: 'center',
          title: 'من المتاجر الإلكترونية إلى العيادات والوكالات الرقمية',
          subtitle:
            'لأن جميع الركائز الأساسية تعيش في نواة واحدة مترابطة، تتكيّف منصة أساس بمرونة مع مختلف الأعمال دون ترقيع برمجي.',
          primaryButton: {
            link: internalPageLink(pageIds, 'features', 'قارن جميع المميزات'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'contact-us', 'ناقش مشروعك معنا'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'showcaseBento',
          surfaceVariant: 'surface',
          layoutMode: 'bento',
          badge: 'نماذج بصرية جاهزة',
          title: 'ست تجارب رقمية جاهزة للانطلاق',
          subtitle: 'اجمع الوحدات التي تناسب نموذج عملك وخصّص الواجهة كما تريد.',
          items: showcaseItemsAr,
          primaryButton: {
            link: internalPageLink(pageIds, 'ecosystem', 'استكشف منظومة الإضافات'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(
              docUrl('1.2-plugin-ecosystem-controls.md'),
              'دليل التحكم بالوحدات',
            ),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'مصممة لاحتياجات القطاعات الفعلية',
          subtitle: 'ابدأ بما تحتاجه اليوم، وأضف المزيد من القدرات كلما توسّع نشاطك.',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              badge: 'التجارة الإلكترونية',
              title: 'العلامات التجارية والمتاجر متعددة العملات',
              description: 'عرض المنتجات ومتغيراتها والملفات الرقمية، ومناطق الشحن، والدفع السلس.',
              link: externalDocLink(docUrl('4.2-ecommerce-system.md'), 'وثائق المتاجر'),
            },
            {
              badge: 'العيادات والاستشارات',
              title: 'العيادات والمراكز التدريبية والاستشاريون',
              description:
                'تقديم خدمات قابلة للحجز مرتبطة بجداول الأطباء أو الخبراء وتنبيهات المواعيد.',
              link: externalDocLink(docUrl('4.6-reservations-and-bookings.md'), 'وثائق الحجوزات'),
            },
            {
              badge: 'المؤسسات والشركات',
              title: 'مواقع الشركات ثنائية اللغة',
              description:
                'واجهات احترافية بالإنجليزية LTR والعربية RTL مع محرر مرئي وتهيئة سيو متكاملة.',
              link: internalPageLink(pageIds, 'for-content-creators', 'تجربة النشر ثنائي اللغة'),
            },
            {
              badge: 'الإعلام والمجتمعات',
              title: 'المجلات الرقمية ومنصات المعرفة',
              description: 'مقالات مصنفة وبحث سريع وتعليقات وشارات تفاعلية ونشرات بريدية مدمجة.',
              link: internalPageLink(pageIds, 'blog', 'استكشف المدونة'),
            },
            {
              badge: 'الوكالات الرقمية',
              title: 'منصة تسليم متكررة لمشاريع العملاء',
              description: 'وحّد معمارية مشاريع عملائك مع مرونة تخصيص الهوية والأقسام لكل عميل.',
              link: internalPageLink(pageIds, 'for-developers', 'للمطورين والوكالات'),
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'هل تبني أحد هذه المشاريع — أو تريد تطويره مع شركة Bunyaan Ltd؟',
          subtitle:
            'احجز استشارة قبل أو بعد التطوير أو وظّف Bunyaan Ltd (bunyaan.io) لتنفيذ هندسي متين ومختبر — وليس مجرد AI vibe coding.',
          variant: 'gradient',
          primaryButton: {
            link: internalPageLink(pageIds, 'work-with-us', 'اعمل معنا'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'كيف تبني مشروعك بنفسك'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
    },

    // ── 7. ECOSYSTEM ───────────────────────────────────────────────────────────
    {
      slug: 'ecosystem',
      title: { en: 'Plugin Ecosystem', ar: 'منظومة الإضافات' },
      metaTitle: {
        en: 'Standalone Payload CMS Plugins & Payload-Realtime | Asaas by Bunyaan Ltd',
        ar: 'إضافات Payload CMS المستقلة وإضافة Payload-Realtime | أساس من شركة Bunyaan Ltd',
      },
      metaDescription: {
        en: 'Every supported plugin inside Asaas works independently in any Payload CMS project — no Asaas installation required. Plus activate Payload-Realtime across 7 channels from one affordable place.',
        ar: 'جميع الإضافات المدعومة مع أساس تعمل بشكل مستقل تماماً في أي مشروع Payload CMS دون اشتراط تثبيت أساس، إلى جانب إضافة Payload-Realtime للتواصل الفوري والإشعارات عبر 7 قنوات.',
      },
      layoutEn: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'Home', url: '/' },
            { label: 'Ecosystem', url: '/ecosystem' },
          ],
          badge: 'Standalone Payload CMS Plugins • Free & Open Source Core',
          alignment: 'start',
          title: 'Use Any Supported Plugin Independently — Even Without Asaas Installed',
          subtitle:
            'Asaas includes a rich set of supported companion plugins that work seamlessly together inside Asaas OR completely independently in any standard Payload CMS project — no Asaas required. Maintained by Bunyaan Ltd (bunyaan.io), UK.',
          primaryButton: {
            link: externalDocLink(REPO_BASE_URL, 'Browse Monorepo on GitHub'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'support-us', 'Support the Asaas Project'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'contrast',
          mediaPosition: 'end',
          badge: 'Payload-Realtime • Omnichannel Infrastructure',
          title: 'Sockets, Push, Telegram, WhatsApp, SMS & Email',
          titleHighlight: 'Managed From One Place at Affordable Prices',
          description:
            'Asaas supports our Payload-Realtime plugin — equipping developers and site owners with ready cloud infrastructure to activate real-time communication and notifications via WebSockets, In-App Alerts, Web Push Notifications, Telegram, WhatsApp, SMS, and Email. Manage your entire subscription and channel usage analytics from one dashboard at affordable prices — directly supporting the free open-source Asaas project.',
          highlights: [
            {
              icon: 'zap',
              text: 'Real-time WebSockets & In-App bell/toast alerts in any Payload CMS project',
            },
            {
              icon: 'globe',
              text: 'Web Push, Telegram, WhatsApp, SMS & Email unified in one place',
            },
            {
              icon: 'layers',
              text: 'Manage plans, quotas & live Usage Analytics from one single dashboard',
            },
            {
              icon: 'check',
              text: 'Subscribing to Payload-Realtime managed plans directly supports open-source Asaas',
            },
          ],
          media: { image: mediaIds.payloadRealtimeSpotlight, fit: 'cover' },
          mediaCaption:
            'Payload-Realtime live channels & unified subscription analytics dashboard.',
          primaryButton: {
            link: externalDocLink(
              pluginReadmeUrl('realtime-notifications'),
              'Payload-Realtime README',
            ),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'support-us', 'How Using It Supports Asaas'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: true,
          title: 'Supported Plugins — Every Package Runs Standalone in Any Payload Project',
          subtitle:
            'Install one plugin or all of them into any standard Payload CMS 3 project without requiring Asaas installed.',
          columns: '3',
          variant: 'bordered',
          items: [
            {
              badge: 'Free & Open Source · Core',
              title: 'Core Platform — @bunyaan/asaas',
              description:
                'Free open-source Payload CMS plugin uniting CMS blocks, eCommerce, bookings, Better Auth, complete Admin Panel & RTL.',
              link: externalDocLink(pluginReadmeUrl('asaas'), 'Read @bunyaan/asaas README'),
            },
            {
              badge: 'Works Without Asaas',
              title: 'Frontend Editor',
              description:
                'Add click-to-edit inline copy and one-click photo swaps onto live website blocks in any Payload CMS project.',
              link: externalDocLink(
                pluginReadmeUrl('frontend-editor'),
                'Read Frontend Editor README',
              ),
            },
            {
              badge: 'Works Without Asaas',
              title: 'Social Engagement (v1.0.0)',
              description:
                'Drop moderated comments, reactions, bookmarks, shares, and ratings into any Payload CMS blog or catalog.',
              link: externalDocLink(pluginReadmeUrl('social'), 'Read Social Plugin README'),
            },
            {
              badge: 'Works Without Asaas · Supports Asaas',
              title: 'Payload-Realtime (Sockets & Notifications)',
              description:
                'WebSockets, In-App, Web Push, Telegram, WhatsApp, SMS & Email managed in one affordable hub that funds Asaas.',
              link: externalDocLink(
                pluginReadmeUrl('realtime-notifications'),
                'Read Payload-Realtime README',
              ),
            },
            {
              badge: 'Works Without Asaas',
              title: 'Marketing & Newsletters',
              description:
                'Opt-in subscription blocks, audience lists, and campaign automation inside any Payload CMS Admin.',
              link: externalDocLink(pluginReadmeUrl('marketing'), 'Read Marketing Plugin README'),
            },
            {
              badge: 'Works Without Asaas',
              title: 'Gamification System',
              description:
                'Points, streaks, member milestones, and achievement badges usable independently in any Payload app.',
              link: externalDocLink(pluginReadmeUrl('gamification'), 'Read Gamification README'),
            },
            {
              badge: 'Works Without Asaas',
              title: 'Categorization Engine',
              description:
                'Multi-level category trees, root taxonomies, colors, and filters for any Payload collection.',
              link: externalDocLink(
                pluginReadmeUrl('categorization'),
                'Read Categorization README',
              ),
            },
            {
              badge: 'Experimental · Works Without Asaas',
              title: 'AI Copilot — @bunyaan/payload-ai',
              description:
                'Role-guarded AI content & admin assistance with RAG knowledge base and human review before apply.',
              link: externalDocLink(pluginReadmeUrl('ai'), 'Read AI Plugin README'),
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'Ready to Start Building or Support Open-Source Development?',
          subtitle:
            'Scaffold with create-asaas-app or support us on GitHub (github.com/bunyaan-tech/Asaas) — created by Bunyaan Ltd (bunyaan.io).',
          variant: 'gradient',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'How to Build Your Project'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: externalDocLink(GITHUB_SUPPORT_URL, 'Support on GitHub'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
      layoutAr: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'الرئيسية', url: '/' },
            { label: 'منظومة الإضافات', url: '/ecosystem' },
          ],
          badge: 'إضافات Payload CMS مستقلة • نواة مجانية ومفتوحة المصدر',
          alignment: 'start',
          title: 'استخدم أي إضافة مدعومة بشكل مستقل — حتى بدون تثبيت أساس',
          subtitle:
            'تضم أساس مجموعة من الإضافات المدعومة التي تعمل معاً بتناغم داخل أساس أو بشكل مستقل تماماً في أي مشروع Payload CMS عادي دون الحاجة لتثبيت أساس. من تطوير وصيانة شركة Bunyaan Ltd البريطانية.',
          primaryButton: {
            link: externalDocLink(REPO_BASE_URL, 'تصفح المستودع على GitHub'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'support-us', 'ادعم مشروع أساس'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'contrast',
          mediaPosition: 'end',
          badge: 'Payload-Realtime • بنية التواصل الفوري الشاملة',
          title: 'المقابس الفورية، Web Push، تيليجرام، واتساب، SMS والبريد',
          titleHighlight: 'من مكان واحد وبأسعار مناسبة تدعم مشروع أساس',
          description:
            'تدعم أساس إضافة Payload-Realtime الخاصة بنا، والتي تزود المطورين وأصحاب المواقع بالبنية التحتية الجاهزة لتفعيل الإشعارات والتواصل الفوري عبر WebSockets وإشعارات التطبيق والمتصفح Web Push وتيليجرام وواتساب والرسائل النصية SMS والبريد الإلكتروني وإدارة اشتراكك من مكان واحد وبأسعار مناسبة — واستخدامها يدعم مشروع أساس المجاني مباشرة.',
          highlights: [
            { icon: 'zap', text: 'WebSockets وتنبيهات حية داخل التطبيق في أي مشروع Payload CMS' },
            {
              icon: 'globe',
              text: 'Web Push، تيليجرام، واتساب، SMS والبريد الإلكتروني في لوحة موحدة',
            },
            {
              icon: 'layers',
              text: 'إدارة الباقات والاستهلاك وتحليلات القنوات من لوحة تحكم واحدة',
            },
            {
              icon: 'check',
              text: 'استخدام الباقة المُدارة لـ Payload-Realtime يدعم استمرار أساس المجاني',
            },
          ],
          media: { image: mediaIds.payloadRealtimeSpotlight, fit: 'cover' },
          mediaCaption: 'لوحة Payload-Realtime وإحصائيات القنوات وإدارة الاشتراك.',
          primaryButton: {
            link: externalDocLink(
              pluginReadmeUrl('realtime-notifications'),
              'README إضافة Payload-Realtime',
            ),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'support-us', 'كيف يدعم استخدامها مشروع أساس'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: true,
          title: 'الإضافات المدعومة — تعمل باستقلالية في أي مشروع Payload CMS',
          subtitle:
            'يمكنك تثبيت إضافة واحدة أو أكثر في أي مشروع Payload CMS دون الحاجة لتثبيت أساس.',
          columns: '3',
          variant: 'bordered',
          items: [
            {
              badge: 'مجانية ومفتوحة المصدر · النواة',
              title: 'النواة الأساسية — @bunyaan/asaas',
              description:
                'إضافة Payload CMS مجانية مفتوحة المصدر للمكونات والمتجر والحجوزات وBetter Auth ولوحة الإدارة الكاملة.',
              link: externalDocLink(pluginReadmeUrl('asaas'), 'README الحزمة الأساسية'),
            },
            {
              badge: 'تعمل بدون أساس',
              title: 'المحرر المرئي — Frontend Editor',
              description:
                'تحرير النصوص واستبدال الصور مباشرة فوق واجهة الموقع في أي مشروع Payload CMS مستقل.',
              link: externalDocLink(pluginReadmeUrl('frontend-editor'), 'README المحرر المرئي'),
            },
            {
              badge: 'تعمل بدون أساس',
              title: 'الإضافة الاجتماعية — Social (v1.0.0)',
              description:
                'إضافة التعليقات والتفاعلات والمفضلة والتقييمات في أي مدونة أو متجر مبني على Payload.',
              link: externalDocLink(pluginReadmeUrl('social'), 'README الإضافة الاجتماعية'),
            },
            {
              badge: 'مستقلة + تدعم مشروع أساس',
              title: 'Payload-Realtime (المقابس والإشعارات)',
              description:
                'WebSockets، تنبيهات حية، Web Push، تيليجرام، واتساب، SMS وبريد من مكان واحد وبسعر مناسب.',
              link: externalDocLink(
                pluginReadmeUrl('realtime-notifications'),
                'README Payload-Realtime',
              ),
            },
            {
              badge: 'تعمل بدون أساس',
              title: 'التسويق والنشرات — Marketing',
              description:
                'نماذج الاشتراك والقوائم البريدية وإدارة الحملات داخل أي لوحة Payload CMS.',
              link: externalDocLink(pluginReadmeUrl('marketing'), 'README التسويق'),
            },
            {
              badge: 'تعمل بدون أساس',
              title: 'نظام الشارات — Gamification',
              description:
                'أوسمة التميز والنقاط وسلاسل النشاط قابلة للاستخدام المستقل في أي تطبيق Payload.',
              link: externalDocLink(pluginReadmeUrl('gamification'), 'README نظام الشارات'),
            },
            {
              badge: 'تعمل بدون أساس',
              title: 'محرك التصنيفات — Categorization',
              description:
                'شجرات تصنيف هرمية بألوان مخصصة وفلاتر جاهزة لأي مجموعة بيانات في Payload.',
              link: externalDocLink(pluginReadmeUrl('categorization'), 'README التصنيفات'),
            },
            {
              badge: 'تجريبي · يعمل بدون أساس',
              title: 'مساعد الذكاء الاصطناعي — payload-ai',
              description:
                'صياغة مساعدة وقاعدة معرفية ومقترحات إدارية محكومة بالصلاحيات ومراجعة قبل الحفظ.',
              link: externalDocLink(pluginReadmeUrl('ai'), 'README الذكاء الاصطناعي'),
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'جاهز للبدء أو لدعم التطوير مفتوح المصدر؟',
          subtitle:
            'أنشئ مشروعك عبر create-asaas-app أو ادعمنا على GitHub (github.com/bunyaan-tech/Asaas) — من تطوير Bunyaan Ltd.',
          variant: 'gradient',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'كيف تبني مشروعك'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: externalDocLink(GITHUB_SUPPORT_URL, 'ادعمنا على GitHub'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
    },

    // ── 8 & 9. BLOG + POSTS ────────────────────────────────────────────────────
    {
      slug: 'blog',
      title: { en: 'Blog', ar: 'المدونة' },
      metaTitle: {
        en: 'Asaas Journal — Insights, Release Highlights & Guides',
        ar: 'مدونة أساس — رؤى تطبيقية، تحديثات المنصة وأدلة عملية',
      },
      metaDescription: {
        en: 'Explore articles covering modern web architecture, multi-currency eCommerce, appointment scheduling, visual editing, and bilingual RTL publishing.',
        ar: 'تصفح مقالاتنا حول بناء المنصات الحديثة، التجارة الإلكترونية متعددة العملات، الحجوزات، التحرير المرئي، والنشر بالعربية RTL.',
      },
      layoutEn: buildBlogLayout(false),
      layoutAr: buildBlogLayout(true),
    },
    {
      slug: 'posts',
      title: { en: 'Articles', ar: 'المقالات' },
      metaTitle: {
        en: 'Articles & Insights | Asaas Foundation',
        ar: 'المقالات والأخبار | منصة أساس',
      },
      metaDescription: {
        en: 'Read the latest insights, practical workflows, and product updates from the Asaas team.',
        ar: 'اقرأ أحدث الأدلة والمقالات وتحديثات منصة أساس.',
      },
      layoutEn: buildBlogLayout(false),
      layoutAr: buildBlogLayout(true),
    },

    // ── 10 & 11. CONTACT-US + CONTACT ──────────────────────────────────────────
    {
      slug: 'contact-us',
      title: { en: 'Contact Us', ar: 'تواصل معنا' },
      metaTitle: {
        en: 'Contact Us — Request a Walkthrough or Ask Questions | Asaas',
        ar: 'تواصل معنا — اطلب جولة تعريفية أو أرسل استفسارك | أساس',
      },
      metaDescription: {
        en: 'Have questions about launching with Asaas or migrating from an existing stack? Reach our team directly or explore our FAQs.',
        ar: 'هل لديك أسئلة حول إطلاق مشروعك على أساس أو الترحيل من منصة أخرى؟ تواصل مع فريقنا مباشرة أو استعرض الأسئلة الشائعة.',
      },
      layoutEn: buildContactLayout(false),
      layoutAr: buildContactLayout(true),
    },
    {
      slug: 'contact',
      title: { en: 'Contact', ar: 'التواصل' },
      metaTitle: {
        en: 'Contact | Asaas Foundation',
        ar: 'التواصل | منصة أساس',
      },
      metaDescription: {
        en: 'Get in touch with Asaas Foundation for product demos, partnerships, and support.',
        ar: 'تواصل مع منصة أساس للاستفسارات والشراكات وتنسيق العروض التجريبية.',
      },
      layoutEn: buildContactLayout(false),
      layoutAr: buildContactLayout(true),
    },

    // ── 12. ABOUT ──────────────────────────────────────────────────────────────
    {
      slug: 'about',
      title: { en: 'About', ar: 'عن منصة أساس' },
      metaTitle: {
        en: 'About Asaas — Free Open-Source Payload CMS Plugin by Bunyaan Ltd (UK)',
        ar: 'عن أساس — إضافة مجانية مفتوحة المصدر لـ Payload CMS من شركة Bunyaan Ltd البريطانية',
      },
      metaDescription: {
        en: 'Asaas is a free, open-source plugin for Payload CMS created and maintained by Bunyaan Ltd (bunyaan.io), a registered UK company. All rights reserved for Bunyaan Ltd.',
        ar: 'أساس إضافة مجانية ومفتوحة المصدر لـ Payload CMS من إنشاء وصيانة شركة Bunyaan Ltd المسجلة في المملكة المتحدة (bunyaan.io). جميع الحقوق محفوظة لشركة Bunyaan Ltd.',
      },
      layoutEn: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'Home', url: '/' },
            { label: 'About', url: '/about' },
          ],
          badge: 'Created & Maintained by Bunyaan Ltd (UK) • All Rights Reserved for Bunyaan Ltd',
          alignment: 'center',
          title: 'Free Open-Source Payload CMS Plugin — Built by Bunyaan Ltd',
          subtitle:
            'Asaas ("Foundation" in Arabic) is a free, open-source plugin for Payload CMS (github.com/bunyaan-tech/Asaas) created and maintained by Bunyaan Ltd, a registered UK company (https://bunyaan.io). All rights reserved for Bunyaan Ltd.',
          primaryButton: {
            link: externalDocLink(BUNYAAN_URL, 'Visit Bunyaan Ltd (bunyaan.io)'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: externalDocLink(REPO_BASE_URL, 'GitHub Monorepo'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'imageText',
          alternateBgColor: true,
          imagePosition: 'right',
          title: 'Bridging Developers & Content Creators With 100% Ownership',
          description:
            'While Payload CMS leans toward developers, Asaas leans toward content creators — pairing an upgraded, full-featured Admin Panel (so you never need to build another admin panel) and clean boilerplate with Better Auth security, standalone companion plugins, and total ownership of code, infrastructure, and data.',
          image: { image: mediaIds.aboutFoundationVisual, fit: 'cover' },
          primaryButton: {
            link: internalPageLink(pageIds, 'support-us', 'Support Open-Source Asaas'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'work-with-us', 'Work With Bunyaan Ltd'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'statsBlock',
          alternateBgColor: false,
          badge: 'Core Principles',
          title: 'Three Commitments Maintained by Bunyaan Ltd (UK)',
          columns: '3',
          variant: 'cards',
          items: [
            {
              value: '100% Free',
              label: 'Open-Source Ownership',
              description:
                'You own the code, you own the infrastructure, and you own the data — customizable in Admin & code.',
              trend: 'github.com/bunyaan-tech/Asaas',
              trendType: 'positive',
              icon: 'ShieldCheck',
            },
            {
              value: 'Bunyaan Ltd',
              label: 'Registered UK Company (bunyaan.io)',
              description:
                'Created, actively maintained, and commercially backed by Bunyaan Ltd. All rights reserved for Bunyaan Ltd.',
              trend: 'United Kingdom',
              trendType: 'positive',
              icon: 'Globe',
            },
            {
              value: 'WordPress Alt',
              label: 'Best Modern Replacement',
              description:
                'Modern Next.js 16 + Payload v3 technology with out-of-the-box features & standalone plugins.',
              trend: 'Zero Plugin Bloat',
              trendType: 'positive',
              icon: 'TrendingUp',
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'Get Started, Support Us, or Work With Bunyaan Ltd',
          subtitle:
            'Launch with create-asaas-app, contribute or sponsor on GitHub, or book our engineering team via work-with-us.',
          variant: 'gradient',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'How to Build Your Project'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'support-us', 'Support Us'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
      layoutAr: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'الرئيسية', url: '/' },
            { label: 'عن منصة أساس', url: '/about' },
          ],
          badge:
            'من إنشاء وصيانة شركة Bunyaan Ltd (المملكة المتحدة) • جميع الحقوق محفوظة لشركة Bunyaan Ltd',
          alignment: 'center',
          title: 'إضافة مجانية ومفتوحة المصدر لـ Payload CMS — من شركة Bunyaan Ltd',
          subtitle:
            'إضافة «أساس» هي إضافة مجانية ومفتوحة المصدر لـ Payload CMS على GitHub (github.com/bunyaan-tech/Asaas)، من إنشاء وصيانة شركة بنيان المحدودة (Bunyaan Ltd)، وهي شركة مسجلة في المملكة المتحدة (https://bunyaan.io). جميع الحقوق محفوظة لشركة Bunyaan Ltd.',
          primaryButton: {
            link: externalDocLink(BUNYAAN_URL, 'زيارة Bunyaan Ltd (bunyaan.io)'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: externalDocLink(REPO_BASE_URL, 'مستودع GitHub'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'imageText',
          alternateBgColor: true,
          imagePosition: 'right',
          title: 'سد الفجوة بين المطورين وصنّاع المحتوى مع ملكية 100%',
          description:
            'بينما يميل Payload CMS نحو المطورين، تنحاز أساس لصنّاع المحتوى — مقدمةً لوحة تحكم شاملة تضم كل ما تحتاجه (دون بناء لوحة أخرى) وكوداً تأسيسياً نظيفاً مع أمان Better Auth وإضافات مستقلة وملكية كاملة للكود والبنية التحتية والبيانات.',
          image: { image: mediaIds.aboutFoundationVisual, fit: 'cover' },
          primaryButton: {
            link: internalPageLink(pageIds, 'support-us', 'ادعم مشروع أساس'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'work-with-us', 'اعمل مع Bunyaan Ltd'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'statsBlock',
          alternateBgColor: false,
          badge: 'مبادئنا الأساسية',
          title: 'ثلاثة التزامات ترعاها شركة Bunyaan Ltd البريطانية',
          columns: '3',
          variant: 'cards',
          items: [
            {
              value: 'مجانية 100%',
              label: 'ملكية مفتوحة المصدر',
              description:
                'أنت تملك الكود وتملك البنية التحتية وتملك البيانات — مع تخصيص كامل في الإدارة والكود.',
              trend: 'github.com/bunyaan-tech/Asaas',
              trendType: 'positive',
              icon: 'ShieldCheck',
            },
            {
              value: 'Bunyaan Ltd',
              label: 'شركة بريطانية مسجلة (bunyaan.io)',
              description:
                'من إنشاء وصيانة ودعم شركة Bunyaan Ltd، وجميع الحقوق محفوظة لشركة Bunyaan Ltd.',
              trend: 'المملكة المتحدة',
              trendType: 'positive',
              icon: 'Globe',
            },
            {
              value: 'بديل ووردبريس',
              label: 'الأفضل والأحدث تقنياً',
              description:
                'تقنيات Next.js 16 وPayload v3 الحديثة بمزايا جاهزة وإضافات تعمل مستقلة.',
              trend: 'بدون فوضى الإضافات',
              trendType: 'positive',
              icon: 'TrendingUp',
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'ابدأ مشروعك، ادعم المشروع، أو تعاون مع Bunyaan Ltd',
          subtitle:
            'أسس مشروعك عبر create-asaas-app، ادعمنا على GitHub، أو احجز جلسة استشارية وتنفيذية عبر صفحة اعمل معنا.',
          variant: 'gradient',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'كيف تبني مشروعك'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'support-us', 'ادعم المشروع'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
    },

    // ── 13. FAQ ────────────────────────────────────────────────────────────────
    {
      slug: 'faq',
      title: { en: 'FAQ', ar: 'الأسئلة الشائعة' },
      metaTitle: {
        en: 'Frequently Asked Questions | Asaas Foundation',
        ar: 'الأسئلة الشائعة | منصة أساس',
      },
      metaDescription: {
        en: 'Answers to common questions about Asaas architecture, non-technical admin editing, bilingual RTL support, eCommerce, bookings, and documentation.',
        ar: 'إجابات شاملة لأكثر الأسئلة شيوعاً حول إدارة الموقع دون كود، تعدد اللغات RTL، المتجر الإلكتروني، الحجوزات، والوثائق.',
      },
      layoutEn: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'Home', url: '/' },
            { label: 'FAQ', url: '/faq' },
          ],
          badge: 'Help & Clarity',
          alignment: 'center',
          title: 'Frequently Asked Questions',
          subtitle:
            'Everything teams commonly ask before building, operating, or migrating onto Asaas Foundation.',
          primaryButton: {
            link: internalPageLink(pageIds, 'contact-us', 'Ask Our Team'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(docUrl('index.md'), 'Technical Documentation'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'faq',
          alternateBgColor: true,
          badge: 'Platform Q&A',
          title: 'Answers for Builders, Admins & Creators',
          description:
            'Browse questions below or visit the linked documentation guides for deep implementation steps.',
          faqSelectionMode: 'all',
        },
        {
          blockType: 'ctaBanner',
          title: 'Still Have Questions About Your Use Case?',
          subtitle: 'Send us a note or browse our comprehensive developer docs.',
          variant: 'simple',
          primaryButton: {
            link: internalPageLink(pageIds, 'contact-us', 'Contact Us'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'features', 'Review Features'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
      layoutAr: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'الرئيسية', url: '/' },
            { label: 'الأسئلة الشائعة', url: '/faq' },
          ],
          badge: 'الدعم والإجابات',
          alignment: 'center',
          title: 'الأسئلة الشائعة',
          subtitle:
            'إجابات واضحة لأهم ما تستفسر عنه الفرق قبل التأسيس أو الإدارة أو الانتقال إلى منصة أساس.',
          primaryButton: {
            link: internalPageLink(pageIds, 'contact-us', 'اسأل فريقنا'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(docUrl('index.md'), 'الوثائق التقنية'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'faq',
          alternateBgColor: true,
          badge: 'سؤال وجواب',
          title: 'إجابات للمطورين والمدراء وصنّاع المحتوى',
          description:
            'استعرض الإجابات أدناه أو انتقل إلى الوثائق المرتبطة للاطلاع على التفاصيل التقنية.',
          faqSelectionMode: 'all',
        },
        {
          blockType: 'ctaBanner',
          title: 'لا يزال لديك سؤال حول مشروعك؟',
          subtitle: 'أرسل لنا رسالتك أو راجع المميزات الشاملة للمنصة.',
          variant: 'simple',
          primaryButton: {
            link: internalPageLink(pageIds, 'contact-us', 'تواصل معنا'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'features', 'استعراض المميزات'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
    },

    // ── 14. HOW TO BUILD YOUR PROJECT WITH ASAAS ───────────────────────────────
    {
      slug: 'how-to-build',
      title: { en: 'How to Build Your Project with Asaas', ar: 'كيف تبني مشروعك باستخدام أساس' },
      metaTitle: {
        en: 'How to Build Your Project with Asaas — create-asaas-app, Database & S3 Setup',
        ar: 'كيف تبني مشروعك باستخدام أساس — خطوات create-asaas-app وقاعدة البيانات وS3',
      },
      metaDescription: {
        en: 'Step-by-step guide to creating your Payload CMS + Asaas project using npx create-asaas-app, connecting MongoDB and S3 cloud storage, and customizing in Admin or code.',
        ar: 'دليل عملي خطوة بخطوة لبناء مشروعك باستخدام create-asaas-app وربط قاعدة بيانات MongoDB وتخزين السحابة S3 والتخصيص في لوحة التحكم والكود.',
      },
      layoutEn: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'Home', url: '/' },
            { label: 'How to Build Your Project with Asaas', url: '/how-to-build' },
          ],
          badge: 'Step-by-Step Guide • create-asaas-app',
          alignment: 'start',
          title: 'How to Build Your Project with Asaas in Minutes',
          subtitle:
            'Asaas is a free, open-source plugin for Payload CMS by Bunyaan Ltd (bunyaan.io) that removes months of setup boilerplate so you can focus on your core business. Follow these ordered steps to scaffold with create-asaas-app, connect your MongoDB database and S3 storage, and customize everything in Admin or code.',
          primaryButton: {
            link: externalDocLink(DOCS_INDEX_URL, 'Read Main Docs on GitHub'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: externalDocLink(REPO_BASE_URL, 'GitHub Monorepo'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'processSteps',
          alternateBgColor: true,
          badge: 'Ordered Build Steps',
          title: 'From Zero to a Running Payload CMS + Asaas Project',
          subtitle:
            'Every Asaas project works just like any standard Payload CMS project — with full ownership of code, infrastructure, and data.',
          layout: 'vertical',
          steps: [
            {
              stepNumber: '01',
              title: 'Scaffold Your App with create-asaas-app',
              description:
                'Open your terminal and run `npx create-asaas-app@latest my-project` (or `pnpm create asaas-app`). Choose your workspace preset and let the CLI scaffold Next.js 16, React 19, TypeScript, Payload CMS v3, Better Auth, and the full Asaas configuration.',
              icon: 'Zap',
            },
            {
              stepNumber: '02',
              title: 'Connect Your MongoDB Database (DATABASE_URL)',
              description:
                'Copy `.env.example` to `.env` (or edit the generated `.env`) and set `DATABASE_URL` to your local MongoDB instance or managed MongoDB Atlas cluster, plus a strong `PAYLOAD_SECRET` and `NEXT_PUBLIC_SERVER_URL`. You own 100% of your database.',
              icon: 'Settings',
            },
            {
              stepNumber: '03',
              title: 'Connect S3 Cloud Storage (Amazon S3 or Cloudflare R2)',
              description:
                'Add `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION`, and `S3_ENDPOINT` to `.env`. Media uploaded to page-media, post-media, product-media, and user-media syncs directly to your own cloud storage bucket.',
              icon: 'Globe',
            },
            {
              stepNumber: '04',
              title: 'Run pnpm dev, Seed Content & Customize in Admin or Code',
              description:
                'Start your app with `pnpm dev`, open `/admin` to create your Better Auth admin account, optionally run `pnpm seed --all` or `pnpm seed --website`, and customize themes/pages visually in Admin or extend collections and blocks in TypeScript code.',
              icon: 'Rocket',
            },
          ],
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'surface',
          mediaPosition: 'end',
          badge: 'Full Documentation on GitHub',
          title: 'Deep Technical Reference Inside',
          titleHighlight: 'github.com/bunyaan-tech/Asaas',
          description:
            'Need production Docker deployment guides, SMTP email setup, Better Auth role extension patterns, Payment gateway webhooks, or Payload-Realtime configuration? Our main documentation portal on GitHub covers every step in detail.',
          highlights: [
            {
              icon: 'code',
              text: 'Essential env keys: DATABASE_URL, PAYLOAD_SECRET, NEXT_PUBLIC_SERVER_URL, S3_*',
            },
            {
              icon: 'shield',
              text: 'Better Auth login, account management, access control & extensible roles built in',
            },
            {
              icon: 'layers',
              text: 'Full-featured Admin Panel — no need to build another admin panel',
            },
            {
              icon: 'check',
              text: 'All supported companion plugins can also run independently without Asaas',
            },
          ],
          media: { image: mediaIds.howToBuildHero, fit: 'cover' },
          mediaCaption: 'Composite capture of create-asaas-app CLI, .env DB/S3 config & /admin UI.',
          primaryButton: {
            link: externalDocLink(DOCS_INDEX_URL, 'Main Documentation on GitHub'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(DOCS_SETUP_URL, 'Project Setup Guide (1.0)'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'What to Do After Your Project Is Running',
          subtitle: 'Explore the next guides or get help from Bunyaan Ltd (bunyaan.io).',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              badge: 'Step 05 · Visual Branding',
              title: 'Customize in the Admin Panel',
              description:
                'Edit themes, fonts, pages, products, bookings, and inline blocks right inside your full-featured Admin Panel.',
              link: internalPageLink(pageIds, 'for-admins', 'Explore Admin Guide'),
            },
            {
              badge: 'Step 06 · Omnichannel Alerts',
              title: 'Activate Payload-Realtime',
              description:
                'Connect WebSockets, In-App, Web Push, Telegram, WhatsApp, SMS & Email from one affordable hub that supports Asaas.',
              link: internalPageLink(pageIds, 'ecosystem', 'Explore Ecosystem'),
            },
            {
              badge: 'Need Expert Hands?',
              title: 'Book a Consultation or Hire Bunyaan Ltd',
              description:
                'Consult us before or after building, or hire Bunyaan Ltd (UK) for a high-quality proven build — not AI vibe coding.',
              link: internalPageLink(pageIds, 'work-with-us', 'Work With Us'),
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'Build With Full Ownership — Code, Infrastructure & Data',
          subtitle:
            'Explore our full GitHub documentation or reach out to Bunyaan Ltd (bunyaan.io) if you want expert engineering support.',
          variant: 'gradient',
          primaryButton: {
            link: externalDocLink(DOCS_INDEX_URL, 'Open Main GitHub Docs'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'work-with-us', 'Work With Us'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
      layoutAr: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'الرئيسية', url: '/' },
            { label: 'كيف تبني مشروعك باستخدام أساس', url: '/how-to-build' },
          ],
          badge: 'دليل خطوة بخطوة • create-asaas-app',
          alignment: 'start',
          title: 'كيف تبني مشروعك باستخدام أساس خلال دقائق',
          subtitle:
            'أساس إضافة مجانية ومفتوحة المصدر لـ Payload CMS من شركة Bunyaan Ltd (bunyaan.io)، تخلّصك من كتابة الأكواد التأسيسية المتكررة لتركّز على جوهر أعمالك. اتبع هذه الخطوات المرتبة لتأسيس مشروعك عبر create-asaas-app، وربط قاعدة البيانات وتخزين S3 السحابي، والانطلاق فوراً.',
          primaryButton: {
            link: externalDocLink(DOCS_INDEX_URL, 'اقرأ التوثيق الرئيسي على GitHub'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: externalDocLink(REPO_BASE_URL, 'مستودع GitHub'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'processSteps',
          alternateBgColor: true,
          badge: 'خطوات البناء بالترتيب',
          title: 'من الصفر إلى مشروع Payload CMS + أساس يعمل بالكامل',
          subtitle:
            'كل مشروع أساس يُدار ويُستخدم تماماً كأي مشروع Payload CMS قياسي مع ملكية كاملة للكود والبنية والبيانات.',
          layout: 'vertical',
          steps: [
            {
              stepNumber: '01',
              title: 'تأسيس المشروع عبر create-asaas-app',
              description:
                'افتح الطرفية ونفّذ الأمر `npx create-asaas-app@latest my-project` (أو `pnpm create asaas-app`) لتجهيز Next.js 16 وReact 19 وTypeScript وPayload CMS v3 وBetter Auth وإعدادات أساس كاملة تلقائياً.',
              icon: 'Zap',
            },
            {
              stepNumber: '02',
              title: 'ربط قاعدة بيانات MongoDB عبر DATABASE_URL',
              description:
                'ضبط متغير `DATABASE_URL` في ملف `.env` ليرتبط بقاعدة بيانات MongoDB المحلية أو MongoDB Atlas السحابية، مع تعيين `PAYLOAD_SECRET` و`NEXT_PUBLIC_SERVER_URL`. أنت تملك قاعدة بياناتك 100%.',
              icon: 'Settings',
            },
            {
              stepNumber: '03',
              title: 'ربط التخزين السحابي S3 (Amazon S3 أو Cloudflare R2)',
              description:
                'أضف متغيرات `S3_BUCKET` و`S3_ACCESS_KEY_ID` و`S3_SECRET_ACCESS_KEY` و`S3_REGION` و`S3_ENDPOINT` في `.env` ليتم حفظ جميع الصور والملفات مباشرة على مساحة التخزين السحابي الخاصة بك.',
              icon: 'Globe',
            },
            {
              stepNumber: '04',
              title: 'التشغيل via pnpm dev والتخصيص من لوحة التحكم أو الكود',
              description:
                'شغّل الخادم عبر `pnpm dev` وافتح `/admin` لإنشاء أول حساب مدير عبر Better Auth، ثم خصّص الهوية والصفحات من لوحة التحكم الشاملة أو أضف جداول ومكونات جديدة في كود TypeScript.',
              icon: 'Rocket',
            },
          ],
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'surface',
          mediaPosition: 'end',
          badge: 'التوثيق الكامل على GitHub',
          title: 'للتفاصيل التقنية المتقدمة تفضل بزيارة',
          titleHighlight: 'github.com/bunyaan-tech/Asaas',
          description:
            'تجد في صفحة التوثيق الرئيسية على GitHub أدلة النشر عبر Docker، إعدادات البريد، توسيع أدوار Better Auth، بوابات الدفع، وإعداد Payload-Realtime بتفاصيل شاملة.',
          highlights: [
            { icon: 'code', text: 'أهم متغيرات البيئة: DATABASE_URL وPAYLOAD_SECRET وS3_*' },
            {
              icon: 'shield',
              text: 'دعم جاهز لـ Better Auth لتسجيل الدخول وإدارة الحسابات والأدوار',
            },
            { icon: 'layers', text: 'لوحة تحكم كاملة المزايا تغنيك عن بناء أي لوحة تحكم أخرى' },
            {
              icon: 'check',
              text: 'جميع الإضافات المدعومة تعمل مستقلة أيضاً في أي مشروع Payload CMS',
            },
          ],
          media: { image: mediaIds.howToBuildHero, fit: 'cover' },
          mediaCaption: 'لقطة أوامر create-asaas-app وإعداد قاعدة البيانات وS3.',
          primaryButton: {
            link: externalDocLink(DOCS_INDEX_URL, 'صفحة التوثيق الرئيسية على GitHub'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: externalDocLink(DOCS_SETUP_URL, 'دليل إعداد المشروع (1.0)'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'الخطوات التالية بعد تشغيل مشروعك',
          subtitle: 'اكتشف الأدلة المتقدمة أو اطلب مساعدة فريق Bunyaan Ltd.',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              badge: 'الخطوة 05 · التخصيص البصري',
              title: 'خصّص موقعك من لوحة التحكم',
              description:
                'عدّل الألوان والخطوط والصفحات والمنتجات والحجوزات من لوحة التحكم المتكاملة دون كود.',
              link: internalPageLink(pageIds, 'for-admins', 'دليل لوحة الإدارة'),
            },
            {
              badge: 'الخطوة 06 · الإشعارات الفورية',
              title: 'تفعيل Payload-Realtime',
              description:
                'فعّل WebSockets وإشعارات التطبيق والمتصفح وتيليجرام وواتساب وSMS والبريد من مكان واحد.',
              link: internalPageLink(pageIds, 'ecosystem', 'منظومة الإضافات'),
            },
            {
              badge: 'تحتاج مساعدة هندسية؟',
              title: 'احجز استشارة أو وظّف Bunyaan Ltd',
              description:
                'استشرنا قبل أو بعد التطوير، أو تعاقد معنا لتنفيذ احترافي مختبر بعيداً عن الحلول الهشة.',
              link: internalPageLink(pageIds, 'work-with-us', 'اعمل معنا'),
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'ابنِ مشروعك بملكية كاملة للكود والبنية والبيانات',
          subtitle:
            'راجع التوثيق الرسمي على GitHub أو تواصل مع شركة Bunyaan Ltd (bunyaan.io) للدعم والاستشارات.',
          variant: 'gradient',
          primaryButton: {
            link: externalDocLink(DOCS_INDEX_URL, 'افتح التوثيق على GitHub'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'work-with-us', 'اعمل معنا'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
    },

    // ── 15. SUPPORT US ─────────────────────────────────────────────────────────
    {
      slug: 'support-us',
      title: { en: 'Support Us', ar: 'ادعم المشروع' },
      metaTitle: {
        en: 'Support Asaas — Help Keep Our Free Open-Source Payload CMS Plugin Thriving',
        ar: 'ادعم مشروع أساس — ساهم في استمرار إضافتنا المجانية مفتوحة المصدر لـ Payload CMS',
      },
      metaDescription: {
        en: 'Explore 10 impactful ways to support Asaas: contribute on GitHub, report bugs, suggest features, spread the word, write testimonials, buy store products to test eCommerce & support us, sponsor, or book consultations.',
        ar: 'اكتشف 10 طرق عملية لدعم مشروع أساس: المساهمة على GitHub، الإبلاغ عن الأخطاء، اقتراح ميزات، نشر المشروع، كتابة شهادة، شراء منتجات المتجر لتجربة النظام ودعمنا، التبرع عبر GitHub، أو حجز استشارة.',
      },
      layoutEn: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'Home', url: '/' },
            { label: 'Support Us', url: '/support-us' },
          ],
          badge: 'Support Free Open Source • Bunyaan Ltd (bunyaan.io)',
          alignment: 'center',
          title: 'Love Asaas? Here Is How You Can Support the Project',
          subtitle:
            'Asaas is a free, open-source plugin for Payload CMS created and maintained by Bunyaan Ltd (registered UK company — all rights reserved for Bunyaan Ltd). Every contribution — whether a GitHub star, bug report, word-of-mouth recommendation, store purchase, Payload-Realtime subscription, donation, or consultation — directly fuels continued innovation.',
          primaryButton: {
            link: externalDocLink(GITHUB_SUPPORT_URL, 'Support Us on GitHub'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: customRouteLink('/products', 'Visit Supporter Store'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'surface',
          mediaPosition: 'end',
          badge: 'Community-Backed Open Source',
          title: 'Keeping Asaas Free & Actively Maintained',
          titleHighlight: 'Together With Bunyaan Ltd',
          description:
            'Building and maintaining an enterprise-grade WordPress alternative for Payload CMS takes continuous engineering, testing, security updates, and documentation. Whether you contribute code, amplify our reach, test our eCommerce checkout by picking up official merchandise, subscribe to Payload-Realtime, or hire Bunyaan Ltd for consultations — thank you for helping Asaas grow.',
          highlights: [
            { icon: 'code', text: 'Code PRs, error reports & feature ideas sharpen every release' },
            {
              icon: 'globe',
              text: 'Sharing & recommending Asaas brings more developers and creators together',
            },
            {
              icon: 'sparkles',
              text: 'Buying store items lets you test our live eCommerce system while funding us',
            },
            {
              icon: 'shield',
              text: 'GitHub sponsorship, Payload-Realtime plans & consultations keep dev sustainable',
            },
          ],
          media: { image: mediaIds.supportUsHero, fit: 'cover' },
          mediaCaption:
            'Community support graphic with GitHub repo, Sponsors badge & supporter merch.',
          primaryButton: {
            link: externalDocLink(GITHUB_SUPPORT_URL, 'Go to GitHub Support Page'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'work-with-us', 'Book Consultation or Demo'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: true,
          title: 'Ten Practical Ways You Can Support Asaas Today',
          subtitle: 'Every action makes a tangible impact — choose whichever fits you best.',
          columns: '2',
          variant: 'elevated',
          items: [
            {
              badge: '01 · Open-Source Code',
              title: 'Contribute to the GitHub Repo',
              description:
                'Submit pull requests, bug fixes, block enhancements, translations, or documentation improvements directly to github.com/bunyaan-tech/Asaas.',
              link: externalDocLink(REPO_BASE_URL, 'Contribute on GitHub'),
            },
            {
              badge: '02 · Quality Assurance',
              title: 'Report Errors & Edge Cases',
              description:
                'Spot a bug, UI glitch, or installation edge case? Open a GitHub Issue with reproduction steps so we can fix it quickly for everyone.',
              link: externalDocLink(`${REPO_BASE_URL}/issues`, 'Report an Issue on GitHub'),
            },
            {
              badge: '03 · Product Roadmap',
              title: 'Suggest Features & Improvements',
              description:
                'Tell us what blocks, integrations, or workflows would make Asaas even better for developers and content creators.',
              link: externalDocLink(`${REPO_BASE_URL}/issues`, 'Suggest a Feature'),
            },
            {
              badge: '04 · User Voice',
              title: 'Give Us Honest Feedback',
              description:
                'Share what worked seamlessly and what felt confusing in your setup or content-creation workflow so we can polish every detail.',
              link: internalPageLink(pageIds, 'contact-us', 'Send Us Feedback'),
            },
            {
              badge: '05 · Spread the Word',
              title: 'Share the Project Everywhere',
              description:
                'Star the repository, write a post, record a video, or share Asaas across X, LinkedIn, Reddit, Discord, and developer communities.',
              link: externalDocLink(REPO_BASE_URL, 'Star & Share on GitHub'),
            },
            {
              badge: '06 · Word of Mouth',
              title: 'Recommend Asaas to Others',
              description:
                'Recommend Payload CMS + Asaas to fellow engineers, agencies, founders, and businesses seeking a modern WordPress alternative.',
              link: internalPageLink(pageIds, 'features', 'Share Features Overview'),
            },
            {
              badge: '07 · Social Proof',
              title: 'Write Us a Testimonial',
              description:
                'Built something great with Asaas or our standalone plugins? Send us your testimonial and project link to inspire new teams.',
              link: internalPageLink(pageIds, 'contact-us', 'Submit a Testimonial'),
            },
            {
              badge: '08 · Test & Support via Store',
              title: 'Buy One of Our Products on Our Website',
              description:
                'Purchase any product from our store — it lets you test the live Asaas eCommerce checkout system end-to-end while directly supporting us.',
              link: customRouteLink('/products', 'Browse Products & Test Checkout'),
            },
            {
              badge: '09 · Financial Sponsorship',
              title: 'Support Us Financially on GitHub & Payload-Realtime',
              description:
                'Support us via our GitHub donation/sponsorship page (github.com/bunyaan-tech/Asaas) or subscribe to our affordable Payload-Realtime managed service.',
              link: externalDocLink(GITHUB_SUPPORT_URL, 'GitHub Donation & Support Page'),
            },
            {
              badge: '10 · Professional Services',
              title: 'Book Us for a Demo, Consultation, or Troubleshooting Session',
              description:
                'Schedule a dedicated 1-on-1 demo, architecture consultation, or troubleshooting session with our Bunyaan Ltd engineering team.',
              link: internalPageLink(pageIds, 'work-with-us', 'Book a Session / Work With Us'),
            },
          ],
        },
        {
          blockType: 'featuredProducts',
          alternateBgColor: false,
          heading: 'Buy a Product — Test Our Live eCommerce System & Support Us',
          subheading:
            'Purchasing any product below lets you verify our multi-currency cart, shipping calculation, checkout, and order notifications while supporting open-source Asaas.',
          selectionMode: 'dynamic',
          limit: 4,
          sort: '-createdAt',
          layout: 'grid',
          viewAllLink: '/products',
        },
        {
          blockType: 'ctaBanner',
          title: 'Thank You for Supporting Open Source & Bunyaan Ltd',
          subtitle:
            'Visit github.com/bunyaan-tech/Asaas to sponsor, star, and contribute — created & maintained by Bunyaan Ltd (bunyaan.io), UK.',
          variant: 'gradient',
          primaryButton: {
            link: externalDocLink(GITHUB_SUPPORT_URL, 'Support on GitHub'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'work-with-us', 'Work With Us'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
      layoutAr: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'الرئيسية', url: '/' },
            { label: 'ادعم المشروع', url: '/support-us' },
          ],
          badge: 'دعم البرمجيات الحرة مفتوحة المصدر • Bunyaan Ltd (bunyaan.io)',
          alignment: 'center',
          title: 'أعجبك مشروع أساس؟ إليك كيف يمكنك دعمنا ومساعدتنا على النمو',
          subtitle:
            'أساس إضافة مجانية ومفتوحة المصدر لـ Payload CMS من تطوير وصيانة شركة Bunyaan Ltd (شركة بريطانية مسجلة — جميع الحقوق محفوظة لشركة Bunyaan Ltd). كل مساهمة — سواء برمجية أو نشر للمشروع أو شراء منتج من متجرنا أو اشتراك في Payload-Realtime أو تبرع على GitHub أو حجز استشارة — تساهم مباشرة في تطوير المشروع.',
          primaryButton: {
            link: externalDocLink(GITHUB_SUPPORT_URL, 'ادعمنا على GitHub'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: customRouteLink('/products', 'تصفح متجر الدعم'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'surface',
          mediaPosition: 'end',
          badge: 'مفتوح المصدر بدعم المجتمع',
          title: 'نحافظ على أساس مجانياً ومتطوراً باستمرار',
          titleHighlight: 'بالتعاون مع مجتمعنا وشركة Bunyaan Ltd',
          description:
            'يتطلب تطوير وصيانة بديل عصري متكامل لووردبريس على Payload CMS عملاً هندسياً مستمراً وتحديثات أمان وتوثيقاً دقيقاً. يمكنك دعمنا بالمساهمة في الكود، أو التعريف بالمشروع، أو تجربة متجرنا وشراء منتجاتنا، أو الاشتراك في Payload-Realtime، أو التبرع عبر GitHub، أو حجز جلسة استشارية.',
          highlights: [
            {
              icon: 'code',
              text: 'المساهمات البرمجية وتقارير الأخطاء واقتراحات الميزات ترفع جودة كل إصدار',
            },
            {
              icon: 'globe',
              text: 'مشاركة المشروع والتوصية به تساعد المزيد من المطورين وصنّاع المحتوى',
            },
            {
              icon: 'sparkles',
              text: 'شراء منتجات متجرنا يتيح لك تجربة نظام التجارة الإلكترونية ويدعم المشروع',
            },
            {
              icon: 'shield',
              text: 'التبرع على GitHub والاشتراكات والاستشارات تضمن استدامة التطوير المفتوح',
            },
          ],
          media: { image: mediaIds.supportUsHero, fit: 'cover' },
          mediaCaption: 'صورة مجتمع الداعمين ومستودع GitHub ومنتجات المتجر.',
          primaryButton: {
            link: externalDocLink(GITHUB_SUPPORT_URL, 'صفحة الدعم على GitHub'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'work-with-us', 'احجز عرضاً أو استشارة'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: true,
          title: 'عشر طرق عملية يمكنك من خلالها دعم مشروع أساس اليوم',
          subtitle: 'كل خطوة تصنع فرقاً حقيقياً — اختر الطريقة التي تناسبك.',
          columns: '2',
          variant: 'elevated',
          items: [
            {
              badge: '01 · المساهمة البرمجية',
              title: 'المساهمة في مستودع GitHub',
              description:
                'قدّم طلبات دمج (Pull Requests)، أو إصلاحات برمجية، أو ترجمات، أو تحسينات في التوثيق عبر github.com/bunyaan-tech/Asaas.',
              link: externalDocLink(REPO_BASE_URL, 'ساهم على GitHub'),
            },
            {
              badge: '02 · تحسين الجودة',
              title: 'الإبلاغ عن الأخطاء والمشكلات',
              description:
                'واجهت خطأ برمجياً أو مشكلة في الإعداد؟ افتح Issue على GitHub مع تفاصيل المشكلة لنتمكن من إصلاحها سريعاً للجميع.',
              link: externalDocLink(`${REPO_BASE_URL}/issues`, 'بلّغ عن خطأ على GitHub'),
            },
            {
              badge: '03 · خارطة الطريق',
              title: 'اقتراح ميزات وتحسينات جديدة',
              description:
                'شاركنا أفكارك حول المكونات والتكاملات والقدرات الجديدة التي تجعل أساس أكثر فائدة للمطورين وصنّاع المحتوى.',
              link: externalDocLink(`${REPO_BASE_URL}/issues`, 'اقترح ميزة جديدة'),
            },
            {
              badge: '04 · رأيك يهمنا',
              title: 'تقديم ملاحظاتك وتجربتك الصادقة',
              description:
                'أخبرنا بما أعجبك وما واجهت فيه صعوبة أثناء التثبيت أو استخدام لوحة التحكم لنواصل التحسين.',
              link: internalPageLink(pageIds, 'contact-us', 'أرسل ملاحظاتك'),
            },
            {
              badge: '05 · النشر والتعريف',
              title: 'مشاركة المشروع والحديث عنه في كل مكان',
              description:
                'ضع نجمة على GitHub، أو اكتب منشوراً أو مقالاً أو فيديو تعرّف فيه بمشروع أساس عبر X وLinkedIn ومجتمعات المطورين.',
              link: externalDocLink(REPO_BASE_URL, 'ضع نجمة وشارك على GitHub'),
            },
            {
              badge: '06 · التوصية للآخرين',
              title: 'ترشيح أساس لفرق العمل والشركات',
              description:
                'أوصِ باستخدام Payload CMS + أساس لزملائك المطورين والوكالات وأصحاب المشاريع الباحثين عن بديل عصري لووردبريس.',
              link: internalPageLink(pageIds, 'features', 'شارك صفحة المميزات'),
            },
            {
              badge: '07 · شهادة تجربة',
              title: 'كتابة شهادة أو رأي إيجابي للمشروع',
              description:
                'هل بنيت مشروعاً ناجحاً باستخدام أساس أو إضافاتنا المستقلة؟ أرسل لنا شهادتك ورابط مشروعك لإلهام الآخرين.',
              link: internalPageLink(pageIds, 'contact-us', 'أرسل شهادة تجربة'),
            },
            {
              badge: '08 · تجربة المتجر والدعم',
              title: 'شراء أحد منتجاتنا المعروضة في الموقع',
              description:
                'شراء أي منتج من متجرنا يتيح لك اختبار نظام التجارة الإلكترونية والدفع الفعلي في أساس، ويدعم استمرار المشروع مباشرة.',
              link: customRouteLink('/products', 'تصفح المنتجات وجرّب الشراء'),
            },
            {
              badge: '09 · الدعم المالي',
              title: 'الدعم المالي عبر صفحة التبرع في GitHub أو Payload-Realtime',
              description:
                'ادعمنا مادياً عبر صفحة التبرع والرعاية على GitHub (github.com/bunyaan-tech/Asaas) أو عبر الاشتراك في إضافة Payload-Realtime.',
              link: externalDocLink(GITHUB_SUPPORT_URL, 'صفحة الدعم المالي على GitHub'),
            },
            {
              badge: '10 · خدمات احترافية',
              title: 'حجز جلسة عرض تعريفي أو استشارة أو حل مشكلات',
              description:
                'احجز جلسة مباشرة مع فريقنا الهندسي في شركة Bunyaan Ltd للاستشارة أو العرض العملي أو حل التحديات التقنية.',
              link: internalPageLink(pageIds, 'work-with-us', 'احجز جلسة أو اعمل معنا'),
            },
          ],
        },
        {
          blockType: 'featuredProducts',
          alternateBgColor: false,
          heading: 'اشترِ منتجاً — جرّب نظام المتجر الإلكتروني وادعم مشروع أساس',
          subheading:
            'يتيح لك شراء أي منتج أدناه اختبار سلة التسوق وتعدد العملات ومناطق الشحن والدفع والإشعارات مع دعم استمرار مشروع أساس المجاني.',
          selectionMode: 'dynamic',
          limit: 4,
          sort: '-createdAt',
          layout: 'grid',
          viewAllLink: '/products',
        },
        {
          blockType: 'ctaBanner',
          title: 'شكراً لدعمك المصادر المفتوحة وشركة Bunyaan Ltd',
          subtitle:
            'زر مستودعنا على github.com/bunyaan-tech/Asaas للمساهمة أو الدعم المالي — من إنشاء وصيانة شركة Bunyaan Ltd (bunyaan.io).',
          variant: 'gradient',
          primaryButton: {
            link: externalDocLink(GITHUB_SUPPORT_URL, 'ادعمنا على GitHub'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'work-with-us', 'اعمل معنا'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
    },

    // ── 16. WORK WITH US ───────────────────────────────────────────────────────
    {
      slug: 'work-with-us',
      title: { en: 'Work With Us', ar: 'اعمل معنا' },
      metaTitle: {
        en: 'Work With Us — Consult or Hire Bunyaan Ltd (UK) for Proven Asaas Engineering',
        ar: 'اعمل معنا — استشر أو وظّف شركة Bunyaan Ltd لبناء مشروعك بجودة هندسية موثوقة',
      },
      metaDescription: {
        en: 'Planning to build your next project with Asaas? Book pre/post-development consultations or hire Bunyaan Ltd (bunyaan.io), UK, for high-quality proven engineering builds — not AI vibe coding.',
        ar: 'هل تخطط لبناء مشروعك القادم باستخدام أساس؟ احجز خدمة استشارية قبل أو بعد التطوير أو وظّف شركة Bunyaan Ltd البريطانية لبناء هندسي متين ومختبر — وليس مجرد كود سريع بالذكاء الاصطناعي.',
      },
      layoutEn: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'Home', url: '/' },
            { label: 'Work With Us', url: '/work-with-us' },
          ],
          badge: 'Bunyaan Ltd (UK) • bunyaan.io • Enterprise Delivery & Advisory',
          alignment: 'center',
          title: 'Build Your Next Project With the Creators of Asaas',
          subtitle:
            'Whether you need architectural consultation before or after development, hands-on troubleshooting, or want to hire Bunyaan Ltd (registered UK company — bunyaan.io) to build your entire platform from start to finish, we deliver battle-tested production engineering — not fragile AI vibe coding.',
          primaryButton: {
            link: externalDocLink(BUNYAAN_URL, 'Visit Bunyaan Ltd (bunyaan.io)'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'contact-us', 'Book a Consultation'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'contrast',
          mediaPosition: 'end',
          badge: 'Proven Architecture vs. Fragile Shortcuts',
          title: 'High-Quality Proven Production Builds —',
          titleHighlight: 'Not Fragile AI Vibe Coding',
          description:
            'AI coding tools can prototype quickly, but shipping a real revenue-generating business requires disciplined data modeling, Better Auth security boundaries, race-condition-free payments, scalable MongoDB indexing, S3 media pipelines, and automated verification. Bunyaan Ltd brings senior Payload CMS + Next.js engineering to make sure your platform is rock-solid on day one and maintainable for years.',
          highlights: [
            {
              icon: 'shield',
              text: 'Registered UK company (Bunyaan Ltd — bunyaan.io) & creators of Asaas',
            },
            {
              icon: 'code',
              text: 'Clean TypeScript architecture, strict access control & full test coverage',
            },
            {
              icon: 'sparkles',
              text: 'Consult with us before starting OR audit & rescue an existing build',
            },
            {
              icon: 'check',
              text: 'Complete handover — you own 100% of the code, infrastructure & data',
            },
          ],
          media: { image: mediaIds.workWithUsHero, fit: 'cover' },
          mediaCaption:
            'Bunyaan Ltd (bunyaan.io) engineering team, architecture board & review session.',
          primaryButton: {
            link: externalDocLink(BUNYAAN_URL, 'Hire Us via bunyaan.io'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: customRouteLink('/booking', 'Schedule a Consultation Slot'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'How You Can Work With Bunyaan Ltd on Your Asaas Project',
          subtitle: 'Detailed engagement options tailored to your stage of development.',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              badge: 'Before Development',
              title: 'Architecture & Technical Discovery Consultation',
              description:
                'Validate your Payload collections, multi-currency commerce logic, booking rules, Better Auth roles, and S3/MongoDB hosting before writing a line of code.',
              link: internalPageLink(pageIds, 'contact-us', 'Book Pre-Dev Consultation'),
            },
            {
              badge: 'After Development',
              title: 'Code Audit, Performance & Troubleshooting',
              description:
                'Have an existing Payload or AI-generated codebase that needs stabilization? We audit security, fix bugs, remove bottlenecks, and harden production.',
              link: internalPageLink(pageIds, 'contact-us', 'Book Post-Dev Audit'),
            },
            {
              badge: 'Full Turnkey Build',
              title: 'Hire Bunyaan Ltd to Build Your Entire Project',
              description:
                'Partner with our UK engineering team via bunyaan.io to design, architect, build, test, and launch your custom storefront, portal, or SaaS on Asaas.',
              link: externalDocLink(BUNYAAN_URL, 'Contact Bunyaan Ltd'),
            },
            {
              badge: 'Custom Engineering',
              title: 'Bespoke Payload Plugins & Integrations',
              description:
                'Need custom payment gateways, ERP/CRM syncing, external APIs, or tailored Admin Panel workflows? We build clean Payload modules you fully own.',
              link: internalPageLink(pageIds, 'ecosystem', 'Explore Plugin Architecture'),
            },
            {
              badge: 'Training & Handover',
              title: 'Team Onboarding & Live Workshops',
              description:
                'Train both your developers and your content creators on custom code extensions, visual inline editing, and Payload-Realtime operations.',
              link: customRouteLink('/booking', 'Book a Live Demo'),
            },
          ],
        },
        {
          blockType: 'comparisonTable',
          alternateBgColor: true,
          badge: 'Engineering Quality Guarantee',
          title: 'Bunyaan Ltd Proven Build vs. Fragile "AI Vibe Coding"',
          subtitle:
            'Why businesses trust the creators of Asaas when reliability, security, and long-term ownership matter.',
          columnHeaders: [
            { title: 'Bunyaan Ltd Proven Build', badge: 'Production Ready', isHighlight: true },
            {
              title: 'Unreviewed AI Vibe Coding',
              badge: 'High Technical Debt',
              isHighlight: false,
            },
          ],
          categories: [
            {
              categoryName: 'Reliability, Security & Long-Term Ownership',
              features: [
                {
                  name: 'Architecture Designed by Asaas Creators (Bunyaan Ltd UK)',
                  col1Type: 'check',
                  col2Type: 'cross',
                },
                {
                  name: 'Verified Better Auth Access Control, RBAC & Data Safety',
                  col1Type: 'check',
                  col2Type: 'text',
                  col2Value: 'Often exposes missing ACL checks',
                },
                {
                  name: 'Clean Non-Duplicated Code, Typecheck & Automated Verification',
                  col1Type: 'check',
                  col2Type: 'text',
                  col2Value: 'Bloated & fragile edits',
                },
                {
                  name: 'True Bilingual EN/AR RTL + eCommerce + Booking Precision',
                  col1Type: 'check',
                  col2Type: 'text',
                  col2Value: 'Partial hacks & broken RTL',
                },
                {
                  name: 'Full Ownership of Code, Infrastructure & Data + Post-Launch Support',
                  col1Type: 'check',
                  col2Type: 'text',
                  col2Value: 'Hard to maintain when bugs appear',
                },
              ],
            },
          ],
        },
        {
          blockType: 'processSteps',
          alternateBgColor: false,
          badge: 'How We Deliver',
          title: 'From Initial Consultation to Proven Production Launch',
          subtitle: 'Clear milestones, transparent code reviews, and zero surprises.',
          layout: 'cards',
          steps: [
            {
              stepNumber: '01',
              title: 'Discovery or Consultation Call',
              description:
                'Tell us your goals — whether seeking advice before building, fixing an active app, or commissioning a turnkey project.',
              icon: 'Sparkles',
            },
            {
              stepNumber: '02',
              title: 'Architecture Blueprint & Scope',
              description:
                'We map collections, Better Auth roles, eCommerce/booking flows, Payload-Realtime channels, and fixed deliverables.',
              icon: 'Layers',
            },
            {
              stepNumber: '03',
              title: 'Proven Engineering & Testing',
              description:
                'Senior engineers build clean, tested features in your repository with regular live staging previews.',
              icon: 'ShieldCheck',
            },
            {
              stepNumber: '04',
              title: 'Launch & Full Ownership Handover',
              description:
                'Go live on your own infrastructure (MongoDB + S3 + Node/Docker) with 100% ownership of code and data.',
              icon: 'Rocket',
            },
          ],
        },
        {
          blockType: 'services-grid',
          alternateBgColor: true,
          heading: 'Book a Consultation, Demo or Troubleshooting Session',
          subheading:
            'Choose an available service below to schedule directly, or reach out via the contact form.',
          mode: 'auto',
          limit: 6,
          columns: '3',
          showViewAll: true,
        },
        {
          blockType: 'contactBlock',
          alternateBgColor: false,
          title: 'Start a Conversation With Bunyaan Ltd (bunyaan.io)',
          message:
            'Tell us about your project, whether you would like a pre/post-development consultation, troubleshooting session, or a complete build quote from Bunyaan Ltd.',
          allowAttachments: true,
          showContactInfo: true,
        },
        {
          blockType: 'ctaBanner',
          title: 'Prefer Building Yourself or Supporting the Open-Source Repo?',
          subtitle:
            'Check out our create-asaas-app build guide or support github.com/bunyaan-tech/Asaas — All rights reserved for Bunyaan Ltd.',
          variant: 'gradient',
          primaryButton: {
            link: externalDocLink(BUNYAAN_URL, 'Visit Bunyaan Ltd (bunyaan.io)'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'support-us', 'Support Us'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
      layoutAr: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'الرئيسية', url: '/' },
            { label: 'اعمل معنا', url: '/work-with-us' },
          ],
          badge: 'شركة Bunyaan Ltd البريطانية • bunyaan.io • التطوير والاستشارات الهندسية',
          alignment: 'center',
          title: 'طوّر مشروعك القادم مباشرة مع صنّاع أساس',
          subtitle:
            'سواء كنت ترغب في حجز استشارة تقنية قبل التطوير أو بعده، أو حل مشكلات برمجية، أو توظيف شركة بنيان المحدودة Bunyaan Ltd (شركة مسجلة في المملكة المتحدة • bunyaan.io) لتطوير مشروعك بالكامل — نقدم لك هندسة برمجية متينة ومختبرة بجودة إنتاجية عالية، وليس مجرد كود سريع هش عبر AI vibe coding.',
          primaryButton: {
            link: externalDocLink(BUNYAAN_URL, 'زيارة شركة Bunyaan Ltd (bunyaan.io)'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'contact-us', 'احجز استشارة الآن'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'contrast',
          mediaPosition: 'end',
          badge: 'هندسة برمجية متينة مقابل الحلول المؤقتة الهشة',
          title: 'بناء هندسي احترافي ومختبر للإنتاج —',
          titleHighlight: 'وليس مجرد AI Vibe Coding هش',
          description:
            'أدوات التوليد السريع بالذكاء الاصطناعي مفيدة للنماذج الأولية، لكن بناء مشروع تجاري موثوق يتطلب تصميماً دقيقاً لقواعد البيانات، وحماية Better Auth وصلاحيات RBAC، ومعالجة آمنة للمدفوعات، وفهرسة MongoDB وتخزين S3، واختبارات شاملة. تضمن لك Bunyaan Ltd بنية قوية قابلة للتوسع والصيانة لسنوات.',
          highlights: [
            {
              icon: 'shield',
              text: 'شركة مسجلة في المملكة المتحدة (Bunyaan Ltd — bunyaan.io) ومطوّرو أساس',
            },
            { icon: 'code', text: 'كود TypeScript نظيف، تحكم صارم بالصلاحيات، وفحص هندسي دقيق' },
            {
              icon: 'sparkles',
              text: 'استشارة قبل البدء أو مراجعة وإنقاذ وحل مشكلات لمشاريع قائمة',
            },
            {
              icon: 'check',
              text: 'تسليم كامل 100% للكود والبنية التحتية والبيانات بملكية خالصة لك',
            },
          ],
          media: { image: mediaIds.workWithUsHero, fit: 'cover' },
          mediaCaption: 'فريق Bunyaan Ltd (bunyaan.io) الهندسي وجلسات الاستشارات.',
          primaryButton: {
            link: externalDocLink(BUNYAAN_URL, 'وظّفنا عبر bunyaan.io'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: customRouteLink('/booking', 'احجز موعد جلسة استشارية'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'كيف يمكننا التعاون معك في مشروع أساس الخاص بك؟',
          subtitle: 'خيارات مفصلة تناسب كل مرحلة من مراحل مشروعك.',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              badge: 'قبل بدء التطوير',
              title: 'استشارة معمارية وتخطيط تقني شامل',
              description:
                'مراجعة هيكلة البيانات في Payload ومنطق المتجر أو الحجوزات وأدوار Better Auth واستضافة MongoDB وS3 قبل كتابة أي سطر كود.',
              link: internalPageLink(pageIds, 'contact-us', 'احجز استشارة ما قبل التطوير'),
            },
            {
              badge: 'بعد التطوير أو أثناءه',
              title: 'مراجعة الكود وتحسين الأداء وحل المشكلات',
              description:
                'هل لديك مشروع حالي أو كود مولّد بالذكاء الاصطناعي يحتاج ضبطاً واستقراراً؟ نفحص الأمان ونعالج الأخطاء ونرفع كفاءة الإنتاج.',
              link: internalPageLink(pageIds, 'contact-us', 'احجز جلسة مراجعة وحل مشكلات'),
            },
            {
              badge: 'تنفيذ المشروع بالكامل',
              title: 'توظيف شركة Bunyaan Ltd لبناء مشروعك',
              description:
                'تعاقد مع فريقنا الهندسي عبر bunyaan.io لتصميم وبرمجة واختبار وإطلاق موقعك أو متجرك أو منصتك على أساس من الألف إلى الياء.',
              link: externalDocLink(BUNYAAN_URL, 'تواصل مع Bunyaan Ltd'),
            },
            {
              badge: 'هندسة مخصصة',
              title: 'تطوير إضافات Payload وتكاملات خاصة',
              description:
                'بوابات دفع مخصصة، ربط أنظمة ERP وCRM، واجهات برمجة خارجية، وتدفقات عمل متخصصة تمتلك كودها بالكامل.',
              link: internalPageLink(pageIds, 'ecosystem', 'استكشف الإضافات'),
            },
            {
              badge: 'التدريب والتمكين',
              title: 'ورش عمل وتدريب فرق العمل والمحررين',
              description:
                'تدريب مطوريك على التخصيص البرمجي وتدريب فريق المحتوى على التحرير المباشر وإدارة Payload-Realtime.',
              link: customRouteLink('/booking', 'احجز عرضاً تدريبياً'),
            },
          ],
        },
        {
          blockType: 'comparisonTable',
          alternateBgColor: true,
          badge: 'ضمان الجودة الهندسية',
          title: 'التنفيذ الهندسي الموثوق من Bunyaan Ltd مقابل AI Vibe Coding العشوائي',
          subtitle:
            'لماذا يثق أصحاب الأعمال بمطوّري أساس عندما تكون الموثوقية والأمان وقابلية التوسع أولوية.',
          columnHeaders: [
            {
              title: 'تنفيذ Bunyaan Ltd الهندسي الموثوق',
              badge: 'جاهز للإنتاج الحقيقي',
              isHighlight: true,
            },
            {
              title: 'AI Vibe Coding غير مراجَع هندسياً',
              badge: 'ديون تقنية ومخاطر',
              isHighlight: false,
            },
          ],
          categories: [
            {
              categoryName: 'الاعتمادية، الأمان، والاستدامة',
              features: [
                {
                  name: 'معمارية مصممة على يد صنّاع أساس (Bunyaan Ltd UK)',
                  col1Type: 'check',
                  col2Type: 'cross',
                },
                {
                  name: 'تحقق أمني لصلاحيات Better Auth وعزل البيانات',
                  col1Type: 'check',
                  col2Type: 'text',
                  col2Value: 'ثغرات شائعة في الصلاحيات',
                },
                {
                  name: 'كود TypeScript نظيف غير مكرر مع اختبارات وفحص جودة',
                  col1Type: 'check',
                  col2Type: 'text',
                  col2Value: 'تعديلات هشة تتكسر سريعاً',
                },
                {
                  name: 'إتقان فعلي للعربية RTL والتجارة والحجوزات متعددة العملات',
                  col1Type: 'check',
                  col2Type: 'text',
                  col2Value: 'حلول ترقيعية غير متسقة',
                },
                {
                  name: 'ملكية كاملة للكود والبنية والبيانات مع دعم فني بعد الإطلاق',
                  col1Type: 'check',
                  col2Type: 'text',
                  col2Value: 'صعوبة الصيانة عند أول عطل',
                },
              ],
            },
          ],
        },
        {
          blockType: 'processSteps',
          alternateBgColor: false,
          badge: 'آلية العمل معنا',
          title: 'من الجلسة الاستشارية الأولى إلى الإطلاق الإنتاجي الموثوق',
          subtitle: 'مراحل واضحة، مراجعات مستمرة، وتسليم شفاف 100%.',
          layout: 'cards',
          steps: [
            {
              stepNumber: '01',
              title: 'جلسة استكشاف أو استشارة',
              description:
                'نفهم متطلباتك بدقة — سواء أردت استشارة قبل البدء، معالجة مشروع قائم، أو تنفيذاً كاملاً للمشروع.',
              icon: 'Sparkles',
            },
            {
              stepNumber: '02',
              title: 'المخطط المعماري وخطة التنفيذ',
              description:
                'نحدد هيكلة البيانات، أدوار Better Auth، تدفقات المتجر والحجوزات، قنوات Payload-Realtime ونطاق التسليم.',
              icon: 'Layers',
            },
            {
              stepNumber: '03',
              title: 'البناء الهندسي والاختبار الدقيق',
              description:
                'ينفذ مهندسونا المشروع بكود نظيف ومختبر داخل مستودعك مع معاينات مرحلية واضحة.',
              icon: 'ShieldCheck',
            },
            {
              stepNumber: '04',
              title: 'الإطلاق وتسليم الملكية الكاملة',
              description:
                'نشر على بنيتك السحابية الخاصة (MongoDB + S3 + Node/Docker) بملكية كاملة للكود والبيانات.',
              icon: 'Rocket',
            },
          ],
        },
        {
          blockType: 'services-grid',
          alternateBgColor: true,
          heading: 'احجز جلسة استشارية أو عرضاً عملياً أو جلسة حل مشكلات',
          subheading: 'اختر الخدمة المناسبة أدناه لحجز موعدك مباشرة أو راسلنا عبر النموذج التالي.',
          mode: 'auto',
          limit: 6,
          columns: '3',
          showViewAll: true,
        },
        {
          blockType: 'contactBlock',
          alternateBgColor: false,
          title: 'تواصل مباشرة مع شركة Bunyaan Ltd (bunyaan.io)',
          message:
            'أخبرنا عن مشروعك القادم، أو حدد إذا كنت ترغب في حجز استشارة قبل/بعد التطوير أو التعاقد معنا لبناء المشروع بالكامل.',
          allowAttachments: true,
          showContactInfo: true,
        },
        {
          blockType: 'ctaBanner',
          title: 'تفضل البناء بنفسك أو دعم المشروع مفتوح المصدر؟',
          subtitle:
            'راجع دليل create-asaas-app أو ادعمنا على github.com/bunyaan-tech/Asaas — جميع الحقوق محفوظة لشركة Bunyaan Ltd.',
          variant: 'gradient',
          primaryButton: {
            link: externalDocLink(BUNYAAN_URL, 'زيارة Bunyaan Ltd (bunyaan.io)'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'support-us', 'ادعم المشروع'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
    },

    // ── 17. DETAILED ADMIN FEATURES ────────────────────────────────────────────
    {
      slug: 'admin-features',
      title: { en: 'Detailed Admin Features', ar: 'المميزات التفصيلية للوحة التحكم' },
      metaTitle: {
        en: 'Detailed Admin Features — Auth, 2FA, Themes, Unlimited Languages & Header Control | Asaas',
        ar: 'المميزات التفصيلية للوحة التحكم — المصادقة، الثيمات، تعدد اللغات، والهيدر | أساس',
      },
      metaDescription: {
        en: 'Deep dive into Asaas Admin Panel capabilities: 100% authentication control (SSO, phone, magic link, 2FA, registration, roles), Theme colors & fonts + light/dark mode, unlimited LTR/RTL languages, and conditional Header builder.',
        ar: 'تعرّف على تفاصيل مميزات لوحة تحكم أساس: تحكم كامل 100% في المصادقة والأدوار، نظام الثيمات والألوان والخطوط والوضع الداكن والفاتح، دعم لغات لا محدود RTL وLTR، وتخصيص الهيدر بشروط الظهور.',
      },
      layoutEn: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'Home', url: '/' },
            { label: 'For Admins', url: '/for-admins' },
            { label: 'Detailed Admin Features', url: '/admin-features' },
          ],
          badge: 'Full-Featured Admin Panel • 100% Control Without Extra Code',
          alignment: 'center',
          title: 'Inside the Asaas Admin Panel — Every Control Built In',
          subtitle:
            'Explore how administrators control every authentication flow, brand theme, unlimited LTR & RTL language localization, and conditional header layout straight inside the full-featured Admin Panel — no need to build another admin panel.',
          primaryButton: {
            link: internalPageLink(pageIds, 'for-admins', 'For Admins Overview'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'Get Started with Asaas'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'contrast',
          mediaPosition: 'end',
          badge: '100% Authentication & Access Control Inside Admin',
          title: 'Complete Auth, Social SSO, Phone,',
          titleHighlight: 'Magic Link, 2FA, Registration & Role Control',
          description:
            'Powered by Better Auth, administrators command 100% of user authentication settings directly inside the Payload Admin Panel — zero config edits or redeploys needed. Enable or disable sign-in methods, toggle public registration, approve accounts, reset passwords, and assign extensible roles from one security screen.',
          highlights: [
            {
              icon: 'shield',
              text: 'Standard email/password login + self-service & admin password retrieval/reset',
            },
            {
              icon: 'globe',
              text: 'Social SSO providers (Google, GitHub, X/Twitter, LinkedIn) configurable in Admin',
            },
            {
              icon: 'zap',
              text: 'Login with Phone Number OTP & passwordless Magic Link sign-in/sign-up toggles',
            },
            {
              icon: 'check',
              text: 'Two-Factor Authentication (2FA / TOTP) + Passkey support for high-security accounts',
            },
            {
              icon: 'layers',
              text: 'Enable/disable user registration globally + require email verification or admin approval',
            },
            {
              icon: 'code',
              text: 'Assign user roles (Admin, Editor, Customer & custom extensible roles) with full ACL',
            },
          ],
          media: { image: mediaIds.adminAuthControlSpotlight, fit: 'cover' },
          mediaCaption:
            'Screenshot of Admin Auth Settings & Users Role Management (Standard, SSO, Phone, Magic Link, 2FA, Registration & Roles).',
          primaryButton: {
            link: externalDocLink(docUrl('3.0-authentication-and-rbac.md'), 'Auth & RBAC Docs'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'for-admins', 'Admin Overview'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'surface',
          mediaPosition: 'start',
          badge: 'Theme & Visual Identity System',
          title: 'Change Brand Colors, Fonts',
          titleHighlight: '& Dark / Light Mode Out of the Box',
          description:
            'Transform the look and feel of your entire website without touching CSS files. Inside the Theme global in Admin Panel, pick curated multi-color palettes or customize exact brand colors, assign custom font styles and Google Fonts per script, and deliver crisp Light and Dark modes automatically.',
          highlights: [
            {
              icon: 'sparkles',
              text: 'Easily customize brand, surface, accent, text & button colors visually in Admin',
            },
            {
              icon: 'layers',
              text: 'Built-in curated palette presets with live light/dark swatch previews',
            },
            {
              icon: 'globe',
              text: 'Customize typography & Google Fonts styles (with dedicated Latin & Arabic pairings)',
            },
            {
              icon: 'check',
              text: 'Dark Mode and Light Mode supported cleanly out of the box across every block',
            },
          ],
          media: { image: mediaIds.adminThemeSystemSpotlight, fit: 'cover' },
          mediaCaption:
            'Screenshot of Theme Global in Admin Panel with color presets, fonts, and Light/Dark switches.',
          primaryButton: {
            link: externalDocLink(docUrl('2.4-theme-system.md'), 'Theme System Documentation'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'for-content-creators', 'Visual Content Studio'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'default',
          mediaPosition: 'end',
          badge: 'Unlimited Multi-Lingual Architecture',
          title: 'Support As Many Languages As You Wish',
          titleHighlight: 'Across Frontend & Admin (LTR + RTL)',
          description:
            'Reach global and regional audiences without limits. Register as many languages as your business requires (English, Arabic, French, Spanish, German, Urdu, Persian, etc.) on both the public storefront and inside the Payload Admin Panel — with automatic LTR and RTL layout direction handling.',
          highlights: [
            {
              icon: 'globe',
              text: 'Add unlimited languages via unified Locale Registry with custom labels & fallbacks',
            },
            {
              icon: 'layers',
              text: 'Translated content across Pages, Products, Services, Categories, Forms & Menus',
            },
            {
              icon: 'sparkles',
              text: 'Localized Admin Panel labels, field prompts, and navigation in multiple languages',
            },
            {
              icon: 'check',
              text: 'Automatic native LTR and RTL mirroring across margins, icons, drawers & sliders',
            },
          ],
          media: { image: mediaIds.adminMultilingualSpotlight, fit: 'cover' },
          mediaCaption:
            'Side-by-side comparison of Frontend and Admin Panel running multiple LTR & RTL languages.',
          primaryButton: {
            link: externalDocLink(docUrl('2.5-locale-and-i18n-system.md'), 'Locale & i18n Docs'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'features', 'Explore All Features'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'contrast',
          mediaPosition: 'start',
          badge: 'Dynamic Header Builder & Conditions',
          title: 'Customize Header Style, Components',
          titleHighlight: '& Conditional Show/Hide Rules in Admin',
          description:
            'Your navigation header adapts visually from the Admin Panel Header global — no React edits needed. Switch layout variants, toggle utility widgets on or off per project, and set user-state visibility conditions to dynamically show or hide header action items.',
          highlights: [
            {
              icon: 'layers',
              text: 'Switch between 3 responsive Header Layout Variants (Variant A, B, and C)',
            },
            {
              icon: 'sparkles',
              text: 'Toggle built-in components: Site Name, Search, Language Switcher, Currency Switcher, Cart & Theme Toggle',
            },
            {
              icon: 'shield',
              text: 'Set visibility conditions per Header CTA/item: All Visitors, Logged-In Users Only, or Logged-Out Guests Only',
            },
            {
              icon: 'globe',
              text: 'Fully localized navigation links & responsive mobile drawer included automatically',
            },
          ],
          media: { image: mediaIds.adminHeaderControlSpotlight, fit: 'cover' },
          mediaCaption:
            'Screenshot of Admin Header Global showing Variant selector, component checkboxes & visibility conditions.',
          primaryButton: {
            link: externalDocLink(
              docUrl('2.2-admin-panel-and-components.md'),
              'Header & Admin Docs',
            ),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'for-developers', 'Customize in Code Too'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: true,
          title: 'At-a-Glance Checklist: Admin Panel Control You Get Out of the Box',
          subtitle:
            'Every setting below is editable inside the full-featured Admin Panel — and equally customizable in TypeScript code.',
          columns: '4',
          variant: 'elevated',
          items: [
            {
              badge: 'Auth Methods',
              title: 'Standard + Phone + Magic Link',
              description:
                'Email/password, SMS OTP phone login, passwordless magic link, and self-service or admin password reset.',
              link: externalDocLink(docUrl('3.0-authentication-and-rbac.md'), 'Auth Docs'),
            },
            {
              badge: 'SSO & 2FA',
              title: 'Social Login + Two-Factor Auth',
              description:
                'Configure Google, GitHub, X & LinkedIn OAuth credentials directly inside Admin plus Better Auth 2FA/Passkeys.',
              link: externalDocLink(docUrl('3.0-authentication-and-rbac.md'), 'SSO & 2FA Docs'),
            },
            {
              badge: 'Access Control',
              title: 'Registration & Role Assignment',
              description:
                'Toggle public signup on/off, require admin approval, and assign or extend granular role permissions.',
              link: externalDocLink(docUrl('3.0-authentication-and-rbac.md'), 'RBAC Docs'),
            },
            {
              badge: 'Theme Studio',
              title: 'Colors, Fonts & Dark/Light Mode',
              description:
                'Pick presets or custom brand colors, load Google Fonts per locale, and toggle Dark & Light modes effortlessly.',
              link: externalDocLink(docUrl('2.4-theme-system.md'), 'Theme Docs'),
            },
            {
              badge: 'Multi-Lingual',
              title: 'Unlimited Frontend & Admin Languages',
              description:
                'Add any number of languages across frontend blocks, store, blog, emails, and Admin Panel interface.',
              link: externalDocLink(docUrl('2.5-locale-and-i18n-system.md'), 'i18n Docs'),
            },
            {
              badge: 'Directionality',
              title: 'First-Class LTR & RTL Layouts',
              description:
                'Automatic directional mirroring and typography pairing for Arabic, Urdu, Persian, English, French & more.',
              link: externalDocLink(docUrl('2.5-locale-and-i18n-system.md'), 'RTL Docs'),
            },
            {
              badge: 'Header Layout',
              title: 'Header Styles & Component Toggles',
              description:
                'Choose layout variants A/B/C and enable/disable Search, Language, Currency, Cart, Site Title & Theme switchers.',
              link: externalDocLink(docUrl('2.2-admin-panel-and-components.md'), 'Admin Docs'),
            },
            {
              badge: 'Conditional Nav',
              title: 'Show/Hide Conditions in Header',
              description:
                'Show or hide header items based on login state (All vs. Logged-In vs. Logged-Out) with zero code changes.',
              link: internalPageLink(pageIds, 'for-admins', 'Explore Admin Hub'),
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'Everything You Need Inside One Admin Panel',
          subtitle:
            'Start building with create-asaas-app or partner with Bunyaan Ltd (bunyaan.io) for expert architecture and delivery.',
          variant: 'gradient',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'How to Build Your Project'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'work-with-us', 'Work With Us'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
      layoutAr: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'الرئيسية', url: '/' },
            { label: 'لمدراء المواقع', url: '/for-admins' },
            { label: 'المميزات التفصيلية للوحة التحكم', url: '/admin-features' },
          ],
          badge: 'لوحة تحكم كاملة المزايا • تحكم 100% دون كتابة كود إضافي',
          alignment: 'center',
          title: 'داخل لوحة تحكم أساس — كل أدوات الإدارة جاهزة تحت تصرفك',
          subtitle:
            'تعرّف بالتفصيل على كيف تمنح أساس المدراء تحكماً كاملاً في جميع خيارات المصادقة والأدوار، ونظام الثيمات والألوان والخطوط، ودعم عدد غير محدود من اللغات (LTR وRTL) في الموقع ولوحة الإدارة، وتخصيص الهيدر وشروط الظهور — دون الحاجة لبناء أي لوحة تحكم أخرى.',
          primaryButton: {
            link: internalPageLink(pageIds, 'for-admins', 'نظرة عامة للمدراء'),
            variant: 'primary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'ابدأ مشروعك مع أساس'),
            variant: 'outline',
            size: 'lg',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'contrast',
          mediaPosition: 'end',
          badge: 'تحكم 100% بالمصادقة والصلاحيات من لوحة الإدارة',
          title: 'مصادقة متكاملة، تسجيل اجتماعي SSO، هاتف،',
          titleHighlight: 'رابط سحري، تحقق ثنائي 2FA، التسجيل والأدوار',
          description:
            'بفضل تكامل Better Auth، يتحكم المدير بنسبة 100% في كافة إعدادات الدخول والحسابات مباشرة من لوحة تحكم Payload دون تعديل كود أو إعادة نشر: من طرق تسجيل الدخول واستعادة كلمة المرور حتى فتح/إغلاق التسجيل وتعيين الأدوار والصلاحيات.',
          highlights: [
            {
              icon: 'shield',
              text: 'الدخول القياسي بالبريد وكلمة المرور + استعادة/إعادة تعيين كلمة المرور للعميل والمدير',
            },
            {
              icon: 'globe',
              text: 'تسجيل الدخول الاجتماعي Social SSO (Google، GitHub، X/Twitter، LinkedIn) من لوحة التحكم',
            },
            {
              icon: 'zap',
              text: 'تسجيل الدخول برقم الهاتف (Phone OTP) وبالرابط السحري (Magic Link)',
            },
            {
              icon: 'check',
              text: 'المصادقة الثنائية Two-Factor Authentication (2FA) ومفاتيح المرور Passkeys',
            },
            {
              icon: 'layers',
              text: 'تفعيل أو تعطيل التسجيل العام للمستخدمين مع خيار تفعيل البريد أو موافقة المدير',
            },
            {
              icon: 'code',
              text: 'تعيين أدوار المستخدمين (مدير، محرر، عميل، وأدوار مخصصة قابلة للتوسيع) وصلاحيات الوصول',
            },
          ],
          media: { image: mediaIds.adminAuthControlSpotlight, fit: 'cover' },
          mediaCaption:
            'لقطة إعدادات المصادقة وإدارة الأدوار في لوحة التحكم (SSO، هاتف، رابط سحري، 2FA، التسجيل والأدوار).',
          primaryButton: {
            link: externalDocLink(
              docUrl('3.0-authentication-and-rbac.md'),
              'وثائق المصادقة والصلاحيات',
            ),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'for-admins', 'صفحة المدراء'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'surface',
          mediaPosition: 'start',
          badge: 'نظام الثيمات والهوية البصرية',
          title: 'تغيير الألوان والخطوط بسهولة',
          titleHighlight: 'مع دعم الوضع الداكن والفاتح من الصندوق',
          description:
            'غيّر مظهر موقعك بالكامل من لوحة التحكم دون كتابة سطر CSS واحد. من إعدادات الثيم (Theme Global) يمكنك اختيار قوالب ألوان جاهزة أو تخصيص ألوان العلامة التجارية، وضبط الخطوط وأنماط الكتابة عبر Google Fonts، مع توافق تلقائي للوضعين الليلي والفاتح.',
          highlights: [
            {
              icon: 'sparkles',
              text: 'تخصيص سهل لألوان العلامة التجارية والخلفيات والأزرار بصرياً من لوحة التحكم',
            },
            {
              icon: 'layers',
              text: 'قوالب ألوان جاهزة متعددة مع معاينة فورية للوضعين الفاتح والداكن',
            },
            {
              icon: 'globe',
              text: 'ضبط الخطوط وأنماط النصوص وروابط Google Fonts لكل لغة على حدة (عربي وإنجليزي)',
            },
            {
              icon: 'check',
              text: 'دعم جاهز ومتقن للوضع الليلي (Dark Mode) والفاتح (Light Mode) في جميع المكونات',
            },
          ],
          media: { image: mediaIds.adminThemeSystemSpotlight, fit: 'cover' },
          mediaCaption:
            'لقطة إعدادات الثيم في لوحة التحكم (الألوان، الخطوط، والوضع الليلي/الفاتح).',
          primaryButton: {
            link: externalDocLink(docUrl('2.4-theme-system.md'), 'وثائق نظام الثيمات'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'for-content-creators', 'استوديو صنّاع المحتوى'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'default',
          mediaPosition: 'end',
          badge: 'تعدد لغات لا محدود',
          title: 'ادعم ما تشاء من اللغات',
          titleHighlight: 'في الواجهة الأمامية ولوحة الإدارة (LTR وRTL)',
          description:
            'توجّه لجمهورك بأي عدد تحتاجه من اللغات. يدعم النظام إضافة أي عدد من اللغات في الواجهة الأمامية وفي لوحة تحكم Payload معاً، مع معالجة أصيلة لاتجاهات اليمين لليسار (RTL) واليسار لليمين (LTR) وانعكاس تلقائي لكل العناصر.',
          highlights: [
            {
              icon: 'globe',
              text: 'إضافة أي عدد من اللغات عبر سجل اللغات الموحد مع تحديد اللغات الاحتياطية',
            },
            {
              icon: 'layers',
              text: 'ترجمة كاملة للصفحات والمنتجات والخدمات والتصنيفات والنماذج والقوائم',
            },
            {
              icon: 'sparkles',
              text: 'دعم تعدد اللغات داخل لوحة تحكم الإدارة نفسها لتسهيل عمل فرق المحتوى المتنوعة',
            },
            {
              icon: 'check',
              text: 'دعم أصيل للغات RTL (العربية، الأردية، الفارسية...) ولغات LTR (الإنجليزية، الفرنسية...)',
            },
          ],
          media: { image: mediaIds.adminMultilingualSpotlight, fit: 'cover' },
          mediaCaption: 'عرض متوازي للموقع ولوحة الإدارة بعدة لغات باتجاهي LTR وRTL.',
          primaryButton: {
            link: externalDocLink(docUrl('2.5-locale-and-i18n-system.md'), 'وثائق تعدد اللغات'),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'features', 'جميع مميزات المنصة'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureSpotlight',
          surfaceVariant: 'contrast',
          mediaPosition: 'start',
          badge: 'تخصيص الهيدر وشروط الإظهار والإخفاء',
          title: 'تغيير شكل الهيدر ومكوناته',
          titleHighlight: 'وإضافة شروط لإظهار وإخفاء العناصر',
          description:
            'تحكّم في شريط التنقل العلوي (Header) بالكامل من لوحة الإدارة دون أي تعديل برمجي: بدّل بين أنماط التصميم المختلفة، وفعّل أو أخفِ الأدوات الفرعية، وأضف شروط ظهور مخصصة لإظهار أزرار وعناصر الهيدر أو إخفائها حسب حالة المستخدم.',
          highlights: [
            {
              icon: 'layers',
              text: 'التبديل بين 3 أنماط تصميم جاهزة للهيدر (Variant A وVariant B وVariant C)',
            },
            {
              icon: 'sparkles',
              text: 'تفعيل أو إخفاء مكونات الهيدر: اسم الموقع، البحث، محوّل اللغة، محوّل العملة، السلة وزر الثيم',
            },
            {
              icon: 'shield',
              text: 'إضافة شروط إظهار وإخفاء لأزرار وعناصر الهيدر: للجميع، للمسجلين فقط، أو للزوار غير المسجلين فقط',
            },
            {
              icon: 'globe',
              text: 'روابط تنقل معربة بالكامل وقائمة جانبية متجاوبة للهاتف تلقائياً',
            },
          ],
          media: { image: mediaIds.adminHeaderControlSpotlight, fit: 'cover' },
          mediaCaption: 'لقطة إعدادات الهيدر في لوحة الإدارة (الأنماط، المكونات، وشروط الظهور).',
          primaryButton: {
            link: externalDocLink(
              docUrl('2.2-admin-panel-and-components.md'),
              'وثائق الإدارة والمكونات',
            ),
            variant: 'primary',
            size: 'default',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'for-developers', 'التخصيص البرمجي للمطورين'),
            variant: 'outline',
            size: 'default',
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: true,
          title: 'ملخص سريع: قدرات التحكم الإداري المدمجة في أساس',
          subtitle:
            'كل هذه المزايا قابلة للضبط مباشرة من لوحة الإدارة — وقابلة للتوسيع بالكود أيضاً.',
          columns: '4',
          variant: 'elevated',
          items: [
            {
              badge: 'طرق الدخول',
              title: 'دخول قياسي + هاتف + رابط سحري',
              description:
                'بريد وكلمة مرور، دخول برقم الهاتف OTP، رابط سحري دون كلمة مرور، واستعادة كلمة المرور.',
              link: externalDocLink(docUrl('3.0-authentication-and-rbac.md'), 'وثائق المصادقة'),
            },
            {
              badge: 'SSO والتحقق الثنائي',
              title: 'دخول اجتماعي + 2FA',
              description:
                'إعداد Google وGitHub وX وLinkedIn مباشرة من لوحة الإدارة مع التحقق الثنائي 2FA وPasskeys.',
              link: externalDocLink(docUrl('3.0-authentication-and-rbac.md'), 'وثائق SSO و2FA'),
            },
            {
              badge: 'الحسابات والأدوار',
              title: 'التسجيل وتعيين الأدوار',
              description:
                'فتح وإغلاق التسجيل العام، تفعيل اعتماد المدير، وتعيين وتوسيع أدوار المستخدمين.',
              link: externalDocLink(docUrl('3.0-authentication-and-rbac.md'), 'وثائق الأدوار'),
            },
            {
              badge: 'استوديو الثيمات',
              title: 'الألوان والخطوط والليلي/الفاتح',
              description:
                'تغيير الألوان والخطوط عبر Google Fonts وتشغيل الوضعين الفاتح والداكن فوراً من الصندوق.',
              link: externalDocLink(docUrl('2.4-theme-system.md'), 'وثائق الثيمات'),
            },
            {
              badge: 'تعدد اللغات',
              title: 'لغات غير محدودة في الموقع والإدارة',
              description:
                'دعم ما تشاء من اللغات في صفحات الموقع والمتجر ولوحة تحكم الإدارة بنفس السهولة.',
              link: externalDocLink(docUrl('2.5-locale-and-i18n-system.md'), 'وثائق اللغات'),
            },
            {
              badge: 'اتجاه النصوص',
              title: 'دعم أصيل لـ LTR وRTL',
              description:
                'انعكاس تلقائي للواجهات والقوائم وتنسيق الخطوط للغات العربية وغيرها بجانب الإنجليزية.',
              link: externalDocLink(docUrl('2.5-locale-and-i18n-system.md'), 'وثائق RTL'),
            },
            {
              badge: 'تصميم الهيدر',
              title: 'أنماط الهيدر ومكوناته',
              description:
                'تغيير شكل الهيدر والتحكم بإظهار أو إخفاء البحث واللغة والعملة والسلة وزر الوضع الليلي.',
              link: externalDocLink(docUrl('2.2-admin-panel-and-components.md'), 'وثائق الإدارة'),
            },
            {
              badge: 'شروط الظهور',
              title: 'إظهار وإخفاء عناصر الهيدر',
              description:
                'تطبيق شروط ذكية لعرض أزرار وعناصر الهيدر للمسجلين أو للزوار أو للجميع دون كتابة كود.',
              link: internalPageLink(pageIds, 'for-admins', 'مركز الإدارة'),
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'كل ما تحتاجه مدمج داخل لوحة تحكم واحدة متكاملة',
          subtitle:
            'ابدأ بناء مشروعك عبر create-asaas-app أو تعاون مع شركة Bunyaan Ltd (bunyaan.io).',
          variant: 'gradient',
          primaryButton: {
            link: internalPageLink(pageIds, 'how-to-build', 'كيف تبني مشروعك'),
            variant: 'secondary',
            size: 'lg',
          },
          secondaryButton: {
            link: internalPageLink(pageIds, 'work-with-us', 'اعمل معنا'),
            variant: 'outline',
            size: 'lg',
          },
        },
      ],
    },
  ]
}
