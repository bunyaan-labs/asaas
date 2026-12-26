import type { Payload } from 'payload'
import { seedDefaultPageTemplates } from './seedDefaultPageTemplates'

export interface SeedPagesOptions {
  locale?: string
  override?: boolean
  overwriteLayouts?: boolean
  silent?: boolean
}

export interface SeedResult {
  success: boolean
  created: string[]
  skipped: string[]
  errors: string[]
  message: string
}

function createSimpleLexical(text: string, direction: 'ltr' | 'rtl' = 'ltr') {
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

/**
 * Part 1: Seed Essential Foundation Pages & System Globals
 *
 * Seeds all core dynamic pages (including /two-factor, /two-factor/setup, and /account/security)
 * with pre-configured block layouts and fields, connects navigation in Header, and synchronizes
 * Page Slugs in Website Settings.
 */
export async function seedPages(
  payload: Payload,
  options: SeedPagesOptions = {},
): Promise<SeedResult> {
  const log = options.silent ? () => {} : console.log
  const created: string[] = []
  const skipped: string[] = []
  const errors: string[] = []

  const shouldOverride = Boolean(options.override ?? options.overwriteLayouts)
  log('\n📄 Seeding Essential Foundation Dynamic Pages...')

  const defaultPages = [
    // 1. Home
    {
      title: { en: 'Home', ar: 'الرئيسية' },
      slug: 'home',
      layout: [
        {
          blockType: 'heroSplit',
          badge: 'Full-Stack Storefront + AI Payload CMS Admin',
          title: 'Build, Manage, and Scale with',
          titleHighlight: 'Asaas Platform',
          subtitle:
            'Launch a complete multilingual storefront and AI-powered admin command center with eCommerce, reservations, visual in-page editing, zero-key Stripe Express, and real-time analytics.',
          primaryButton: {
            link: {
              type: 'custom',
              url: '/features',
              label: 'Frontend Features',
            },
          },
          secondaryButton: {
            link: {
              type: 'custom',
              url: '/admin-features',
              label: 'Admin Panel Features',
            },
          },
          showTrustProof: true,
          ratingScore: '4.9/5',
          trustText: 'Built with Payload CMS v3, Next.js App Router & Better Auth',
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'Frontend Experience & Storefront Features',
          subtitle:
            'Everything visitors, shoppers, and members experience out of the box on your public website',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              title: 'Visual Page Builder & Live In-Page Editor',
              description:
                'Compose pages with 70+ responsive blocks and let authorized editors update copy, images, and sections directly on the live storefront.',
              badge: 'Storefront UI',
              link: { type: 'custom', url: '/features', label: 'Explore Frontend' },
            },
            {
              title: 'Multi-Currency eCommerce & Product Variants',
              description:
                'Color, pill, and image variation swatches with instant price resolution, multi-currency switcher, cart drawer, and checkout.',
              badge: 'Commerce',
              link: { type: 'custom', url: '/products', label: 'Browse Shop' },
            },
            {
              title: 'Appointment Bookings & Calendar Wizard',
              description:
                'Multi-step service reservations with specialist availability, real-time calendar slots, buffer times, and customer booking history.',
              badge: 'Bookings',
              link: { type: 'custom', url: '/services', label: 'View Services' },
            },
            {
              title: 'Community Reviews, Likes & Gamification',
              description:
                'Verified ratings, nested replies, favourites, social sharing, plus loyalty points, achievement badges, and promotional popups.',
              badge: 'Engagement',
              link: { type: 'custom', url: '/features', label: 'See Engagement' },
            },
            {
              title: 'Better Auth, 2FA & Customer Account Portal',
              description:
                'Self-service customer portal for orders, bookings, saved addresses, notification preferences, reviews, and TOTP two-factor security.',
              badge: 'Accounts',
              link: { type: 'custom', url: '/my-account', label: 'Open Account' },
            },
            {
              title: 'Multilingual RTL, Search, Blog, SEO & PWA',
              description:
                'Native English LTR and Arabic RTL switching, dark/light themes, full-text search, blog taxonomy, JSON-LD sitemaps, and offline PWA.',
              badge: 'Global Ready',
              link: { type: 'custom', url: '/posts', label: 'Read Blog' },
            },
          ],
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: true,
          title: 'Admin Panel & Operations Features',
          subtitle:
            'Powerful CMS, AI copilot, commerce, and governance tools inside your Payload Admin dashboard',
          columns: '3',
          variant: 'bordered',
          items: [
            {
              title: 'AI Copilot & Proposal Review Queue',
              description:
                'Ask the built-in AI assistant to analyze collections, render inline charts, and stage content updates for human approval before publishing.',
              badge: 'AI Copilot',
              link: { type: 'custom', url: '/admin-features', label: 'Explore Admin' },
            },
            {
              title: 'Unified Media Hub & Bulk Spreadsheet Editor',
              description:
                'Inspect media across collections from one central hub, preview office documents, and batch-edit catalog records in a spreadsheet grid.',
              badge: 'Productivity',
              link: { type: 'custom', url: '/admin-features', label: 'See Admin Tools' },
            },
            {
              title: 'Zero-Key Stripe Express & Multi-Gateway Payments',
              description:
                'Connect Stripe Express directly in Admin without configuring API keys, alongside Mollie, PayPal, bank transfer, and COD.',
              badge: 'Payments',
              link: { type: 'custom', url: '/admin-features', label: 'Payment Setup' },
            },
            {
              title: 'Live Theme Studio, Header Builder & Page Slugs',
              description:
                'Customize brand palettes, fonts, header/footer navigation layouts, reusable page templates, and dynamic system page slugs.',
              badge: 'Design System',
              link: { type: 'custom', url: '/admin-features', label: 'Theme & Nav' },
            },
            {
              title: 'Real-Time Alerts, Analytics & Audit Logs',
              description:
                'Track live visitor presence, ecommerce revenue, notification bell feeds across Email/SMS/WhatsApp/Telegram, and deletion audit trails.',
              badge: 'Operations',
              link: { type: 'custom', url: '/admin-features', label: 'View Insights' },
            },
            {
              title: 'Role-Based Access Control & Optional Multisites Hub',
              description:
                'Granular Admin/Editor/Customer permissions, staff 2FA enforcement, and optional hub-and-spoke fleet control across multiple sites.',
              badge: 'Governance',
              link: { type: 'custom', url: '/admin-features', label: 'Security & Fleet' },
            },
          ],
        },
        {
          blockType: 'testimonialsBlock',
          badge: 'Customer Stories',
          title: 'Loved by teams and leaders worldwide',
          subtitle: 'Read genuine feedback and stories from our valued community members.',
          layout: 'grid',
          columns: '3',
        },
        {
          blockType: 'ctaBanner',
          title: 'Explore Your Admin Panel or Frontend Showcase',
          subtitle:
            'Jump straight into /admin to configure AI, payments, and content, or browse every built-in capability.',
          variant: 'gradient',
          primaryButton: {
            link: {
              type: 'custom',
              url: '/admin',
              label: 'Open Admin Panel',
            },
          },
          secondaryButton: {
            link: {
              type: 'custom',
              url: '/features',
              label: 'Explore Frontend Features',
            },
          },
        },
      ],
      layoutAr: [
        {
          blockType: 'heroSplit',
          badge: 'واجهة متكاملة + لوحة تحكم Payload CMS مدعومة بالذكاء الاصطناعي',
          title: 'ابنِ، أدِر، وتوسّع مع',
          titleHighlight: 'منصة أساس',
          subtitle:
            'أطلق موقعاً متعدد اللغات ولوحة إدارة ذكية تضم التجارة الإلكترونية، الحجوزات، التحرير المباشر، ربط Stripe Express بدون مفاتيح، والتحليلات الفورية.',
          primaryButton: {
            link: {
              type: 'custom',
              url: '/features',
              label: 'مميزات الواجهة الأمامية',
            },
          },
          secondaryButton: {
            link: {
              type: 'custom',
              url: '/admin-features',
              label: 'مميزات لوحة التحكم',
            },
          },
          showTrustProof: true,
          ratingScore: '4.9/5',
          trustText: 'مبني على Payload CMS v3 و Next.js App Router و Better Auth',
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'مميزات الواجهة الأمامية وتجربة المستخدم',
          subtitle:
            'كل ما يتفاعل معه الزوار والعملاء مباشرة على واجهة موقعك الإلكتروني منذ اللحظة الأولى',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              title: 'منشئ الصفحات والمحرر المرئي المباشر',
              description:
                'صمّم الصفحات بأكثر من 70 وحدة متجاوبة مع تمكين المحررين من تعديل النصوص والصور مباشرة فوق الصفحة الحية.',
              badge: 'الواجهة الأمامية',
              link: { type: 'custom', url: '/features', label: 'استكشف الواجهة' },
            },
            {
              title: 'متجر متعدد العملات وخيارات المنتجات',
              description:
                'معرض منتجات مع عينات ألوان وصور للخيارات، محول عملات فوري، سلة تسوق جانبية، وإتمام طلب سلس.',
              badge: 'التجارة الإلكترونية',
              link: { type: 'custom', url: '/products', label: 'تصفح المتجر' },
            },
            {
              title: 'نظام حجز المواعيد والخدمات',
              description:
                'معالج حجز متعدد الخطوات مع تقويم الأوقات المتاحة، جدولة الموظفين، أوقات الراحة، وسجل حجوزات العميل.',
              badge: 'الحجوزات',
              link: { type: 'custom', url: '/services', label: 'عرض الخدمات' },
            },
            {
              title: 'التقييمات والتفاعلات وبرامج المكافآت',
              description:
                'تقييمات موثقة، ردود متداخلة، قائمة مفضلة، مشاركة، بالإضافة إلى نقاط ولاء وشارات ونوافذ ترويجية.',
              badge: 'التفاعل والمجتمع',
              link: { type: 'custom', url: '/features', label: 'ميزات التفاعل' },
            },
            {
              title: 'بوابة الحساب والمصادقة الثنائية 2FA',
              description:
                'لوحة حساب متكاملة للعميل لإدارة الطلبات والحجوزات والعناوين وتفضيلات الإشعارات وتفعيل المصادقة الثنائية.',
              badge: 'الحسابات والأمان',
              link: { type: 'custom', url: '/my-account', label: 'افتح الحساب' },
            },
            {
              title: 'دعم العربية RTL والبحث والمدونة و PWA',
              description:
                'تبديل فوري بين العربية والإنجليزية، الوضع الليلي والنهاري، بحث شامل، تصنيفات مدونة، خريطة موقع، وتطبيق ويب دون اتصال.',
              badge: 'جاهز للانتشار',
              link: { type: 'custom', url: '/posts', label: 'اقرأ المدونة' },
            },
          ],
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: true,
          title: 'مميزات لوحة التحكم وإدارة العمليات',
          subtitle:
            'أدوات احترافية لإدارة المحتوى، المساعد الذكي، المدفوعات، والأمان داخل لوحة Payload Admin',
          columns: '3',
          variant: 'bordered',
          items: [
            {
              title: 'المساعد الذكي وقائمة مراجعة المقترحات',
              description:
                'استخدم مساعد الذكاء الاصطناعي لتحليل البيانات ورسم المخططات البيانية واقتراح تعديلات تخضع لموافقتك قبل النشر.',
              badge: 'الذكاء الاصطناعي',
              link: { type: 'custom', url: '/admin-features', label: 'استكشف لوحة التحكم' },
            },
            {
              title: 'مركز الوسائط الموحد ومحرر الجداول الجماعي',
              description:
                'استعرض جميع الوسائط عبر المجموعات من مكان واحد، عاين ملفات الأوفيس، وعدّل مئات السجلات دفعة واحدة كجدول بيانات.',
              badge: 'الإنتاجية',
              link: { type: 'custom', url: '/admin-features', label: 'أدوات الإدارة' },
            },
            {
              title: 'دفع Stripe Express بدون مفاتيح وبوابات متعددة',
              description:
                'اربط حساب Stripe Express بنقرة من لوحة التحكم دون إعداد مفاتيح API، مع دعم Mollie و PayPal والتحويل البنكي والدفع عند الاستلام.',
              badge: 'المدفوعات',
              link: { type: 'custom', url: '/admin-features', label: 'إعدادات الدفع' },
            },
            {
              title: 'استوديو المظهر وباني القوائم وروابط النظام',
              description:
                'خصص الألوان والخطوط وتصاميم الرأس والتذييل، قوالب الصفحات القابلة لإعادة الاستخدام، وربط روابط صفحات النظام بمرونة.',
              badge: 'التصميم والتخصيص',
              link: { type: 'custom', url: '/admin-features', label: 'المظهر والقوائم' },
            },
            {
              title: 'تنبيهات فورية وتحليلات وسجلات تدقيق',
              description:
                'راقب الزوار المتصلين لحظياً، المبيعات، إشعارات البريد والرسائل وواتساب وتيليجرام، وسجلات التعديل والحذف الكاملة.',
              badge: 'العمليات والمراقبة',
              link: { type: 'custom', url: '/admin-features', label: 'عرض التحليلات' },
            },
            {
              title: 'صلاحيات الأدوار وإدارة المواقع المتعددة',
              description:
                'تحكم دقيق بصلاحيات المشرفين والمحررين والعملاء مع فرض المصادقة الثنائية ودعم اختياري لإدارة شبكة مواقع متعددة.',
              badge: 'الحوكمة والأمان',
              link: { type: 'custom', url: '/admin-features', label: 'الأمان والشبكات' },
            },
          ],
        },
        {
          blockType: 'testimonialsBlock',
          badge: 'قصص نجاح عملائنا',
          title: 'موثوق به ومحبوب من عملائنا',
          subtitle: 'اطلع على آراء وتجارب حقيقية شاركها عملاؤنا الكرام.',
          layout: 'grid',
          columns: '3',
        },
        {
          blockType: 'ctaBanner',
          title: 'استكشف لوحة التحكم أو مميزات الواجهة الأمامية',
          subtitle:
            'انتقل مباشرة إلى /admin لإعداد الذكاء الاصطناعي والمدفوعات والمحتوى، أو تصفح جميع القدرات المدمجة.',
          variant: 'gradient',
          primaryButton: {
            link: {
              type: 'custom',
              url: '/admin',
              label: 'افتح لوحة التحكم',
            },
          },
          secondaryButton: {
            link: {
              type: 'custom',
              url: '/features',
              label: 'مميزات الواجهة الأمامية',
            },
          },
        },
      ],
    },
    // 1b. Frontend Features Showcase
    {
      title: { en: 'Frontend Features', ar: 'مميزات الواجهة الأمامية' },
      slug: 'features',
      layout: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'Home', url: '/' },
            { label: 'Frontend Features', url: '/features' },
          ],
          badge: 'Storefront & User Experience',
          alignment: 'start',
          title: 'Asaas Frontend Features',
          subtitle:
            'Everything your customers, readers, and members interact with on the public website — responsive blocks, multi-currency commerce, booking flows, and community engagement.',
          primaryButton: {
            link: { type: 'custom', url: '/products', label: 'Browse Products' },
          },
          secondaryButton: {
            link: { type: 'custom', url: '/admin-features', label: 'View Admin Panel Features' },
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'Content, Design & Discovery',
          subtitle:
            'Modular storefront building blocks designed for speed, accessibility, and localization',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              title: '70+ Modular Page & Content Blocks',
              description:
                'Combine hero splits, feature grids, testimonials, FAQs, rich text, banners, forms, and catalog sections without writing boilerplate.',
              badge: 'Page Builder',
            },
            {
              title: 'Live In-Page Frontend Editor',
              description:
                'Authenticated admins and editors can inspect and edit text and images inline on rendered pages via @bunyaan/payload-frontend-editor.',
              badge: 'Inline Editing',
            },
            {
              title: 'Bilingual EN / AR & Automatic RTL',
              description:
                'Switch seamlessly between English LTR and Arabic RTL with localized slugs, blocks, dates, and culturally adapted UI components.',
              badge: 'Localization',
            },
            {
              title: 'Dynamic Theme Palettes & Dark Mode',
              description:
                'Frontend pages automatically inherit Admin Theme Studio colors, typography, radius tokens, and user-selectable dark/light preferences.',
              badge: 'Theming',
            },
            {
              title: 'Full-Text Search & Blog Taxonomy',
              description:
                'Unified site-wide search across pages, posts, products, and services alongside category filters and structured blog templates.',
              badge: 'Discovery',
              link: { type: 'custom', url: '/search', label: 'Try Search' },
            },
            {
              title: 'Technical SEO, Sitemaps & Offline PWA',
              description:
                'Automatic sitemap generation, Open Graph metadata, redirects, and an installable Progressive Web App offline fallback page.',
              badge: 'Performance',
            },
          ],
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: true,
          title: 'Commerce, Bookings & Customer Experience',
          subtitle:
            'End-to-end transactional and community journeys wired directly to Payload collections',
          columns: '3',
          variant: 'bordered',
          items: [
            {
              title: 'Multi-Currency Storefront & Variant Swatches',
              description:
                'Display products with USD/SAR/AED pricing, color/pill/image variation swatches, stock checks, and persistent shopping cart drawer.',
              badge: 'eCommerce',
              link: { type: 'custom', url: '/products', label: 'View Products' },
            },
            {
              title: 'Multi-Gateway Checkout & Express Wallets',
              description:
                'Accept Stripe cards, Apple Pay / Google Pay wallets, Mollie, PayPal, bank transfer, or Cash on Delivery with coupon and tax calculation.',
              badge: 'Checkout',
              link: { type: 'custom', url: '/checkout', label: 'Checkout Page' },
            },
            {
              title: 'Service Reservations & Booking Portal',
              description:
                'Let customers pick a service, specialist resource, and time slot inside an interactive multi-step booking wizard with instant confirmation.',
              badge: 'Reservations',
              link: { type: 'custom', url: '/booking', label: 'Open Booking Wizard' },
            },
            {
              title: 'Customer Portal, Better Auth & 2FA',
              description:
                'Dedicated /account workspace for orders, bookings, saved addresses, notification settings, profile management, and TOTP 2FA setup.',
              badge: 'User Portal',
              link: { type: 'custom', url: '/my-account', label: 'Customer Account' },
            },
            {
              title: 'Verified Reviews, Replies, Likes & Favourites',
              description:
                'Authenticated ratings, helpfulness voting, nested comment threads, wishlists, and customer testimonial submission blocks.',
              badge: 'Social Suite',
            },
            {
              title: 'Loyalty Gamification & Newsletter Subscriptions',
              description:
                'Surface user points, ranks, and achievement badges alongside conversion popups, category newsletter opt-ins, and preference centers.',
              badge: 'Retention',
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'Want to See How You Manage All of This?',
          subtitle:
            'Explore every operational tool, AI copilot workflow, and configuration screen inside the Admin Panel.',
          variant: 'gradient',
          primaryButton: {
            link: { type: 'custom', url: '/admin-features', label: 'Explore Admin Panel Features' },
          },
          secondaryButton: {
            link: { type: 'custom', url: '/admin', label: 'Open Admin Panel' },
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
            { label: 'مميزات الواجهة الأمامية', url: '/features' },
          ],
          badge: 'واجهة المتجر وتجربة المستخدم',
          alignment: 'start',
          title: 'مميزات الواجهة الأمامية في أساس',
          subtitle:
            'كل ما يتفاعل معه الزوار والعملاء على موقعك العام — كتل تصميم مرنة، متجر متعدد العملات، نظام حجوزات، ومجتمع تفاعلي متكامل.',
          primaryButton: {
            link: { type: 'custom', url: '/products', label: 'تصفح المنتجات' },
          },
          secondaryButton: {
            link: { type: 'custom', url: '/admin-features', label: 'مميزات لوحة التحكم' },
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'المحتوى والتصميم وسهولة الاكتشاف',
          subtitle: 'وحدات واجهة معيارية مصممة للسرعة وسهولة الاستخدام وتعدد اللغات',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              title: 'أكثر من 70 وحدة صفحة ومحتوى مرنة',
              description:
                'كوّن صفحاتك من أقسام الهيرو، شبكات المزايا، آراء العملاء، الأسئلة الشائعة، النماذج، وقوائم المتجر دون تكرار برمجي.',
              badge: 'منشئ الصفحات',
            },
            {
              title: 'التحرير المرئي المباشر فوق الصفحة',
              description:
                'يتيح للمحررين المخولين تعديل النصوص والصور مباشرة على صفحات الموقع الحية عبر @bunyaan/payload-frontend-editor.',
              badge: 'تحرير مباشر',
            },
            {
              title: 'ثنائي اللغة (العربية / الإنجليزية) مع دعم RTL',
              description:
                'تبديل فوري بين العربية RTL والإنجليزية LTR مع ترجمة الكتل والروابط والتواريخ بالكامل.',
              badge: 'التعدد اللغوي',
            },
            {
              title: 'سمات ألوان ديناميكية والوضع الليلي',
              description:
                'ترث الواجهة الأمامية ألوان الهوية والخطوط وزوايا التصميم من استوديو المظهر مع دعم الوضع الداكن والفاتح.',
              badge: 'نظام المظهر',
            },
            {
              title: 'بحث شامل ومدونة مصنفة',
              description:
                'محرك بحث عبر الصفحات والمقالات والمنتجات والخدمات مع تصفية حسب التصنيفات وقوالب عرض مرنة.',
              badge: 'البحث والاكتشاف',
              link: { type: 'custom', url: '/search', label: 'جرّب البحث' },
            },
            {
              title: 'تهيئة SEO وخرائط المواقع وتطبيق ويب PWA',
              description:
                'توليد تلقائي لخرائط المواقع، بيانات وصفية منظمة، إعادة توجيه الروابط، وصفحة عمل دون اتصال.',
              badge: 'الأداء والظهور',
            },
          ],
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: true,
          title: 'التجارة والحجوزات وتجربة العميل',
          subtitle: 'رحلات شراء وحجز وتفاعل متكاملة مرتبطة مباشرة بمجموعات Payload',
          columns: '3',
          variant: 'bordered',
          items: [
            {
              title: 'متجر متعدد العملات وعينات خيارات مرئية',
              description:
                'عرض الأسعار بعملات متعددة مع عينات ألوان وصور للخيارات، التحقق من المخزون، وسلة تسوق فورية.',
              badge: 'التجارة الإلكترونية',
              link: { type: 'custom', url: '/products', label: 'عرض المنتجات' },
            },
            {
              title: 'دفع متعدد البوابات ومحافظ رقمية',
              description:
                'قبول البطاقات عبر Stripe و Apple Pay / Google Pay و Mollie و PayPal والتحويل البنكي والدفع عند الاستلام مع القسائم والضرائب.',
              badge: 'بوابة الدفع',
              link: { type: 'custom', url: '/checkout', label: 'صفحة الدفع' },
            },
            {
              title: 'بوابة حجز الخدمات والمواعيد',
              description:
                'اختيار الخدمة ومقدم الخدمة والموعد المتاح عبر معالج حجز تفاعلي متعدد الخطوات مع تأكيد فوري.',
              badge: 'الحجوزات',
              link: { type: 'custom', url: '/booking', label: 'معالج الحجز' },
            },
            {
              title: 'بوابة حساب العميل والمصادقة الثنائية 2FA',
              description:
                'صفحة /account لإدارة الطلبات والحجوزات والعناوين المحفوظة وتفضيلات التنبيه وإعداد المصادقة الثنائية.',
              badge: 'بوابة العميل',
              link: { type: 'custom', url: '/my-account', label: 'حساب العميل' },
            },
            {
              title: 'تقييمات موثقة وردود ومفضلة ومشاركة',
              description:
                'مراجعات العملاء، التصويت بالإعجاب، الردود المتداخلة، حفظ المفضلة، ونماذج إرسال شهادات العملاء.',
              badge: 'التفاعل الاجتماعي',
            },
            {
              title: 'نقاط الولاء والشارات والنشرات البريدية',
              description:
                'عرض نقاط المكافآت والرتب والشارات مع اشتراكات النشرات البريدية والنوافذ الترويجية الذكية.',
              badge: 'الولاء والاحتفاظ',
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'هل تريد التعرف على أدوات الإدارة في الخلفية؟',
          subtitle: 'اكتشف المساعد الذكي وأدوات التشغيل والتخصيص المتوفرة داخل لوحة تحكم أساس.',
          variant: 'gradient',
          primaryButton: {
            link: { type: 'custom', url: '/admin-features', label: 'استكشف مميزات لوحة التحكم' },
          },
          secondaryButton: {
            link: { type: 'custom', url: '/admin', label: 'افتح لوحة التحكم' },
          },
        },
      ],
    },
    // 1c. Admin Panel Features Showcase
    {
      title: { en: 'Admin Panel Features', ar: 'مميزات لوحة التحكم' },
      slug: 'admin-features',
      layout: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'Home', url: '/' },
            { label: 'Admin Panel Features', url: '/admin-features' },
          ],
          badge: 'CMS & Operations Command Center',
          alignment: 'start',
          title: 'Asaas Admin Panel Features',
          subtitle:
            'Built atop Payload CMS v3 with an AI copilot, safe proposal approval workflow, unified media hub, spreadsheet bulk editor, zero-key Stripe Express, analytics, and RBAC.',
          primaryButton: {
            link: { type: 'custom', url: '/admin', label: 'Open Admin Panel' },
          },
          secondaryButton: {
            link: { type: 'custom', url: '/features', label: 'View Frontend Features' },
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'AI Workflows & Content Productivity',
          subtitle: 'Manage pages, catalogs, media, and localization twice as fast inside /admin',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              title: 'Built-In AI Copilot & Insights Charts',
              description:
                'Chat with your CMS in Admin, query collections safely, generate inline charts from live records, and configure BYOM providers + data access policies.',
              badge: 'AI Copilot',
            },
            {
              title: 'AI Change Proposals Review Queue & Undo',
              description:
                'Every AI write goes to /admin/ai-review with risk level assessment, field-by-field diff previews, approve/reject controls, and one-click rollback.',
              badge: 'Trust Layer',
            },
            {
              title: 'Unified Media Hub Across Collections',
              description:
                'Browse, upload, inspect dimensions, and manage files across all upload collections from one unified Admin Media Hub view with office doc preview.',
              badge: 'Media Hub',
            },
            {
              title: 'Bulk Spreadsheet Editor & Import/Export',
              description:
                'Edit products, posts, and collection rows rapidly inside an interactive spreadsheet grid, and export or import structured datasets cleanly.',
              badge: 'Bulk Operations',
            },
            {
              title: 'Reusable Page Templates & Draft Preview',
              description:
                'Create canonical templates for blog posts, products, services, and profiles with live split-screen preview before publishing.',
              badge: 'Templates',
            },
            {
              title: 'Hierarchical Categories & Tags Manager',
              description:
                'Organize unlimited nested taxonomy trees visually and share unified categories across content, commerce, and marketing.',
              badge: 'Taxonomy',
            },
          ],
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: true,
          title: 'Payments, Analytics, Alerts & Governance',
          subtitle:
            'Enterprise operational visibility and payment controls without touching server config',
          columns: '3',
          variant: 'bordered',
          items: [
            {
              title: 'Zero-Key Stripe Express & Payment Settings',
              description:
                'Connect Stripe Express directly in Admin → Payment Settings with zero Stripe env keys, or switch automatically to Direct / Connect mode when keys are added.',
              badge: 'Payments',
            },
            {
              title: 'Live Analytics & Real-Time Visitor Presence',
              description:
                'Monitor revenue, order velocity, conversion funnels, top products, and currently active storefront visitors from the Admin Analytics view.',
              badge: 'Analytics',
            },
            {
              title: 'Multi-Channel Notification Dispatcher',
              description:
                'Receive instant Admin Header Bell alerts and trigger automated notifications across Email, SMS (Twilio), WhatsApp, Telegram, and Push.',
              badge: 'Realtime Alerts',
            },
            {
              title: 'Marketing Campaigns & Gamification Controls',
              description:
                'Manage newsletter lists, popup triggers, discount codes, reward rules, user point balances, and achievement badges from Admin.',
              badge: 'Growth Engine',
            },
            {
              title: 'RBAC Roles, Staff 2FA & Deletion Audit Logs',
              description:
                'Enforce Admin, Editor, and Customer access rules, inspect active security policies, and keep immutable deletion and collection activity logs.',
              badge: 'Security & Audit',
            },
            {
              title: 'Optional Hub-and-Spoke Multisites Control',
              description:
                'Disabled by default for single sites — enable role: "hub" or "agent" whenever you want centralized fleet monitoring, SSO, and cross-site alerts.',
              badge: 'Multisites Ready',
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'Launch Your Admin Workspace Now',
          subtitle:
            'Sign in to /admin to customize your site theme, test the AI Copilot, and connect Stripe Express.',
          variant: 'gradient',
          primaryButton: {
            link: { type: 'custom', url: '/admin', label: 'Go to /admin' },
          },
          secondaryButton: {
            link: { type: 'custom', url: '/features', label: 'Frontend Features' },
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
            { label: 'مميزات لوحة التحكم', url: '/admin-features' },
          ],
          badge: 'مركز إدارة المحتوى والعمليات',
          alignment: 'start',
          title: 'مميزات لوحة تحكم أساس',
          subtitle:
            'مبنية فوق Payload CMS v3 مع مساعد ذكي مدمج، نظام مراجعة وموافقة آمن، مركز وسائط موحد، محرر جداول جماعي، ربط Stripe Express بدون مفاتيح، وتحليلات وصلاحيات دقيقة.',
          primaryButton: {
            link: { type: 'custom', url: '/admin', label: 'افتح لوحة التحكم' },
          },
          secondaryButton: {
            link: { type: 'custom', url: '/features', label: 'مميزات الواجهة الأمامية' },
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: false,
          title: 'سير عمل الذكاء الاصطناعي وإنتاجية المحتوى',
          subtitle: 'أدِر الصفحات والكتالوج والوسائط والترجمة بسرعة مضاعفة داخل /admin',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              title: 'المساعد الذكي والرسوم البيانية التفاعلية',
              description:
                'تحدث مع نظام الإدارة، استعلم عن البيانات بأمان، أنشئ مخططات بيانية فورية، وحدد صلاحيات النماذج والبيانات بدقة.',
              badge: 'الذكاء الاصطناعي',
            },
            {
              title: 'قائمة مراجعة مقترحات الذكاء الاصطناعي والتراجع',
              description:
                'تصل كل تعديلات الذكاء الاصطناعي إلى /admin/ai-review مع تقييم المخاطر ومعاينة الفروقات والموافقة أو التراجع بنقرة واحدة.',
              badge: 'طبقة الأمان',
            },
            {
              title: 'مركز الوسائط الموحد عبر المجموعات',
              description:
                'تصفح وارفع وأدر جميع الملفات من شاشة مركزية واحدة مع معاينة المستندات والصور.',
              badge: 'مركز الوسائط',
            },
            {
              title: 'محرر الجداول الجماعي والاستيراد والتصدير',
              description:
                'عدّل المنتجات والمقالات والسجلات بسرعة عبر واجهة جداول بيانات تفاعلية مع دعم استيراد وتصدير البيانات.',
              badge: 'تحرير جماعي',
            },
            {
              title: 'قوالب الصفحات والمعاينة المباشرة للمسودات',
              description:
                'أنشئ قوالب موحدة للمقالات والمنتجات والخدمات والملفات الشخصية مع معاينة حية قبل النشر.',
              badge: 'القوالب',
            },
            {
              title: 'إدارة التصنيفات الشجرية والوسوم',
              description:
                'نظّم التصنيفات المتداخلة والوسوم بصرياً عبر المحتوى والتجارة والتسويق من مكان واحد.',
              badge: 'التصنيفات',
            },
          ],
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: true,
          title: 'المدفوعات والتحليلات والتنبيهات والحوكمة',
          subtitle: 'رؤية تشغيلية متكاملة وإعدادات دفع وأمان دون الحاجة لتعديل ملفات الخادم',
          columns: '3',
          variant: 'bordered',
          items: [
            {
              title: 'ربط Stripe Express بدون مفاتيح وإعدادات الدفع',
              description:
                'اربط حساب Stripe Express مباشرة من إعدادات الدفع دون مفاتيح في .env، أو انتقل تلقائياً للوضع المباشر أو المنصة عند إضافة المفاتيح.',
              badge: 'المدفوعات',
            },
            {
              title: 'التحليلات الحية ومتابعة الزوار الفوريين',
              description:
                'راقب الإيرادات ومعدل الطلبات والمنتجات الأعلى أداءً والزوار النشطين لحظياً من شاشة التحليلات.',
              badge: 'التحليلات',
            },
            {
              title: 'نظام الإشعارات الفورية متعدد القنوات',
              description:
                'استقبل تنبيهات جرس الإدارة الفورية وأرسل الإشعارات عبر البريد و SMS وواتساب وتيليجرام والإشعارات الفورية.',
              badge: 'تنبيهات حية',
            },
            {
              title: 'حملات التسويق وإدارة نقاط التحفيز',
              description:
                'أدر القوائم البريدية، النوافذ المنبثقة، أكواد الخصم، قواعد النقاط، والشارات مباشرة من لوحة التحكم.',
              badge: 'النمو والتسويق',
            },
            {
              title: 'صلاحيات RBAC والمصادقة وسجلات التدقيق',
              description:
                'تحكم بصلاحيات المشرفين والمحررين والعملاء، فرض 2FA، والاحتفاظ بسجلات النشاط والحذف الكاملة.',
              badge: 'الأمان والتدقيق',
            },
            {
              title: 'إدارة المواقع المتعددة الاختيارية',
              description:
                'معطّلة افتراضياً للمواقع الفردية، ويمكن تفعيلها كمركز أو موقع تابع لمراقبة الأسطول وتسجيل الدخول الموحد.',
              badge: 'تعدد المواقع',
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'ابدأ العمل من لوحة التحكم الآن',
          subtitle:
            'سجّل الدخول إلى /admin لتخصيص مظهر موقعك وتجربة المساعد الذكي وربط Stripe Express.',
          variant: 'gradient',
          primaryButton: {
            link: { type: 'custom', url: '/admin', label: 'الانتقال إلى /admin' },
          },
          secondaryButton: {
            link: { type: 'custom', url: '/features', label: 'مميزات الواجهة الأمامية' },
          },
        },
      ],
    },
    // 2. About Us
    {
      title: { en: 'About', ar: 'عن المنصة' },
      slug: 'about',
      layout: [
        {
          blockType: 'pageHeader',
          alternateBgColor: false,
          showBreadcrumbs: true,
          breadcrumbs: [
            { label: 'Home', url: '/' },
            { label: 'About', url: '/about' },
          ],
          badge: 'Architecture Overview',
          alignment: 'start',
          title: 'One Unified Foundation: Storefront + Admin Panel',
          subtitle:
            'Asaas pairs a modern Next.js frontend with an AI-ready Payload CMS v3 backend so developers, editors, and business operators ship faster from day one.',
          primaryButton: {
            link: { type: 'custom', url: '/features', label: 'Frontend Features' },
          },
          secondaryButton: {
            link: { type: 'custom', url: '/admin-features', label: 'Admin Panel Features' },
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: true,
          title: 'Two Sides of Every Asaas App',
          subtitle: 'Inspect what runs for end users vs. what empowers your team in /admin',
          columns: '2',
          variant: 'elevated',
          items: [
            {
              title: 'Frontend Storefront & Customer Experience',
              description:
                'Includes 70+ responsive blocks, live in-page editing, multi-currency products & variants, booking wizard, reviews, gamification, EN/AR RTL, search, SEO, and PWA.',
              badge: 'Frontend',
              link: { type: 'custom', url: '/features', label: 'Explore Frontend Features' },
            },
            {
              title: 'Admin Panel & Operational Command Center',
              description:
                'Includes the AI Copilot + Proposal Review Queue, Media Hub, Bulk Spreadsheet Editor, Stripe Express & multi-gateway payments, live analytics, theme studio, and RBAC.',
              badge: 'Admin Panel',
              link: { type: 'custom', url: '/admin-features', label: 'Explore Admin Features' },
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'Ready to Customize This Site?',
          subtitle: 'Open /admin to edit pages, configure payments, or inspect collections.',
          variant: 'gradient',
          primaryButton: {
            link: { type: 'custom', url: '/admin', label: 'Open Admin Panel' },
          },
          secondaryButton: {
            link: { type: 'custom', url: '/contact', label: 'Contact Us' },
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
            { label: 'عن المنصة', url: '/about' },
          ],
          badge: 'نظرة على البنية المعمارية',
          alignment: 'start',
          title: 'منصة موحدة: واجهة أمامية متكاملة + لوحة تحكم ذكية',
          subtitle:
            'يجمع أساس بين واجهة Next.js الحديثة ونظام Payload CMS v3 المدعوم بالذكاء الاصطناعي لتسريع الإطلاق للمطورين والمحررين وأصحاب المشاريع.',
          primaryButton: {
            link: { type: 'custom', url: '/features', label: 'مميزات الواجهة الأمامية' },
          },
          secondaryButton: {
            link: { type: 'custom', url: '/admin-features', label: 'مميزات لوحة التحكم' },
          },
        },
        {
          blockType: 'featureCardsGrid',
          alternateBgColor: true,
          title: 'ركيزتا كل تطبيق مبني بأساس',
          subtitle: 'استعرض ما يحصل عليه المستخدمون على الواجهة وما يملكه فريقك داخل /admin',
          columns: '2',
          variant: 'elevated',
          items: [
            {
              title: 'الواجهة الأمامية وتجربة العملاء',
              description:
                'أكثر من 70 كتلة متجاوبة، تحرير مباشر فوق الصفحة، متجر متعدد العملات، معالج حجوزات، تقييمات، نقاط ولاء، دعم العربية RTL، بحث، SEO و PWA.',
              badge: 'الواجهة الأمامية',
              link: { type: 'custom', url: '/features', label: 'استكشف مميزات الواجهة' },
            },
            {
              title: 'لوحة التحكم ومركز إدارة العمليات',
              description:
                'تضم المساعد الذكي وقائمة مراجعة المقترحات، مركز الوسائط، محرر الجداول الجماعي، Stripe Express وبوابات الدفع، التحليلات الحية، واستوديو المظهر.',
              badge: 'لوحة التحكم',
              link: { type: 'custom', url: '/admin-features', label: 'استكشف مميزات لوحة التحكم' },
            },
          ],
        },
        {
          blockType: 'ctaBanner',
          title: 'جاهز لتخصيص موقعك الآن؟',
          subtitle: 'انتقل إلى /admin لتعديل الصفحات وإعداد المدفوعات واستعراض المجموعات.',
          variant: 'gradient',
          primaryButton: {
            link: { type: 'custom', url: '/admin', label: 'افتح لوحة التحكم' },
          },
          secondaryButton: {
            link: { type: 'custom', url: '/contact', label: 'اتصل بنا' },
          },
        },
      ],
    },
    // 3. Contact Us
    {
      title: { en: 'Contact', ar: 'اتصل بنا' },
      slug: 'contact',
      layout: [
        {
          blockType: 'contactBlock',
          title: 'Get In Touch',
          subtitle: 'Our team is ready to assist you with any inquiries or custom development.',
        },
      ],
      layoutAr: [
        {
          blockType: 'contactBlock',
          title: 'تواصل معنا',
          subtitle: 'فريقنا مستعد لمساعدتك في أي استفسارات أو تطوير مخصص.',
        },
      ],
    },
    // 4. Account Dashboard
    {
      title: { en: 'My Account', ar: 'حسابي' },
      slug: 'my-account',
      layout: [
        {
          blockType: 'account',
          showOrders: true,
          ordersLink: { type: 'custom', url: '/my-orders' },
          showBookings: true,
          bookingsLink: { type: 'custom', url: '/my-bookings' },
          showFavourites: true,
          favouritesLink: { type: 'custom', url: '/my-favourites' },
          showSecurity: true,
        },
      ],
      layoutAr: [
        {
          blockType: 'account',
          showOrders: true,
          ordersLink: { type: 'custom', url: '/my-orders' },
          showBookings: true,
          bookingsLink: { type: 'custom', url: '/my-bookings' },
          showFavourites: true,
          favouritesLink: { type: 'custom', url: '/my-favourites' },
          showSecurity: true,
        },
      ],
    },
    // 5. User Profile (Private)
    {
      title: { en: 'My Profile', ar: 'ملفي الشخصي' },
      slug: 'my-profile',
      layout: [
        {
          blockType: 'profile',
          showBadges: true,
          showActivity: true,
        },
      ],
      layoutAr: [
        {
          blockType: 'profile',
          showBadges: true,
          showActivity: true,
        },
      ],
    },
    // 6. Checkout
    {
      title: { en: 'Checkout', ar: 'الدفع' },
      slug: 'checkout',
      layout: [
        {
          blockType: 'checkout',
          title: 'Checkout',
        },
      ],
      layoutAr: [
        {
          blockType: 'checkout',
          title: 'صفحة إتمام الطلب',
        },
      ],
    },
    // 7. Shopping Cart
    {
      title: { en: 'Shopping Cart', ar: 'سلة التسوق' },
      slug: 'cart',
      layout: [
        {
          blockType: 'cart',
          title: 'Your Shopping Cart',
        },
      ],
      layoutAr: [
        {
          blockType: 'cart',
          title: 'سلة التسوق الخاصة بك',
        },
      ],
    },
    // 8. Login
    {
      title: { en: 'Login', ar: 'تسجيل الدخول' },
      slug: 'login',
      layout: [
        {
          blockType: 'login',
          title: 'Welcome Back',
          showForgotPassword: true,
        },
      ],
      layoutAr: [
        {
          blockType: 'login',
          title: 'مرحباً بعودتك',
          showForgotPassword: true,
        },
      ],
    },
    // 9. Register
    {
      title: { en: 'Register', ar: 'إنشاء حساب' },
      slug: 'register',
      layout: [
        {
          blockType: 'register',
          title: 'Create Your Account',
        },
      ],
      layoutAr: [
        {
          blockType: 'register',
          title: 'أنشئ حسابك الجديد',
        },
      ],
    },
    // 10. Forgot Password
    {
      title: { en: 'Forgot Password', ar: 'نسيت كلمة المرور' },
      slug: 'forgot-password',
      layout: [
        {
          blockType: 'forgot-password',
          title: 'Reset Your Password',
        },
      ],
      layoutAr: [
        {
          blockType: 'forgot-password',
          title: 'استعادة كلمة المرور',
        },
      ],
    },
    // 11. Password Reset
    {
      title: { en: 'Reset Password', ar: 'إعادة تعيين كلمة المرور' },
      slug: 'password-reset',
      layout: [
        {
          blockType: 'reset-password',
          title: 'Set a New Password',
        },
      ],
      layoutAr: [
        {
          blockType: 'reset-password',
          title: 'تعيين كلمة مرور جديدة',
        },
      ],
    },
    // 11b. Two-Factor Verification Challenge
    {
      title: { en: 'Two-Factor Verification', ar: 'التحقق بخطوتين' },
      slug: 'two-factor',
      layout: [
        {
          blockType: 'two-factor',
          title: 'Two-Factor Authentication',
          subtitle: 'Verify your sign-in using an authenticator app or a recovery backup code.',
          verifyButtonLabel: 'Verify & Continue',
          variant: 'centered',
        },
      ],
      layoutAr: [
        {
          blockType: 'two-factor',
          title: 'المصادقة الثنائية',
          subtitle: 'تحقق من تسجيل دخولك عبر تطبيق المصادقة أو رمز استرداد احتياطي.',
          verifyButtonLabel: 'تحقق وتابع',
          variant: 'centered',
        },
      ],
    },
    // 11c. Two-Factor Authenticator Setup
    {
      title: { en: 'Set Up Two-Factor Authentication', ar: 'إعداد المصادقة الثنائية' },
      slug: 'two-factor/setup',
      layout: [
        {
          blockType: 'two-factor-setup',
          title: 'Set Up Authenticator App',
          subtitle:
            'Protect your account by connecting an authenticator app such as Google Authenticator or 1Password.',
          continueButtonLabel: 'Continue',
          variant: 'centered',
          showBackupCodesWarning: true,
        },
      ],
      layoutAr: [
        {
          blockType: 'two-factor-setup',
          title: 'إعداد تطبيق المصادقة',
          subtitle: 'احمِ حسابك بربط تطبيق مصادقة مثل Google Authenticator أو 1Password.',
          continueButtonLabel: 'متابعة',
          variant: 'centered',
          showBackupCodesWarning: true,
        },
      ],
    },
    // 12. Blog / Posts Feed
    {
      title: { en: 'Blog', ar: 'المدونة' },
      slug: 'posts',
      layout: [
        {
          blockType: 'postsList',
          title: 'Latest Articles',
          subtitle: 'Insights, stories and updates from our team',
          postsPerPage: 9,
          layout: 'grid',
          showSearch: true,
          showCategories: true,
          showAuthor: true,
          showReadingTime: true,
        },
      ],
      layoutAr: [
        {
          blockType: 'postsList',
          title: 'أحدث المقالات',
          subtitle: 'رؤى وقصص وتحديثات من فريقنا المتخصص',
          postsPerPage: 9,
          layout: 'grid',
          showSearch: true,
          showCategories: true,
          showAuthor: true,
          showReadingTime: true,
        },
      ],
    },
    // 13. Products Catalog / Shop
    {
      title: { en: 'Shop', ar: 'المتجر' },
      slug: 'products',
      layout: [
        {
          blockType: 'productsList',
          title: 'Our Products',
          subtitle: 'Discover our full catalog of premium products',
          productsPerPage: 12,
          layout: 'grid',
          gridColumns: '3',
          showFilters: true,
          showSearch: true,
          showSorting: true,
          showRatings: true,
          showAddToCart: true,
        },
      ],
      layoutAr: [
        {
          blockType: 'productsList',
          title: 'منتجاتنا المميزة',
          subtitle: 'اكتشف مجموعتنا الكاملة من المنتجات المختارة بعناية',
          productsPerPage: 12,
          layout: 'grid',
          gridColumns: '3',
          showFilters: true,
          showSearch: true,
          showSorting: true,
          showRatings: true,
          showAddToCart: true,
        },
      ],
    },
    // 14. Services Catalog
    {
      title: { en: 'Services', ar: 'الخدمات' },
      slug: 'services',
      layout: [
        {
          blockType: 'servicesList',
          title: 'Our Services',
          subtitle: 'Book an appointment with our experienced specialists',
          layout: 'cards',
          showBookingButton: true,
          showDuration: true,
          showPrice: true,
          showRatings: true,
        },
      ],
      layoutAr: [
        {
          blockType: 'servicesList',
          title: 'خدماتنا',
          subtitle: 'احجز موعداً مع متخصصينا واستمتع بأفضل تجربة',
          layout: 'cards',
          showBookingButton: true,
          showDuration: true,
          showPrice: true,
          showRatings: true,
        },
      ],
    },
    // 15. Booking Wizard Page
    {
      title: { en: 'Book an Appointment', ar: 'احجز موعداً' },
      slug: 'booking',
      layout: [
        {
          blockType: 'booking-wizard',
          heading: 'Schedule Your Visit',
          subheading: "Choose a service, pick your time, and we'll take care of the rest",
          allowResourceSelection: true,
        },
      ],
      layoutAr: [
        {
          blockType: 'booking-wizard',
          heading: 'حدد موعد زيارتك',
          subheading: 'اختر الخدمة المناسبة، حدد الوقت المناسب، وسنتولى الباقي',
          allowResourceSelection: true,
        },
      ],
    },
    // 16. Search Results
    {
      title: { en: 'Search', ar: 'البحث' },
      slug: 'search',
      layout: [
        {
          blockType: 'searchResults',
          title: 'Search Results',
          placeholder: 'Search for products, services, posts, or pages...',
          searchIn: ['posts', 'products', 'services', 'pages'],
          resultsPerPage: 10,
          emptyStateText: 'No results found. Try a different search term.',
        },
      ],
      layoutAr: [
        {
          blockType: 'searchResults',
          title: 'نتائج البحث',
          placeholder: 'ابحث عن منتجات، خدمات، منشورات، أو صفحات...',
          searchIn: ['posts', 'products', 'services', 'pages'],
          resultsPerPage: 10,
          emptyStateText: 'لا توجد نتائج مطابقة. جرب كلمة بحث أخرى.',
        },
      ],
    },
    // 17. Order & Booking Confirmation
    {
      title: { en: 'Order Confirmation', ar: 'تأكيد الطلب والحجز' },
      slug: 'order-confirmation',
      layout: [
        {
          blockType: 'orderConfirmation',
          title: 'Order Confirmed! 🎉',
          subtitle: 'Thank you. Your order details have been confirmed and sent to your email.',
          failTitle: 'Transaction Failed',
          failMessage: 'There was a problem processing your request. Please try again.',
          servicesSlug: 'services',
          homeSlug: '/',
          bookingsSlug: 'my-bookings',
          ordersSlug: 'my-orders',
        },
      ],
      layoutAr: [
        {
          blockType: 'orderConfirmation',
          title: 'تم تأكيد طلبك بنجاح! 🎉',
          subtitle: 'شكراً لك. تم تأكيد تفاصيل طلبك وإرسال إشعار كامل إلى بريدك الإلكتروني.',
          failTitle: 'فشلت المعاملة',
          failMessage: 'حدثت مشكلة أثناء المعالجة. يرجى إعادة المحاولة أو التواصل مع الدعم الفني.',
          servicesSlug: 'services',
          homeSlug: '/',
          bookingsSlug: 'my-bookings',
          ordersSlug: 'my-orders',
        },
      ],
    },
    // 19. Orders History
    {
      title: { en: 'Order History', ar: 'سجل الطلبات' },
      slug: 'my-orders',
      layout: [
        {
          blockType: 'orderHistory',
          title: 'My Order History',
          subtitle: 'View and manage your previous product purchases, shipments, and orders.',
          itemsPerPage: 5,
          showSearchAndFilters: true,
          allowClaimGuestOrders: true,
        },
      ],
      layoutAr: [
        {
          blockType: 'orderHistory',
          title: 'سجل طلباتي',
          subtitle: 'عرض ومتابعة كافة المشتريات والطلبات السابقة وإدارتها بسهولة.',
          itemsPerPage: 5,
          showSearchAndFilters: true,
          allowClaimGuestOrders: true,
        },
      ],
    },
    // 20. Order Detail
    {
      title: { en: 'Order Details', ar: 'تفاصيل الطلب' },
      slug: 'my-order-detail',
      layout: [
        {
          blockType: 'orderDetail',
          title: 'Order Details',
          subtitle: 'View complete item breakdown, delivery tracking, and invoice.',
          ordersSlug: 'my-orders',
          supportSlug: 'contact',
        },
      ],
      layoutAr: [
        {
          blockType: 'orderDetail',
          title: 'تفاصيل الطلب',
          subtitle: 'عرض تفاصيل المنتجات المشتراة، تتبع الشحنة، والفاتورة.',
          ordersSlug: 'my-orders',
          supportSlug: 'contact',
        },
      ],
    },
    // 21. Favourites / Wishlist
    {
      title: { en: 'My Favourites', ar: 'المفضلة' },
      slug: 'my-favourites',
      layout: [
        {
          blockType: 'favouriteProducts',
          title: 'My Saved Favourites',
          subtitle: 'Products and items you have bookmarked for later.',
          itemsPerPage: 8,
        },
      ],
      layoutAr: [
        {
          blockType: 'favouriteProducts',
          title: 'قائمتي المفضلة',
          subtitle: 'المنتجات والعناصر التي قمت بحفظها للرجوع إليها لاحقاً.',
          itemsPerPage: 8,
        },
      ],
    },
    // 22. Bookings History
    {
      title: { en: 'My Bookings', ar: 'سجل الحجوزات' },
      slug: 'my-bookings',
      layout: [
        {
          blockType: 'bookingHistory',
          title: 'My Appointments',
          subtitle: 'View and manage your upcoming and past bookings.',
          servicesSlug: 'services',
          bookingSlug: 'booking',
        },
      ],
      layoutAr: [
        {
          blockType: 'bookingHistory',
          title: 'سجل حجوزاتي',
          subtitle: 'عرض ومتابعة مواعيدك القادمة والسابقة وإدارتها بكل سهولة.',
          servicesSlug: 'services',
          bookingSlug: 'booking',
        },
      ],
    },
    // 23. Booking Detail
    {
      title: { en: 'Booking Details', ar: 'تفاصيل الحجز' },
      slug: 'my-booking-detail',
      layout: [
        {
          blockType: 'bookingDetail',
          title: 'Booking Details',
          subtitle: 'Review your appointment schedule, specialist, and venue information.',
          bookingsSlug: 'my-bookings',
          bookingSlug: 'booking',
        },
      ],
      layoutAr: [
        {
          blockType: 'bookingDetail',
          title: 'تفاصيل الموعد',
          subtitle: 'مراجعة موعد الحجز، الأخصائي، ومعلومات الموقع.',
          bookingsSlug: 'my-bookings',
          bookingSlug: 'booking',
        },
      ],
    },
    // 24. Frequently Asked Questions (FAQ)
    {
      title: { en: 'Frequently Asked Questions', ar: 'الأسئلة الشائعة' },
      slug: 'faq',
      layout: [
        {
          blockType: 'faq',
          title: 'Frequently Asked Questions',
          subtitle:
            'Find fast answers to common questions about orders, payments, and appointments.',
        },
      ],
      layoutAr: [
        {
          blockType: 'faq',
          title: 'الأسئلة الشائعة',
          subtitle: 'إجابات على الأسئلة الأكثر شيوعاً حول الطلبات، الدفع، والمواعيد.',
        },
      ],
    },
    // 25. Terms of Service
    {
      title: { en: 'Terms of Service', ar: 'شروط الخدمة' },
      slug: 'terms',
      layout: [
        {
          blockType: 'richTextEditor',
          content: createSimpleLexical(
            'Welcome to Asaas. By using our website and services, you agree to comply with and be bound by the following terms and conditions of use. Please review them carefully before proceeding with any purchases or bookings.',
            'ltr',
          ),
        },
      ],
      layoutAr: [
        {
          blockType: 'richTextEditor',
          content: createSimpleLexical(
            'مرحباً بكم في أساس. باستخدامكم لموقعنا وخدماتنا، فإنكم توافقون على الالتزام بالشروط والأحكام التالية. يرجى مراجعتها بعناية قبل إجراء أي عمليات شراء أو حجز.',
            'rtl',
          ),
        },
      ],
    },
    // 26. Privacy Policy
    {
      title: { en: 'Privacy Policy', ar: 'سياسة الخصوصية' },
      slug: 'privacy',
      layout: [
        {
          blockType: 'richTextEditor',
          content: createSimpleLexical(
            'Your privacy is critically important to us. This Privacy Policy document outlines the types of personal information that is received and collected by Asaas and how it is protected, utilized, and kept secure.',
            'ltr',
          ),
        },
      ],
      layoutAr: [
        {
          blockType: 'richTextEditor',
          content: createSimpleLexical(
            'خصوصيتكم ذات أهمية بالغة بالنسبة لنا. توضح وثيقة سياسة الخصوصية هذه أنواع المعلومات الشخصية التي يتم جمعها بواسطة أساس وكيفية حمايتها واستخدامها بأمان.',
            'rtl',
          ),
        },
      ],
    },
    // 27. Submit Testimonial
    {
      title: { en: 'Leave a Testimonial', ar: 'شاركنا رأيك وتجربتك' },
      slug: 'submit-testimonial',
      layout: [
        {
          blockType: 'submitTestimonial',
        },
      ],
      layoutAr: [
        {
          blockType: 'submitTestimonial',
        },
      ],
    },
    // 28. Account - Orders Sub-page
    {
      title: { en: 'Order & Booking History', ar: 'سجل الطلبات والحجوزات' },
      slug: 'my-account/orders',
      layout: [
        {
          blockType: 'orderList',
          enableEcommerce: true,
          enableBookings: true,
        },
      ],
      layoutAr: [
        {
          blockType: 'orderList',
          enableEcommerce: true,
          enableBookings: true,
        },
      ],
    },
    // 29. Account - Addresses Sub-page
    {
      title: { en: 'Saved Addresses', ar: 'العناوين المحفوظة' },
      slug: 'my-account/addresses',
      layout: [
        {
          blockType: 'addressList',
        },
      ],
      layoutAr: [
        {
          blockType: 'addressList',
        },
      ],
    },
    // 30. Account - Notifications Sub-page
    {
      title: { en: 'Notifications & Alerts', ar: 'الإشعارات والتنبيهات' },
      slug: 'my-account/notifications',
      layout: [
        {
          blockType: 'notificationsList',
        },
      ],
      layoutAr: [
        {
          blockType: 'notificationsList',
        },
      ],
    },
    // 30b. Account - Security & Two-Factor Auth Sub-page
    {
      title: { en: 'Security & Two-Factor Auth', ar: 'الأمان والمصادقة الثنائية' },
      slug: 'my-account/security',
      layout: [
        {
          blockType: 'accountSecurity',
          title: 'Security & Two-Factor Auth',
          description: 'Manage authenticator app two-factor authentication and backup codes.',
          enableButtonLabel: 'Enable Authenticator App',
          showBackToAccount: true,
          allowBackupCodeRegeneration: true,
        },
      ],
      layoutAr: [
        {
          blockType: 'accountSecurity',
          title: 'الأمان والمصادقة الثنائية',
          description: 'إدارة المصادقة الثنائية عبر تطبيق المصادقة ورموز الاسترداد.',
          enableButtonLabel: 'تفعيل تطبيق المصادقة',
          showBackToAccount: true,
          allowBackupCodeRegeneration: true,
        },
      ],
    },
    // 30c. Account - My Reviews Sub-page
    {
      title: { en: 'My Reviews', ar: 'تقييماتي' },
      slug: 'my-account/reviews',
      layout: [
        {
          blockType: 'reviewsList',
          title: 'My Reviews',
          subtitle: 'View and manage the reviews and ratings you have submitted.',
          showStats: true,
          showTargetLinks: true,
          allowDelete: true,
        },
      ],
      layoutAr: [
        {
          blockType: 'reviewsList',
          title: 'تقييماتي ومراجعاتي',
          subtitle: 'عرض وإدارة التقييمات والمراجعات التي قمت بإرسالها.',
          showStats: true,
          showTargetLinks: true,
          allowDelete: true,
        },
      ],
    },
    // 31. Account - Bookings Sub-page
    {
      title: { en: 'My Bookings', ar: 'حجوزاتي' },
      slug: 'my-account/bookings',
      layout: [
        {
          blockType: 'bookingsList',
        },
      ],
      layoutAr: [
        {
          blockType: 'bookingsList',
        },
      ],
    },
    // 32. Account - Favourites Sub-page
    {
      title: { en: 'My Favourites', ar: 'المفضلة' },
      slug: 'my-account/favourites',
      layout: [
        {
          blockType: 'favouritesList',
          layout: 'grid',
          columns: '3',
        },
      ],
      layoutAr: [
        {
          blockType: 'favouritesList',
          layout: 'grid',
          columns: '3',
        },
      ],
    },
    // 32b. Newsletter Unsubscribe
    {
      title: { en: 'Newsletter Unsubscribe', ar: 'إلغاء الاشتراك في النشرة البريدية' },
      slug: 'newsletter/unsubscribe',
      layout: [
        {
          blockType: 'newsletterUnsubscribe',
          title: 'Newsletter Unsubscribe & Preferences',
          subtitle:
            'To unsubscribe from a specific newsletter list or update your categories, open the unsubscribe link included at the bottom of any newsletter email you received.',
          manageNotificationsLabel: 'Manage Notification Preferences',
          contactSupportLabel: 'Contact Support',
        },
      ],
      layoutAr: [
        {
          blockType: 'newsletterUnsubscribe',
          title: 'إلغاء الاشتراك وتفضيلات النشرة البريدية',
          subtitle:
            'لإلغاء الاشتراك من قائمة بريدية محددة أو تعديل الفئات المشترك بها، يرجى استخدام رابط إلغاء الاشتراك المرفق أسفل أي رسالة بريد إلكتروني تصلك من النشرة.',
          manageNotificationsLabel: 'إدارة تفضيلات الإشعارات',
          contactSupportLabel: 'التواصل مع الدعم',
        },
      ],
    },
    // 33. Not Found
    {
      title: { en: 'Not Found', ar: 'الصفحة غير موجودة' },
      slug: '404',
      layout: [
        {
          blockType: 'notFound',
          title: 'Page Not Found',
          subtitle: 'The page you are looking for does not exist.',
          buttonLabel: 'Go Home',
          buttonLink: '/',
        },
      ],
      layoutAr: [
        {
          blockType: 'notFound',
          title: 'الصفحة غير موجودة',
          subtitle: 'الصفحة التي تبحث عنها غير موجودة.',
          buttonLabel: 'الصفحة الرئيسية',
          buttonLink: '/',
        },
      ],
    },
    // 34. Offline
    {
      title: { en: 'Offline', ar: 'غير متصل' },
      slug: 'offline',
      layout: [
        {
          blockType: 'offline',
          title: 'You Are Offline',
          subtitle: 'Check your connection and try again.',
          buttonLabel: 'Try Again',
        },
      ],
      layoutAr: [
        {
          blockType: 'offline',
          title: 'أنت غير متصل بالإنترنت',
          subtitle: 'تحقق من اتصالك وحاول مجدداً.',
          buttonLabel: 'حاول مجدداً',
        },
      ],
    },
  ]

  // ── 1. Non-destructive Page Creation / Updates ──────────────────────────────
  for (const page of defaultPages) {
    try {
      const existing = await payload.find({
        collection: 'pages',
        where: {
          slug: {
            equals: page.slug,
          },
        },
        limit: 1,
        overrideAccess: true,
      })

      if (existing.docs.length > 0) {
        const existingDoc = existing.docs[0]
        const hasLayout = Array.isArray(existingDoc.layout) && existingDoc.layout.length > 0

        if (hasLayout && !shouldOverride) {
          skipped.push(`Page: /${page.slug}`)
        } else {
          await payload.update({
            collection: 'pages',
            id: existingDoc.id,
            data: {
              layout: page.layout as any,
            },
            locale: 'en',
            overrideAccess: true,
          })

          if (page.title.ar) {
            await payload.update({
              collection: 'pages',
              id: existingDoc.id,
              data: {
                layout: (page.layoutAr || page.layout) as any,
              },
              locale: 'ar',
              overrideAccess: true,
            })
          }

          created.push(`Page (${hasLayout ? 'overwritten' : 'populated layout'}): /${page.slug}`)
          log(`  ✓ Updated page layout: /${page.slug}`)
        }
      } else {
        const enDoc = await payload.create({
          collection: 'pages',
          data: {
            title: page.title.en,
            slug: page.slug,
            _status: 'published',
            publishedAt: new Date().toISOString(),
            layout: page.layout as any,
          },
          locale: 'en',
          overrideAccess: true,
        })

        if (page.title.ar) {
          await payload.update({
            collection: 'pages',
            id: enDoc.id,
            data: {
              title: page.title.ar,
              layout: (page.layoutAr || page.layout) as any,
            },
            locale: 'ar',
            overrideAccess: true,
          })
        }

        created.push(`Page: /${page.slug}`)
        log(`  + Created page: /${page.slug}`)
      }
    } catch (err: any) {
      errors.push(`Page /${page.slug}: ${err.message || String(err)}`)
      log(`  ❌ Error on /${page.slug}: ${err.message || String(err)}`)
    }
  }

  // ── 2. Settings Global: Ensure All Page Slugs Match ──────────────────────────
  try {
    const slugDefaults = {
      homeSlug: 'home',
      cartSlug: 'cart',
      checkoutSlug: 'checkout',
      loginSlug: 'login',
      registerSlug: 'register',
      accountSlug: 'my-account',
      profileSlug: 'my-profile',
      ordersSlug: 'orders',
      orderDetailSlug: 'my-order-detail',
      favouritesSlug: 'favourites',
      bookingSlug: 'booking',
      bookingsSlug: 'bookings',
      bookingDetailSlug: 'my-booking-detail',
      searchSlug: 'search',
      postsSlug: 'posts',
      productsSlug: 'products',
      servicesSlug: 'services',
      forgotPasswordSlug: 'forgot-password',
      passwordResetSlug: 'password-reset',
      twoFactorSlug: 'two-factor',
      twoFactorSetupSlug: 'two-factor/setup',
      addressesSlug: 'addresses',
      notificationsSlug: 'notifications',
      securitySlug: 'security',
      reviewsSlug: 'reviews',
      orderConfirmationSlug: 'order-confirmation',
      contactSlug: 'contact',
      faqSlug: 'faq',
      termsSlug: 'terms',
      privacySlug: 'privacy',
      submitTestimonialSlug: 'submit-testimonial',
      newsletterUnsubscribeSlug: 'newsletter/unsubscribe',
      publicProfileSlug: 'u',
      notFoundSlug: '404',
      offlineSlug: 'offline',
    }

    const settings = await payload.findGlobal({
      slug: 'settings',
      overrideAccess: true,
    })

    const currencyDefaults = {
      defaultCountry: 'united_kingdom',
      timezone: 'Europe/London',
      defaultCurrency: 'GBP',
      supportedCurrencies: ['GBP'],
      currencies: ['gbp'],
      currencyConversionMode: 'manual',
      roundingMode: 'roundTo99',
      staticRates: [{ currency: 'GBP', rate: 1.0 }],
    }

    if (!settings?.siteName && !settings?.defaultCurrency) {
      await payload.updateGlobal({
        slug: 'settings',
        data: {
          siteName: 'Asaas Foundation',
          siteDescription:
            'Production-ready multilingual CMS platform built on Payload and Next.js',
          ...currencyDefaults,
          ...slugDefaults,
        } as any,
        overrideAccess: true,
      })
      created.push('Global: settings (site details, currencies & page slugs)')
      log('  + Initialized settings global with default currencies and page slugs')
    } else if (shouldOverride) {
      await payload.updateGlobal({
        slug: 'settings',
        data: {
          ...currencyDefaults,
          ...slugDefaults,
        } as any,
        overrideAccess: true,
      })
      created.push('Global: settings (overwritten currencies & page slugs)')
      log('  ✓ Overwrote settings global currencies and page slugs')
    } else {
      const missingSlugs: Record<string, string> = {}
      for (const [key, value] of Object.entries(slugDefaults)) {
        const current = (settings as any)?.[key]
        if (current == null || String(current).trim() === '') {
          missingSlugs[key] = value
        }
      }
      if (Object.keys(missingSlugs).length > 0) {
        await payload.updateGlobal({
          slug: 'settings',
          data: missingSlugs as any,
          overrideAccess: true,
        })
        created.push(`Global: settings (${Object.keys(missingSlugs).length} missing slugs added)`)
        log('  + Added missing page slugs in settings global without overwriting existing data')
      } else {
        skipped.push('Global: settings')
      }
    }
  } catch (err: any) {
    errors.push(`Global settings: ${err.message || String(err)}`)
  }

  // ── 3. Header Global: Ensure Bilingual Navigation Links & Currency Switcher ─
  try {
    const header = await payload.findGlobal({
      slug: 'header',
      overrideAccess: true,
    })

    const headerDefaults = {
      showCurrency: true,
      showLanguage: true,
      showCart: true,
    }

    if (!header?.navItems || (Array.isArray(header.navItems) && header.navItems.length === 0)) {
      await payload.updateGlobal({
        slug: 'header',
        data: {
          ...headerDefaults,
          navItems: [
            { link: { type: 'custom', url: '/', label: 'Home' } },
            { link: { type: 'custom', url: '/features', label: 'Frontend Features' } },
            { link: { type: 'custom', url: '/admin-features', label: 'Admin Features' } },
            { link: { type: 'custom', url: '/products', label: 'Shop' } },
            { link: { type: 'custom', url: '/services', label: 'Services' } },
            { link: { type: 'custom', url: '/posts', label: 'Blog' } },
            { link: { type: 'custom', url: '/about', label: 'About' } },
            { link: { type: 'custom', url: '/contact', label: 'Contact' } },
          ],
        } as any,
        locale: 'en',
        overrideAccess: true,
      })

      await payload.updateGlobal({
        slug: 'header',
        data: {
          ...headerDefaults,
          navItems: [
            { link: { type: 'custom', url: '/', label: 'الرئيسية' } },
            { link: { type: 'custom', url: '/features', label: 'مميزات الواجهة' } },
            { link: { type: 'custom', url: '/admin-features', label: 'مميزات لوحة التحكم' } },
            { link: { type: 'custom', url: '/products', label: 'المتجر' } },
            { link: { type: 'custom', url: '/services', label: 'الخدمات' } },
            { link: { type: 'custom', url: '/posts', label: 'المدونة' } },
            { link: { type: 'custom', url: '/about', label: 'عن المنصة' } },
            { link: { type: 'custom', url: '/contact', label: 'اتصل بنا' } },
          ],
        } as any,
        locale: 'ar',
        overrideAccess: true,
      })

      created.push('Global: header (bilingual nav items & currency switcher)')
      log('  + Configured header global bilingual navigation and currency switcher')
    } else if (shouldOverride) {
      await payload.updateGlobal({
        slug: 'header',
        data: headerDefaults as any,
        overrideAccess: true,
      })
      created.push('Global: header (currency switcher enabled)')
      log('  ✓ Updated header global settings')
    } else {
      skipped.push('Global: header')
    }
  } catch (err: any) {
    errors.push(`Global header: ${err.message || String(err)}`)
  }

  //  Seed Default Page Templates (single canonical template per collection: posts, products, services, users)
  try {
    const tplResult = await seedDefaultPageTemplates(payload, {
      override: shouldOverride,
      silent: options.silent,
    })
    created.push(...tplResult.created)
    skipped.push(...tplResult.skipped)
    errors.push(...tplResult.errors)
  } catch {
    // page-templates optional seeding
  }

  const message = `Pages seeding complete: ${created.length} created/updated, ${skipped.length} existing skipped, ${errors.length} errors.`
  log(`\n🎉 ${message}\n`)

  return {
    success: errors.length === 0,
    created,
    skipped,
    errors,
    message,
  }
}

export default seedPages
