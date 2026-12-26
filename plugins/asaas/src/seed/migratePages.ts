import type { Payload } from 'payload'
import { seedDefaultPageTemplates } from './seedDefaultPageTemplates'

export interface MigratePagesOptions {
  dryRun?: boolean
  silent?: boolean
}

export interface MigrateResult {
  success: boolean
  migrated: string[]
  created: string[]
  skipped: string[]
  errors: string[]
  message: string
}

/**
 * Migration script to migrate existing pages to the new database-driven structure.
 *
 * This script:
 * 1. Finds all existing pages in the pages collection
 * 2. Preserves their data (layouts, titles, slugs, etc.)
 * 3. Ensures required system pages exist (creates if missing)
 * 4. Maps old hardcoded routes to new database-driven pages
 * 5. Updates page-templates if they reference old slug patterns
 * 6. Provides dry-run option to preview changes
 */
export async function migratePages(
  payload: Payload,
  options: MigratePagesOptions = {},
): Promise<MigrateResult> {
  const { dryRun = false, silent = false } = options
  const log = silent ? () => {} : console.log
  const migrated: string[] = []
  const created: string[] = []
  const skipped: string[] = []
  const errors: string[] = []

  log(`\n📦 ${dryRun ? '[DRY RUN] ' : ''}Starting Pages Migration...`)

  // Required system pages with their expected slugs and block types
  const requiredSystemPages = [
    { slug: 'home', title: { en: 'Home', ar: 'الرئيسية' } },
    { slug: 'cart', title: { en: 'Shopping Cart', ar: 'سلة التسوق' } },
    { slug: 'checkout', title: { en: 'Checkout', ar: 'الدفع' } },
    { slug: 'login', title: { en: 'Login', ar: 'تسجيل الدخول' } },
    { slug: 'register', title: { en: 'Register', ar: 'إنشاء حساب' } },
    { slug: 'my-account', title: { en: 'My Account', ar: 'حسابي' } },
    { slug: 'my-profile', title: { en: 'My Profile', ar: 'ملفي الشخصي' } },
    { slug: 'my-orders', title: { en: 'Order History', ar: 'سجل الطلبات' } },
    { slug: 'my-order-detail', title: { en: 'Order Details', ar: 'تفاصيل الطلب' } },
    { slug: 'my-favourites', title: { en: 'My Favourites', ar: 'المفضلة' } },
    { slug: 'booking', title: { en: 'Book an Appointment', ar: 'احجز موعداً' } },
    { slug: 'my-bookings', title: { en: 'My Bookings', ar: 'سجل الحجوزات' } },
    { slug: 'my-booking-detail', title: { en: 'Booking Details', ar: 'تفاصيل الحجز' } },
    { slug: 'search', title: { en: 'Search', ar: 'البحث' } },
    { slug: 'posts', title: { en: 'Blog', ar: 'المدونة' } },
    { slug: 'products', title: { en: 'Shop', ar: 'المتجر' } },
    { slug: 'services', title: { en: 'Services', ar: 'الخدمات' } },
    { slug: 'forgot-password', title: { en: 'Forgot Password', ar: 'نسيت كلمة المرور' } },
    { slug: 'password-reset', title: { en: 'Reset Password', ar: 'إعادة تعيين كلمة المرور' } },
    { slug: 'two-factor', title: { en: 'Two-Factor Verification', ar: 'التحقق بخطوتين' } },
    {
      slug: 'two-factor/setup',
      title: { en: 'Set Up Two-Factor Authentication', ar: 'إعداد المصادقة الثنائية' },
    },
    { slug: 'order-confirmation', title: { en: 'Order Confirmation', ar: 'تأكيد الطلب والحجز' } },
    { slug: 'contact', title: { en: 'Contact', ar: 'اتصل بنا' } },
    { slug: 'faq', title: { en: 'Frequently Asked Questions', ar: 'الأسئلة الشائعة' } },
    { slug: 'terms', title: { en: 'Terms of Service', ar: 'شروط الخدمة' } },
    { slug: 'privacy', title: { en: 'Privacy Policy', ar: 'سياسة الخصوصية' } },
    { slug: 'about', title: { en: 'About Us', ar: 'من نحن' } },
    { slug: 'submit-testimonial', title: { en: 'Leave a Testimonial', ar: 'شاركنا رأيك وتجربتك' } },
    // Account sub-pages (for direct block rendering routes)
    { slug: 'my-account/orders', title: { en: 'Order History', ar: 'سجل الطلبات' } },
    { slug: 'my-account/addresses', title: { en: 'Saved Addresses', ar: 'العناوين المحفوظة' } },
    { slug: 'my-account/notifications', title: { en: 'Notifications', ar: 'الإشعارات' } },
    {
      slug: 'my-account/security',
      title: { en: 'Security & Two-Factor Auth', ar: 'الأمان والمصادقة الثنائية' },
    },
    { slug: 'my-account/bookings', title: { en: 'My Bookings', ar: 'حجوزاتي' } },
    { slug: 'my-account/favourites', title: { en: 'My Favourites', ar: 'المفضلة' } },
    { slug: 'my-account/reviews', title: { en: 'My Reviews', ar: 'تقييماتي' } },
    {
      slug: 'newsletter/unsubscribe',
      title: { en: 'Newsletter Unsubscribe', ar: 'إلغاء الاشتراك في النشرة البريدية' },
    },
  ]

  // Default block types for system pages
  // NOTE: These block titles are admin-facing and used in the CMS panel.
  // User-facing text is handled by the frontend locale system (useLocale/t() function).
  // The titles here appear in the admin blocks editor and are kept in English for consistency.
  const systemPageBlockMap: Record<string, any[]> = {
    cart: [{ blockType: 'cart', title: 'Your Shopping Cart' }],
    checkout: [{ blockType: 'checkout', title: 'Checkout' }],
    login: [{ blockType: 'login', title: 'Welcome Back', showForgotPassword: true }],
    register: [{ blockType: 'register', title: 'Create Your Account' }],
    'my-account': [
      {
        blockType: 'account',
        showOrders: true,
        showBookings: true,
        showFavourites: true,
      },
    ],
    'my-profile': [{ blockType: 'profile', showBadges: true, showActivity: true }],
    'my-orders': [
      {
        blockType: 'orderHistory',
        title: 'My Order History',
        subtitle: 'View and manage your previous product purchases, shipments, and orders.',
        itemsPerPage: 5,
        showSearchAndFilters: true,
        allowClaimGuestOrders: true,
      },
    ],
    'my-favourites': [
      {
        blockType: 'favouriteProducts',
        title: 'My Saved Favourites',
        subtitle: 'Products and items you have bookmarked for later.',
        itemsPerPage: 8,
      },
    ],
    booking: [
      {
        blockType: 'booking-wizard',
        heading: 'Schedule Your Visit',
        allowResourceSelection: true,
      },
    ],
    'my-bookings': [
      {
        blockType: 'bookingHistory',
        title: 'My Appointments',
        subtitle: 'View and manage your upcoming and past bookings.',
      },
    ],
    search: [
      {
        blockType: 'searchResults',
        title: 'Search Results',
        placeholder: 'Search for products, services, posts, or pages...',
        searchIn: ['posts', 'products', 'services', 'pages'],
        resultsPerPage: 10,
      },
    ],
    posts: [
      {
        blockType: 'postsList',
        title: 'Latest Articles',
        subtitle: 'Insights, stories and updates from our team',
        postsPerPage: 9,
        layout: 'grid',
        showSearch: true,
        showCategories: true,
      },
    ],
    products: [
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
      },
    ],
    services: [
      {
        blockType: 'servicesList',
        title: 'Our Services',
        subtitle: 'Book an appointment with our experienced specialists',
        layout: 'cards',
        showBookingButton: true,
        showDuration: true,
        showPrice: true,
      },
    ],
    'forgot-password': [{ blockType: 'forgot-password', title: 'Reset Your Password' }],
    'password-reset': [{ blockType: 'reset-password', title: 'Set a New Password' }],
    'two-factor': [
      {
        blockType: 'two-factor',
        title: 'Two-Factor Authentication',
        subtitle: 'Verify your sign-in using an authenticator app or a recovery backup code.',
        verifyButtonLabel: 'Verify & Continue',
        variant: 'centered',
      },
    ],
    'two-factor/setup': [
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
    'order-confirmation': [
      {
        blockType: 'orderConfirmation',
        title: 'Order Confirmed! 🎉',
        subtitle: 'Thank you. Your order details have been confirmed and sent to your email.',
      },
    ],
    contact: [
      {
        blockType: 'contactBlock',
        title: 'Get In Touch',
        subtitle: 'Our team is ready to assist you with any inquiries or custom development.',
      },
    ],
    faq: [
      {
        blockType: 'faq',
        title: 'Frequently Asked Questions',
        subtitle: 'Find fast answers to common questions about orders, payments, and appointments.',
      },
    ],
    // Account sub-pages
    'my-account/orders': [
      {
        blockType: 'orderList',
        enableEcommerce: true,
        enableBookings: true,
      },
    ],
    'my-account/addresses': [{ blockType: 'addressList' }],
    'my-account/notifications': [{ blockType: 'notificationsList' }],
    'my-account/security': [
      {
        blockType: 'accountSecurity',
        title: 'Security & Two-Factor Auth',
        description: 'Manage authenticator app two-factor authentication and backup codes.',
        enableButtonLabel: 'Enable Authenticator App',
        showBackToAccount: true,
        allowBackupCodeRegeneration: true,
      },
    ],
    'my-account/bookings': [{ blockType: 'bookingsList' }],
    'my-account/favourites': [{ blockType: 'favouritesList', layout: 'grid', columns: '3' }],
    'my-account/reviews': [
      {
        blockType: 'reviewsList',
        title: 'My Reviews',
        subtitle: 'View and manage the reviews and ratings you have submitted.',
        showStats: true,
        showTargetLinks: true,
        allowDelete: true,
      },
    ],
    'newsletter/unsubscribe': [
      {
        blockType: 'newsletterUnsubscribe',
        title: 'Newsletter Unsubscribe & Preferences',
        subtitle:
          'To unsubscribe from a specific newsletter list or update your categories, open the unsubscribe link included at the bottom of any newsletter email you received.',
        manageNotificationsLabel: 'Manage Notification Preferences',
        contactSupportLabel: 'Contact Support',
      },
    ],
  }

  // ─── 1. Collect existing pages ────────────────────────────────────────────────
  log('\n📋 Collecting existing pages...')
  let existingPages: any[] = []
  try {
    const pagesResult = await payload.find({
      collection: 'pages',
      limit: 1000,
      overrideAccess: true,
      pagination: false,
    })
    existingPages = pagesResult.docs || []
    log(`  Found ${existingPages.length} existing pages`)
  } catch (err: any) {
    errors.push(`Failed to fetch existing pages: ${err.message}`)
    log(`  ❌ Failed to fetch existing pages: ${err.message}`)
  }

  // Create a map of existing page slugs for quick lookup
  const existingSlugMap = new Map<string, any>()
  for (const page of existingPages) {
    existingSlugMap.set(page.slug, page)
  }

  // ─── 2. Migrate existing pages (preserve data) ────────────────────────────────
  log('\n🔄 Migrating existing pages...')
  for (const page of existingPages) {
    try {
      const hasLayout = Array.isArray(page.layout) && page.layout.length > 0

      // If page already has a layout, it's considered migrated/intact
      if (hasLayout) {
        skipped.push(`Page /${page.slug} (already has layout)`)
        continue
      }

      // Check if this is a system page that needs default blocks
      const defaultBlocks = systemPageBlockMap[page.slug]
      if (defaultBlocks && !hasLayout) {
        if (!dryRun) {
          await payload.update({
            collection: 'pages',
            id: page.id,
            data: {
              layout: defaultBlocks as any,
            },
            overrideAccess: true,
          })
        }
        migrated.push(`Page /${page.slug} (added default layout)`)
        log(`  ✓ ${dryRun ? '[DRY RUN] Would migrate' : 'Migrated'}: /${page.slug}`)
      } else {
        skipped.push(`Page /${page.slug} (no migration needed)`)
      }
    } catch (err: any) {
      errors.push(`Failed to migrate /${page.slug}: ${err.message}`)
      log(`  ❌ Failed to migrate /${page.slug}: ${err.message}`)
    }
  }

  // ─── 3. Create missing required system pages ──────────────────────────────────
  log('\n📄 Checking and creating required system pages...')
  for (const systemPage of requiredSystemPages) {
    try {
      if (existingSlugMap.has(systemPage.slug)) {
        // Page exists, skip
        continue
      }

      const defaultBlocks = systemPageBlockMap[systemPage.slug] || []

      if (!dryRun) {
        const newPage = await payload.create({
          collection: 'pages',
          data: {
            title: systemPage.title.en,
            slug: systemPage.slug,
            _status: 'published',
            publishedAt: new Date().toISOString(),
            layout: defaultBlocks as any,
          },
          locale: 'en',
          overrideAccess: true,
        })

        // Update Arabic locale if available
        if (systemPage.title.ar) {
          await payload.update({
            collection: 'pages',
            id: newPage.id,
            data: {
              title: systemPage.title.ar,
            },
            locale: 'ar',
            overrideAccess: true,
          })
        }
      }

      created.push(`Page /${systemPage.slug}`)
      log(`  + ${dryRun ? '[DRY RUN] Would create' : 'Created'}: /${systemPage.slug}`)
    } catch (err: any) {
      errors.push(`Failed to create /${systemPage.slug}: ${err.message}`)
      log(`  ❌ Failed to create /${systemPage.slug}: ${err.message}`)
    }
  }

  // ─── 4. Ensure default page-templates exist (1 per collection: posts, products, services, users) ─
  log('\n📝 Checking default page templates...')
  try {
    const tplResult = await seedDefaultPageTemplates(payload, {
      dryRun,
      silent,
    })
    created.push(...tplResult.created)
    skipped.push(...tplResult.skipped)
    errors.push(...tplResult.errors)
  } catch (err: any) {
    if (!err?.message?.includes('not found')) {
      errors.push(`Failed to create default page templates: ${err?.message || String(err)}`)
    }
  }

  // ─── 5. Synchronize settings page slugs ───────────────────────────────────────
  log('\n⚙️ Synchronizing website settings page slugs...')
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
    }

    if (!dryRun) {
      await payload.updateGlobal({
        slug: 'settings',
        data: slugDefaults as any,
        overrideAccess: true,
      })
    }
    migrated.push('Global: settings (page slugs synchronized)')
    log(`  ✓ ${dryRun ? '[DRY RUN] Would synchronize' : 'Synchronized'} page slugs in settings`)
  } catch (err: any) {
    errors.push(`Failed to update settings: ${err.message}`)
    log(`  ❌ Failed to update settings: ${err.message}`)
  }

  // ─── Summary ──────────────────────────────────────────────────────────────────
  const message =
    `${dryRun ? '[DRY RUN] ' : ''}Migration complete: ` +
    `${migrated.length} migrated, ${created.length} created, ` +
    `${skipped.length} skipped, ${errors.length} errors.`

  log(`\n🎉 ${message}\n`)

  return {
    success: errors.length === 0,
    migrated,
    created,
    skipped,
    errors,
    message,
  }
}

export default migratePages
