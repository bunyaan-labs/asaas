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
          badge: 'Next-Generation Full-Stack Platform',
          title: 'Build, Scale, and Launch with',
          titleHighlight: 'Asaas Foundation',
          subtitle:
            'The enterprise-grade multilingual template powered by Payload CMS v3, Next.js App Router, and Tailwind CSS.',
          primaryButton: {
            link: {
              type: 'custom',
              url: '/services',
              label: 'Explore Services',
            },
          },
          secondaryButton: {
            link: {
              type: 'custom',
              url: '/contact',
              label: 'Contact Us',
            },
          },
          showTrustProof: true,
          ratingScore: '4.9/5',
          trustText: 'Trusted by innovative teams worldwide',
        },
        {
          blockType: 'featureCardsGrid',
          title: 'Platform Capabilities',
          subtitle: 'Explore the full spectrum of built-in modern web architecture',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              title: 'eCommerce Engine',
              description:
                'Multi-gateway checkout, product variants, and dynamic delivery computation.',
              badge: 'eCommerce',
            },
            {
              title: 'Appointment Reservations',
              description: 'Multi-step booking wizard with calendar and staff scheduling.',
              badge: 'Reservations',
            },
            {
              title: 'Marketing & Gamification',
              description: 'Reward points, badges, newsletter sequences, and conversion popups.',
              badge: 'Marketing',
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
          title: 'Ready to launch your project?',
          subtitle: 'Deploy your next full-stack platform with zero friction.',
          variant: 'gradient',
          primaryButton: {
            link: {
              type: 'custom',
              url: '/contact',
              label: 'Contact Us',
            },
          },
        },
      ],
      layoutAr: [
        {
          blockType: 'heroSplit',
          badge: 'منصة الجيل القادم المتكاملة',
          title: 'ابنِ، طوّر، وانطلق مع',
          titleHighlight: 'أساس فاوندشن',
          subtitle:
            'القالب الشامل متعدد اللغات والمهيأ للشركات والمدعوم بنظام Payload CMS v3 و Next.js App Router و Tailwind CSS.',
          primaryButton: {
            link: {
              type: 'custom',
              url: '/services',
              label: 'استكشف الخدمات',
            },
          },
          secondaryButton: {
            link: {
              type: 'custom',
              url: '/contact',
              label: 'اتصل بنا',
            },
          },
          showTrustProof: true,
          ratingScore: '4.9/5',
          trustText: 'موثوق به من فرق عمل رائدة حول العالم',
        },
        {
          blockType: 'featureCardsGrid',
          title: 'إمكانيات المنصة',
          subtitle: 'استكشف المجموعة الكاملة من ميزات الويب الحديثة المضمنة',
          columns: '3',
          variant: 'elevated',
          items: [
            {
              title: 'محرك التجارة الإلكترونية',
              description:
                'دفع متعدد البوابات، خيارات المنتجات المتعددة، وحساب التوصيل الديناميكي.',
              badge: 'التجارة الإلكترونية',
            },
            {
              title: 'حجز المواعيد',
              description: 'معالج حجز متعدد الخطوات مع تقويم وجدولة الموظفين.',
              badge: 'الحجوزات',
            },
            {
              title: 'التسويق والتحفيز',
              description: 'نقاط مكافآت، شارات، نشرات بريدية، ونوافذ منبثقة للتحويل.',
              badge: 'التسويق',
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
          title: 'جاهز لإطلاق مشروعك؟',
          subtitle: 'انشر منصتك المتكاملة التالية بسهولة تامة.',
          variant: 'gradient',
          primaryButton: {
            link: {
              type: 'custom',
              url: '/contact',
              label: 'اتصل بنا',
            },
          },
        },
      ],
    },
    // 2. About Us
    {
      title: { en: 'About Us', ar: 'من نحن' },
      slug: 'about',
      layout: [
        {
          blockType: 'imageText',
          title: 'Empowering Digital Transformation',
          description:
            'Asaas provides an enterprise-grade, modular foundation for content, commerce, and community.',
          layout: 'imageRight',
        },
        {
          blockType: 'logoCards',
          title: 'Trusted by Industry Leaders',
          logos: [],
        },
      ],
      layoutAr: [
        {
          blockType: 'imageText',
          title: 'تمكين التحول الرقمي',
          description:
            'يوفر أساس قاعدة قوية ومتكاملة للمحتوى والتجارة والمجتمع على مستوى المؤسسات.',
          layout: 'imageRight',
        },
        {
          blockType: 'logoCards',
          title: 'موثوق به من قادة الصناعة',
          logos: [],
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
      title: { en: 'Account', ar: 'حسابي' },
      slug: 'account',
      layout: [
        {
          blockType: 'account',
          showOrders: true,
          ordersLink: { type: 'custom', url: '/orders' },
          showBookings: true,
          bookingsLink: { type: 'custom', url: '/bookings' },
          showFavourites: true,
          favouritesLink: { type: 'custom', url: '/favourites' },
          showSecurity: true,
        },
      ],
      layoutAr: [
        {
          blockType: 'account',
          showOrders: true,
          ordersLink: { type: 'custom', url: '/orders' },
          showBookings: true,
          bookingsLink: { type: 'custom', url: '/bookings' },
          showFavourites: true,
          favouritesLink: { type: 'custom', url: '/favourites' },
          showSecurity: true,
        },
      ],
    },
    // 5. User Profile
    {
      title: { en: 'Profile', ar: 'الملف الشخصي' },
      slug: 'profile',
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
          subtitle:
            'احمِ حسابك بربط تطبيق مصادقة مثل Google Authenticator أو 1Password.',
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
          blockType: 'bookingWizardPage',
          title: 'Schedule Your Visit',
          subtitle: "Choose a service, pick your time, and we'll take care of the rest",
          allowServiceSelection: true,
          showStepIndicator: true,
          showSummaryPanel: true,
        },
      ],
      layoutAr: [
        {
          blockType: 'bookingWizardPage',
          title: 'حدد موعد زيارتك',
          subtitle: 'اختر الخدمة المناسبة، حدد الوقت المناسب، وسنتولى الباقي',
          allowServiceSelection: true,
          showStepIndicator: true,
          showSummaryPanel: true,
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
          bookingsSlug: 'bookings',
          ordersSlug: 'orders',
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
          bookingsSlug: 'bookings',
          ordersSlug: 'orders',
        },
      ],
    },
    // 19. Orders History
    {
      title: { en: 'Order History', ar: 'سجل الطلبات' },
      slug: 'orders',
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
      slug: 'order-detail',
      layout: [
        {
          blockType: 'orderDetail',
          title: 'Order Details',
          subtitle: 'View complete item breakdown, delivery tracking, and invoice.',
          ordersSlug: 'orders',
          supportSlug: 'contact',
        },
      ],
      layoutAr: [
        {
          blockType: 'orderDetail',
          title: 'تفاصيل الطلب',
          subtitle: 'عرض تفاصيل المنتجات المشتراة، تتبع الشحنة، والفاتورة.',
          ordersSlug: 'orders',
          supportSlug: 'contact',
        },
      ],
    },
    // 21. Favourites / Wishlist
    {
      title: { en: 'My Favourites', ar: 'المفضلة' },
      slug: 'favourites',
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
      slug: 'bookings',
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
      slug: 'booking-detail',
      layout: [
        {
          blockType: 'bookingDetail',
          title: 'Booking Details',
          subtitle: 'Review your appointment schedule, specialist, and venue information.',
          bookingsSlug: 'bookings',
          bookingSlug: 'booking',
        },
      ],
      layoutAr: [
        {
          blockType: 'bookingDetail',
          title: 'تفاصيل الموعد',
          subtitle: 'مراجعة موعد الحجز، الأخصائي، ومعلومات الموقع.',
          bookingsSlug: 'bookings',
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
      slug: 'account/orders',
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
      slug: 'account/addresses',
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
      slug: 'account/notifications',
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
      slug: 'account/security',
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
      slug: 'account/reviews',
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
      slug: 'account/bookings',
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
      slug: 'account/favourites',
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
      accountSlug: 'account',
      profileSlug: 'profile',
      ordersSlug: 'orders',
      orderDetailSlug: 'order-detail',
      favouritesSlug: 'favourites',
      bookingSlug: 'booking',
      bookingsSlug: 'bookings',
      bookingDetailSlug: 'booking-detail',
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
            { link: { type: 'custom', url: '/about', label: 'About' } },
            { link: { type: 'custom', url: '/posts', label: 'Blog' } },
            { link: { type: 'custom', url: '/products', label: 'Shop' } },
            { link: { type: 'custom', url: '/services', label: 'Services' } },
            { link: { type: 'custom', url: '/faq', label: 'FAQ' } },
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
            { link: { type: 'custom', url: '/about', label: 'من نحن' } },
            { link: { type: 'custom', url: '/posts', label: 'المدونة' } },
            { link: { type: 'custom', url: '/products', label: 'المتجر' } },
            { link: { type: 'custom', url: '/services', label: 'الخدمات' } },
            { link: { type: 'custom', url: '/faq', label: 'الأسئلة الشائعة' } },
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
