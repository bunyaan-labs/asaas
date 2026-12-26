import type { Payload } from 'payload'
import { describe, expect, it, vi } from 'vitest'
import {
  formatSeedOptionsHelp,
  parseSeedFlags,
  resolveSeedCliSelection,
} from './seedAll'
import { seedClinic } from './seedClinic'
import { seedDefaultPageTemplates } from './seedDefaultPageTemplates'
import { seedPages } from './seedPages'
import { seedPagesEndpoint } from './seedPagesEndpoint'
import { seedContentEndpoint } from './seedContentEndpoint'
import { migratePages } from './migratePages'
import { seedPosts } from './seedPosts'
import { seedProducts } from './seedProducts'
import { ReviewsList } from '../accounts/blocks/reviews-list/config'
import { NewsletterUnsubscribe } from '../content/blocks/newsletter-unsubscribe/config'
import {
  ACCOUNT_SUBPATH_FIELDS,
  TEMPLATE_PREFIX_FIELDS,
  matchPageForSlug,
  matchPageTemplateForSlug,
  resolveCandidatePageSlugs,
} from '../essentials/admin/PageSlugStatus'

describe('Seed CLI Flag Parsing & Interactive Prompt', () => {
  it('supports single-dash and double-dash flags and strips standalone -- separator', () => {
    const doubleDash = parseSeedFlags(['--', '--pages', '--overwrite-layouts'])
    expect(doubleDash.pages).toBe(true)
    expect(doubleDash.overwriteLayouts).toBe(true)
    expect(doubleDash.override).toBe(false)
    expect(doubleDash.hasActionFlag).toBe(true)
    expect(doubleDash.unknownFlags).toEqual([])

    const overrideFlag = parseSeedFlags(['--products', '--override'])
    expect(overrideFlag.products).toBe(true)
    expect(overrideFlag.override).toBe(true)
    expect(overrideFlag.overwriteLayouts).toBe(true)

    const singleDashOverride = parseSeedFlags(['-posts', '-override'])
    expect(singleDashOverride.posts).toBe(true)
    expect(singleDashOverride.override).toBe(true)
    expect(singleDashOverride.overwriteLayouts).toBe(true)

    const singleDash = parseSeedFlags(['-all'])
    expect(singleDash.all).toBe(true)
    expect(singleDash.override).toBe(false)
    expect(singleDash.hasActionFlag).toBe(true)

    const emptyAfterSeparator = parseSeedFlags(['--'])
    expect(emptyAfterSeparator.hasActionFlag).toBe(false)

    const unknown = parseSeedFlags(['--bogus'])
    expect(unknown.unknownFlags).toEqual(['--bogus'])
    expect(unknown.hasActionFlag).toBe(false)
  })

  it('shows options, re-prompts interactively when no seed flag is passed, and prompts for override', async () => {
    const logs: string[] = []
    const errors: string[] = []
    const answers = ['', '--unknown', '--overwrite-layouts', '-all', 'n']
    let idx = 0

    const prompt = vi.fn<(question: string) => Promise<string>>(
      async () => answers[idx++] ?? 'exit',
    )

    const selection = await resolveSeedCliSelection(['--'], {
      isTTY: true,
      prompt,
      log: (msg) => logs.push(msg),
      error: (msg) => errors.push(msg),
    })

    expect(logs.join('\n')).toContain('--all')
    expect(logs.join('\n')).toContain('--pages')
    expect(logs.join('\n')).toContain('--products')
    expect(logs.join('\n')).toContain('--override')
    expect(prompt).toHaveBeenCalledTimes(5)
    expect(prompt.mock.calls[4]?.[0]).toContain('Override existing records')
    expect(errors.length).toBeGreaterThanOrEqual(3)
    expect(selection?.all).toBe(true)
    expect(selection?.override).toBe(false)
    expect(selection?.hasActionFlag).toBe(true)
  })

  it('handles y, empty default (N), invalid retry, and exit on the interactive override confirmation prompt', async () => {
    const retryErrors: string[] = []
    const yesAnswers = ['--products', 'maybe', 'yes']
    let yesIdx = 0
    const yesPrompt = vi.fn(async () => yesAnswers[yesIdx++] ?? 'exit')

    const withOverride = await resolveSeedCliSelection([], {
      isTTY: true,
      prompt: yesPrompt,
      log: vi.fn(),
      error: (msg) => retryErrors.push(msg),
    })
    expect(yesPrompt).toHaveBeenCalledTimes(3)
    expect(retryErrors).toHaveLength(1)
    expect(withOverride?.products).toBe(true)
    expect(withOverride?.override).toBe(true)
    expect(withOverride?.overwriteLayouts).toBe(true)

    const defaultNoAnswers = ['--posts', '']
    let noIdx = 0
    const defaultNo = await resolveSeedCliSelection([], {
      isTTY: true,
      prompt: vi.fn(async () => defaultNoAnswers[noIdx++] ?? 'exit'),
      log: vi.fn(),
      error: vi.fn(),
    })
    expect(defaultNo?.posts).toBe(true)
    expect(defaultNo?.override).toBe(false)

    const cancelAnswers = ['--pages', 'exit']
    let cancelIdx = 0
    const cancelledOnOverride = await resolveSeedCliSelection([], {
      isTTY: true,
      prompt: vi.fn(async () => cancelAnswers[cancelIdx++] ?? 'exit'),
      log: vi.fn(),
      error: vi.fn(),
    })
    expect(cancelledOnOverride).toBeNull()
  })

  it('merges initial --overwrite-layouts or --override without asking override twice and cancels cleanly on exit', async () => {
    const promptWithOverwrite = vi.fn(async () => '--pages')
    const selection = await resolveSeedCliSelection(['--overwrite-layouts'], {
      isTTY: true,
      prompt: promptWithOverwrite,
      log: vi.fn(),
      error: vi.fn(),
    })

    expect(promptWithOverwrite).toHaveBeenCalledTimes(1)
    expect(selection?.pages).toBe(true)
    expect(selection?.overwriteLayouts).toBe(true)
    expect(selection?.override).toBe(false)

    const promptWithOverride = vi.fn(async () => '--clinic')
    const overrideSelection = await resolveSeedCliSelection(['--override'], {
      isTTY: true,
      prompt: promptWithOverride,
      log: vi.fn(),
      error: vi.fn(),
    })
    expect(promptWithOverride).toHaveBeenCalledTimes(1)
    expect(overrideSelection?.clinic).toBe(true)
    expect(overrideSelection?.override).toBe(true)
    expect(overrideSelection?.overwriteLayouts).toBe(true)

    const cancelled = await resolveSeedCliSelection([], {
      isTTY: true,
      prompt: vi.fn(async () => 'exit'),
      log: vi.fn(),
      error: vi.fn(),
    })
    expect(cancelled).toBeNull()
  })

  it('returns null cleanly on --help and throws in non-interactive mode when no flag is provided', async () => {
    const logs: string[] = []
    const helpResult = await resolveSeedCliSelection(['--help'], {
      isTTY: false,
      log: (msg) => logs.push(msg),
      error: vi.fn(),
    })
    expect(helpResult).toBeNull()
    expect(logs.join('\n')).toContain(formatSeedOptionsHelp().trim())

    await expect(
      resolveSeedCliSelection([], {
        isTTY: false,
        log: vi.fn(),
        error: vi.fn(),
      }),
    ).rejects.toThrow('No seed flag provided.')
  })
})

function getFieldValue(doc: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object' && key in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[key]
    }
    return undefined
  }, doc)
}

function matchesWhere(doc: Record<string, unknown>, where?: Record<string, any>): boolean {
  if (!where || Object.keys(where).length === 0) return true

  for (const [key, condition] of Object.entries(where)) {
    if (key === 'and' && Array.isArray(condition)) {
      if (!condition.every((sub) => matchesWhere(doc, sub))) return false
      continue
    }
    if (key === 'or' && Array.isArray(condition)) {
      if (!condition.some((sub) => matchesWhere(doc, sub))) return false
      continue
    }
    if (condition && typeof condition === 'object') {
      const value = getFieldValue(doc, key)
      if ('equals' in condition && value !== condition.equals) return false
      if ('not_equals' in condition && value === condition.not_equals) return false
      if ('in' in condition && Array.isArray(condition.in) && !condition.in.includes(value)) {
        return false
      }
      if ('exists' in condition && Boolean(value !== undefined && value !== null) !== Boolean(condition.exists)) {
        return false
      }
    }
  }

  return true
}

function createStatefulMockPayload(
  initialCollections: Record<string, Array<Record<string, unknown>>> = {},
  initialGlobals: Record<string, Record<string, unknown>> = {},
) {
  const store: Record<string, Array<Record<string, unknown>>> = {}
  for (const [col, docs] of Object.entries(initialCollections)) {
    store[col] = docs.map((d) => ({ ...d }))
  }
  const globals: Record<string, Record<string, unknown>> = {}
  for (const [slug, data] of Object.entries(initialGlobals)) {
    globals[slug] = { ...data }
  }

  let seq = 1
  const collectionsList = [
    'media',
    'categories',
    'variantTypes',
    'variantOptions',
    'products',
    'variants',
    'posts',
    'users',
    'resources',
    'services',
    'reservations',
    'pages',
    'page-templates',
    'faqs',
  ]

  const find = vi.fn(async ({ collection, where, limit = 100 }: { collection: string; where?: Record<string, any>; limit?: number }) => {
    const docs = (store[collection] ?? []).filter((doc) => matchesWhere(doc, where))
    const limited = limit > 0 ? docs.slice(0, limit) : docs
    return { docs: limited, totalDocs: docs.length }
  })

  const findByID = vi.fn(async ({ collection, id }: { collection: string; id: string | number }) => {
    return (store[collection] ?? []).find((doc) => doc.id === id) ?? null
  })

  const create = vi.fn(async ({ collection, data }: { collection: string; data: Record<string, unknown> }) => {
    const created = { id: `${collection}-${seq++}`, ...data }
    store[collection] = store[collection] ?? []
    store[collection].push(created)
    return created
  })

  const update = vi.fn(async ({ collection, id, data }: { collection: string; id: string | number; data: Record<string, unknown> }) => {
    const list = store[collection] ?? []
    const idx = list.findIndex((doc) => doc.id === id)
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...data }
      return list[idx]
    }
    return { id, ...data }
  })

  const del = vi.fn(async ({ collection, id }: { collection: string; id: string | number }) => {
    store[collection] = (store[collection] ?? []).filter((doc) => doc.id !== id)
    return { id }
  })

  const findGlobal = vi.fn(async ({ slug }: { slug: string }) => globals[slug] ?? {})

  const updateGlobal = vi.fn(async ({ slug, data }: { slug: string; data: Record<string, unknown> }) => {
    globals[slug] = { ...(globals[slug] ?? {}), ...data }
    return globals[slug]
  })

  const clearSpies = () => {
    find.mockClear()
    findByID.mockClear()
    create.mockClear()
    update.mockClear()
    del.mockClear()
    findGlobal.mockClear()
    updateGlobal.mockClear()
  }

  return {
    payload: {
      config: {
        collections: collectionsList.map((slug) => ({ slug })),
        globals: [{ slug: 'settings' }, { slug: 'header' }, { slug: 'footer' }],
      },
      find,
      findByID,
      create,
      update,
      delete: del,
      findGlobal,
      updateGlobal,
      logger: {
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn(),
      },
    } as unknown as Payload,
    store,
    globals,
    find,
    create,
    update,
    delete: del,
    findGlobal,
    updateGlobal,
    clearSpies,
  }
}

describe('Non-destructive Seeding vs --override Behavior', () => {
  it('seedDefaultPageTemplates skips existing templates unless override is true', async () => {
    const mock = createStatefulMockPayload()

    await seedDefaultPageTemplates(mock.payload)
    expect(mock.create.mock.calls.length).toBeGreaterThanOrEqual(1)
    mock.clearSpies()

    await seedDefaultPageTemplates(mock.payload)
    expect(mock.create).not.toHaveBeenCalled()
    expect(mock.update).not.toHaveBeenCalled()
    mock.clearSpies()

    await seedDefaultPageTemplates(mock.payload, { override: true })
    expect(mock.update.mock.calls.length).toBeGreaterThanOrEqual(1)
  })

  it('seedPosts skips existing posts by default and updates them when override is true', async () => {
    const mock = createStatefulMockPayload({
      media: [{ id: 'media-1', alt: 'Media 1', filename: 'm1.jpg' }],
      users: [{ id: 'user-1', email: 'author@example.com' }],
    })

    await seedPosts(mock.payload, { silent: true })
    expect(
      mock.create.mock.calls.filter(([args]) => args.collection === 'posts').length,
    ).toBeGreaterThanOrEqual(4)
    mock.clearSpies()

    await seedPosts(mock.payload, { silent: true })
    expect(
      mock.create.mock.calls.filter(([args]) => args.collection === 'posts'),
    ).toHaveLength(0)
    expect(
      mock.update.mock.calls.filter(([args]) => args.collection === 'posts'),
    ).toHaveLength(0)
    mock.clearSpies()

    await seedPosts(mock.payload, { silent: true, override: true })
    expect(
      mock.update.mock.calls.filter(([args]) => args.collection === 'posts').length,
    ).toBeGreaterThanOrEqual(4)
  })

  it('seedProducts skips existing products and variants by default and updates when override is true', async () => {
    const mock = createStatefulMockPayload({
      media: [{ id: 'media-1', filename: 'p1.jpg' }],
    })

    await seedProducts(mock.payload, { silent: true })
    expect(
      mock.create.mock.calls.filter(([args]) => args.collection === 'products').length,
    ).toBeGreaterThanOrEqual(1)
    mock.clearSpies()

    await seedProducts(mock.payload, { silent: true })
    expect(
      mock.create.mock.calls.filter(([args]) => args.collection === 'products'),
    ).toHaveLength(0)
    expect(
      mock.update.mock.calls.filter(([args]) => args.collection === 'products'),
    ).toHaveLength(0)
    mock.clearSpies()

    await seedProducts(mock.payload, { silent: true, override: true })
    expect(
      mock.update.mock.calls.filter(([args]) => args.collection === 'products').length,
    ).toBeGreaterThanOrEqual(1)
  })

  it('seedClinic skips existing resources, services, and bookings by default and updates when override is true', async () => {
    const mock = createStatefulMockPayload({
      media: [{ id: 'media-1', filename: 'clinic.jpg' }],
      users: [{ id: 'user-1', email: 'patient@example.com' }],
    })

    await seedClinic(mock.payload, { silent: true })
    expect(
      mock.create.mock.calls.filter(([args]) =>
        ['resources', 'services', 'reservations'].includes(args.collection),
      ).length,
    ).toBeGreaterThanOrEqual(3)
    mock.clearSpies()

    await seedClinic(mock.payload, { silent: true })
    expect(
      mock.create.mock.calls.filter(([args]) =>
        ['resources', 'services', 'reservations'].includes(args.collection),
      ),
    ).toHaveLength(0)
    expect(
      mock.update.mock.calls.filter(([args]) =>
        ['resources', 'services', 'reservations'].includes(args.collection),
      ),
    ).toHaveLength(0)
    mock.clearSpies()

    await seedClinic(mock.payload, { silent: true, override: true })
    expect(
      mock.update.mock.calls.filter(([args]) =>
        ['resources', 'services', 'reservations'].includes(args.collection),
      ).length,
    ).toBeGreaterThanOrEqual(3)
  })

  it('seedPages skips existing pages, header, settings, and page-templates by default and updates them when override is true', async () => {
    const mock = createStatefulMockPayload()

    await seedPages(mock.payload, { silent: true })
    expect(mock.store.pages?.length).toBeGreaterThanOrEqual(1)
    mock.clearSpies()

    await seedPages(mock.payload, { silent: true })
    expect(
      mock.create.mock.calls.filter(([args]) => ['pages', 'page-templates'].includes(args.collection)),
    ).toHaveLength(0)
    expect(
      mock.update.mock.calls.filter(([args]) => ['pages', 'page-templates'].includes(args.collection)),
    ).toHaveLength(0)
    expect(mock.updateGlobal).not.toHaveBeenCalled()
    mock.clearSpies()

    await seedPages(mock.payload, { silent: true, override: true })
    expect(
      mock.update.mock.calls.filter(([args]) => args.collection === 'pages').length,
    ).toBeGreaterThanOrEqual(1)
    expect(
      mock.updateGlobal.mock.calls.filter(([args]) => args.slug === 'header').length,
    ).toBeGreaterThanOrEqual(1)
    expect(
      mock.updateGlobal.mock.calls.filter(([args]) => args.slug === 'settings').length,
    ).toBeGreaterThanOrEqual(1)
  })
})

describe('Page Slugs Seeding, Sub-path Detection & Missing System Pages', () => {
  it('resolveCandidatePageSlugs & matchPageForSlug resolve account sub-paths against ${accountSlug}/${subpath}', () => {
    const seededPages = [
      { id: '1', slug: 'my-account/addresses', title: 'Saved Addresses' },
      { id: '2', slug: 'my-account/notifications', title: 'Notifications & Alerts' },
      { id: '3', slug: 'my-account/security', title: 'Security & Two-Factor Auth' },
      { id: '4', slug: 'my-account/reviews', title: 'My Reviews' },
      { id: '5', slug: 'newsletter/unsubscribe', title: 'Newsletter Unsubscribe' },
      { id: '6', slug: 'dashboard/addresses', title: 'Custom Dashboard Addresses' },
    ]

    for (const field of [
      'addressesSlug',
      'notificationsSlug',
      'securitySlug',
      'reviewsSlug',
      'ordersSlug',
      'bookingsSlug',
      'favouritesSlug',
    ]) {
      expect(ACCOUNT_SUBPATH_FIELDS.has(field)).toBe(true)
    }

    expect(
      resolveCandidatePageSlugs({
        fieldPath: 'addressesSlug',
        value: 'addresses',
        accountSlug: 'my-account',
      }),
    ).toEqual(['my-account/addresses', 'addresses'])

    expect(
      matchPageForSlug(seededPages, {
        fieldPath: 'addressesSlug',
        value: 'addresses',
        accountSlug: 'my-account',
      })?.id,
    ).toBe('1')

    expect(
      matchPageForSlug(seededPages, {
        fieldPath: 'notificationsSlug',
        value: 'notifications',
        accountSlug: 'my-account',
      })?.id,
    ).toBe('2')

    expect(
      matchPageForSlug(seededPages, {
        fieldPath: 'securitySlug',
        value: 'security',
        accountSlug: 'my-account',
      })?.id,
    ).toBe('3')

    expect(
      matchPageForSlug(seededPages, {
        fieldPath: 'reviewsSlug',
        value: 'reviews',
        accountSlug: 'my-account',
      })?.id,
    ).toBe('4')

    expect(
      matchPageForSlug(seededPages, {
        fieldPath: 'newsletterUnsubscribeSlug',
        value: 'newsletter/unsubscribe',
        accountSlug: 'my-account',
      })?.id,
    ).toBe('5')

    // Honors custom accountSlug and avoids double-prefixing if value already includes accountSlug/
    expect(
      matchPageForSlug(seededPages, {
        fieldPath: 'addressesSlug',
        value: 'addresses',
        accountSlug: 'dashboard',
      })?.id,
    ).toBe('6')

    expect(
      resolveCandidatePageSlugs({
        fieldPath: 'addressesSlug',
        value: 'my-account/addresses',
        accountSlug: 'my-account',
      }),
    ).toEqual(['my-account/addresses'])
  })

  it('seedPages seeds my-account/reviews, newsletter/unsubscribe, and all required page-slug entries with blocks', async () => {
    const mock = createStatefulMockPayload()

    const result = await seedPages(mock.payload, { silent: true })
    expect(result.errors).toEqual([])

    const pages = mock.store.pages ?? []
    const pageBySlug = new Map(pages.map((p) => [String(p.slug), p]))

    // All 5 previously unreported/unmatched settings pages exist with proper UI blocks & initial content
    const expectedSubPages: Array<[string, string]> = [
      ['my-account/addresses', 'addressList'],
      ['my-account/notifications', 'notificationsList'],
      ['my-account/security', 'accountSecurity'],
      ['my-account/reviews', 'reviewsList'],
      ['newsletter/unsubscribe', 'newsletterUnsubscribe'],
    ]

    for (const [slug, expectedBlockType] of expectedSubPages) {
      const doc = pageBySlug.get(slug)
      expect(doc, `Expected page "${slug}" to be seeded`).toBeDefined()
      expect(Array.isArray(doc?.layout)).toBe(true)
      expect((doc?.layout as any[])[0]?.blockType).toBe(expectedBlockType)
    }

    const reviewsDoc = pageBySlug.get('my-account/reviews')
    expect((reviewsDoc?.layout as any[])[0]?.title).toBeTruthy()
    expect((reviewsDoc?.layout as any[])[0]?.subtitle).toBeTruthy()

    const unsubscribeDoc = pageBySlug.get('newsletter/unsubscribe')
    expect((unsubscribeDoc?.layout as any[])[0]?.title).toBeTruthy()
    expect((unsubscribeDoc?.layout as any[])[0]?.subtitle).toBeTruthy()

    // Settings global receives newsletterUnsubscribeSlug alongside every other default page slug
    const settings = mock.globals.settings
    expect(settings.accountSlug).toBe('my-account')
    expect(settings.profileSlug).toBe('my-profile')
    expect(settings.orderDetailSlug).toBe('my-order-detail')
    expect(settings.bookingDetailSlug).toBe('my-booking-detail')
    expect(settings.newsletterUnsubscribeSlug).toBe('newsletter/unsubscribe')
    expect(settings.addressesSlug).toBe('addresses')
    expect(settings.notificationsSlug).toBe('notifications')
    expect(settings.securitySlug).toBe('security')
    expect(settings.reviewsSlug).toBe('reviews')

    // Verify PageSlugStatus detection succeeds for every page-slug setting (except dynamic prefix publicProfileSlug)
    const slugFieldsToVerify = [
      'homeSlug',
      'loginSlug',
      'registerSlug',
      'forgotPasswordSlug',
      'passwordResetSlug',
      'twoFactorSlug',
      'twoFactorSetupSlug',
      'accountSlug',
      'profileSlug',
      'addressesSlug',
      'notificationsSlug',
      'securitySlug',
      'cartSlug',
      'checkoutSlug',
      'ordersSlug',
      'orderDetailSlug',
      'favouritesSlug',
      'orderConfirmationSlug',
      'reviewsSlug',
      'bookingSlug',
      'bookingsSlug',
      'bookingDetailSlug',
      'postsSlug',
      'productsSlug',
      'servicesSlug',
      'searchSlug',
      'contactSlug',
      'faqSlug',
      'termsSlug',
      'privacySlug',
      'submitTestimonialSlug',
      'newsletterUnsubscribeSlug',
      'notFoundSlug',
      'offlineSlug',
    ]

    const summaries = pages.map((p) => ({
      id: String(p.id),
      slug: String(p.slug),
      title: String(p.title ?? ''),
    }))

    for (const fieldName of slugFieldsToVerify) {
      const matched = matchPageForSlug(summaries, {
        fieldPath: fieldName,
        value: settings[fieldName],
        accountSlug: settings.accountSlug,
      })
      expect(matched, `Expected PageSlugStatus to find page for ${fieldName}`).not.toBeNull()
    }
  })

  it('migratePages also includes account/reviews, newsletter/unsubscribe, and newsletterUnsubscribeSlug', async () => {
    const mock = createStatefulMockPayload()
    const result = await migratePages(mock.payload, { silent: true })
    expect(result.errors).toEqual([])

    const slugs = new Set((mock.store.pages ?? []).map((p) => String(p.slug)))
    expect(slugs.has('my-account/reviews')).toBe(true)
    expect(slugs.has('newsletter/unsubscribe')).toBe(true)
    expect(mock.globals.settings?.newsletterUnsubscribeSlug).toBe('newsletter/unsubscribe')
  })

  it('defines ReviewsList and NewsletterUnsubscribe Payload block schemas with initial default fields', () => {
    expect(ReviewsList.slug).toBe('reviewsList')
    expect(ReviewsList.admin?.group).toBe('Auth & Accounts')
    expect(ReviewsList.fields.some((f: any) => f.name === 'title' && f.defaultValue)).toBe(true)

    expect(NewsletterUnsubscribe.slug).toBe('newsletterUnsubscribe')
    expect(NewsletterUnsubscribe.admin?.group).toBe('Marketing')
    expect(
      NewsletterUnsubscribe.fields.some((f: any) => f.name === 'title' && f.defaultValue),
    ).toBe(true)
  })

  it('seeds exactly one default page-template for posts, products, services, and users across startup, seedPages, and migratePages', async () => {
    const mock = createStatefulMockPayload()

    // Seed once via seedDefaultPageTemplates, then seedPages, then migratePages — should never create duplicates
    await seedDefaultPageTemplates(mock.payload, { silent: true })
    await seedPages(mock.payload, { silent: true })
    await migratePages(mock.payload, { silent: true })

    const templates = mock.store['page-templates'] ?? []
    expect(templates).toHaveLength(4)

    const byCollection = new Map(templates.map((t) => [String(t.collectionSlug), t]))
    expect(byCollection.get('posts')?.onSlug).toBe('slug')
    expect(byCollection.get('posts')?.isDefault).toBe(true)
    expect((byCollection.get('posts')?.layout as any[])[0]).toMatchObject({
      blockType: 'singlePost',
      showReviews: true,
      showRelatedPosts: true,
    })

    expect(byCollection.get('products')?.onSlug).toBe('slug')
    expect(byCollection.get('products')?.isDefault).toBe(true)
    expect((byCollection.get('products')?.layout as any[])[0]).toMatchObject({
      blockType: 'singleProduct',
      showReviews: true,
      showRelatedProducts: true,
    })

    expect(byCollection.get('services')?.onSlug).toBe('slug')
    expect(byCollection.get('services')?.isDefault).toBe(true)
    expect((byCollection.get('services')?.layout as any[])[0]).toMatchObject({
      blockType: 'singleService',
      showReviews: true,
    })

    expect(byCollection.get('users')?.onSlug).toBe('id')
    expect(byCollection.get('users')?.isDefault).toBe(true)
    expect((byCollection.get('users')?.layout as any[])[0]).toMatchObject({
      blockType: 'publicProfile',
      showBadges: true,
      showActivity: true,
      showBio: true,
    })

    // Also skips creating a 2nd template even when an existing template has isDefault: false
    const customMock = createStatefulMockPayload({
      'page-templates': [
        {
          id: 'tpl-custom-posts',
          collectionSlug: 'posts',
          title: 'Custom Existing Posts Template',
          isDefault: false,
          onSlug: 'slug',
        },
      ],
    })
    const res = await seedDefaultPageTemplates(customMock.payload, { silent: true })
    expect(res.skipped).toContain('Page Template: posts')
    const postTemplates = (customMock.store['page-templates'] ?? []).filter(
      (t) => t.collectionSlug === 'posts',
    )
    expect(postTemplates).toHaveLength(1)

    // Verify PageSlugStatus recognizes publicProfileSlug via page-templates (users)
    expect(TEMPLATE_PREFIX_FIELDS.publicProfileSlug).toBe('users')
    const matchedUserTpl = matchPageTemplateForSlug(
      templates.map((t) => ({
        id: String(t.id),
        collectionSlug: String(t.collectionSlug),
        title: String(t.title ?? ''),
        isDefault: Boolean(t.isDefault),
      })),
      'publicProfileSlug',
    )
    expect(matchedUserTpl?.collectionSlug).toBe('users')
  })

  it('seeds home, features, admin-features, and about showcasing frontend and admin panel features', async () => {
    const mock = createStatefulMockPayload()
    const result = await seedPages(mock.payload, { silent: true })
    expect(result.errors).toEqual([])

    const pages = mock.store.pages ?? []
    const bySlug = new Map(pages.map((p) => [String(p.slug), p]))

    for (const slug of ['home', 'features', 'admin-features', 'about']) {
      const page = bySlug.get(slug)
      expect(page, `Expected showcase page "${slug}" to be seeded`).toBeDefined()
      expect(Array.isArray(page?.layout)).toBe(true)
      expect((page?.layout as any[]).length).toBeGreaterThanOrEqual(2)
    }

    const homeCreateCall = mock.create.mock.calls.find(
      ([args]) => args.collection === 'pages' && args.data?.slug === 'home',
    )
    const homeEnText = JSON.stringify(homeCreateCall?.[0]?.data?.layout ?? [])
    expect(homeEnText).toContain('Frontend Experience & Storefront Features')
    expect(homeEnText).toContain('Admin Panel & Operations Features')

    const homeArText = JSON.stringify(bySlug.get('home')?.layout ?? [])
    expect(homeArText).toContain('مميزات الواجهة الأمامية')
    expect(homeArText).toContain('مميزات لوحة التحكم')

    const headerNav = (mock.globals.header?.navItems ?? []) as Array<{ link?: { url?: string } }>
    const navUrls = headerNav.map((item) => item.link?.url)
    expect(navUrls).toContain('/features')
    expect(navUrls).toContain('/admin-features')
  })
})

describe('seedPagesEndpoint (Admin Panel Non-Destructive Seed)', () => {
  it('rejects unauthorized callers with 403', async () => {
    const mock = createStatefulMockPayload()
    const res = await (seedPagesEndpoint.handler as any)({
      user: { role: 'member' },
      payload: mock.payload,
      query: {},
    })

    expect(res.status).toBe(403)
    const body = await res.json()
    expect(body.success).toBe(false)
    expect(mock.create).not.toHaveBeenCalled()
  })

  it('always runs non-destructively even if override flags are passed in query or body', async () => {
    const mock = createStatefulMockPayload()

    // First run seeds all pages
    const firstRes = await (seedPagesEndpoint.handler as any)({
      user: { role: 'admin' },
      payload: mock.payload,
      query: {},
      json: async () => ({}),
    })
    expect(firstRes.status).toBe(200)
    const firstBody = await firstRes.json()
    expect(firstBody.success).toBe(true)
    expect(firstBody.created.length).toBeGreaterThan(0)

    // Customize an existing page title/layout & settings slug
    const homePage = (mock.store.pages ?? []).find((p) => p.slug === 'home')
    expect(homePage).toBeDefined()
    homePage!.layout = [{ blockType: 'customHero', title: 'Keep Me' }]
    mock.globals.settings = { ...(mock.globals.settings ?? {}), cartSlug: 'my-basket' }
    mock.clearSpies()

    // Second run with hostile override flags in both query and body must still skip everything
    const secondRes = await (seedPagesEndpoint.handler as any)({
      user: { role: 'editor' },
      payload: mock.payload,
      query: { override: 'true', overwriteLayouts: 'true', all: 'true' },
      json: async () => ({ override: true, overwriteLayouts: true, all: true }),
    })
    expect(secondRes.status).toBe(200)
    const secondBody = await secondRes.json()
    expect(secondBody.success).toBe(true)
    expect(secondBody.created).toHaveLength(0)
    expect(secondBody.skipped.length).toBeGreaterThan(0)

    expect(
      mock.create.mock.calls.filter(([args]) => ['pages', 'page-templates'].includes(args.collection)),
    ).toHaveLength(0)
    expect(
      mock.update.mock.calls.filter(([args]) => ['pages', 'page-templates'].includes(args.collection)),
    ).toHaveLength(0)
    expect(mock.updateGlobal).not.toHaveBeenCalled()
    expect(homePage!.layout).toEqual([{ blockType: 'customHero', title: 'Keep Me' }])
    expect(mock.globals.settings.cartSlug).toBe('my-basket')
  })
})

describe('seedContentEndpoint (Website Status Non-Destructive Content Seed)', () => {
  it('rejects unauthorized callers (403) and invalid targets (400)', async () => {
    const mock = createStatefulMockPayload()

    const unauthRes = await (seedContentEndpoint.handler as any)({
      user: { role: 'member' },
      payload: mock.payload,
      query: {},
      json: async () => ({ target: 'products' }),
    })
    expect(unauthRes.status).toBe(403)

    const badTargetRes = await (seedContentEndpoint.handler as any)({
      user: { role: 'admin' },
      payload: mock.payload,
      query: {},
      json: async () => ({ target: 'all' }),
    })
    expect(badTargetRes.status).toBe(400)
    expect(mock.create).not.toHaveBeenCalled()
  })

  it('seeds products, services (without fake bookings), and posts strictly by missing title/name and never updates or deletes existing docs', async () => {
    const mock = createStatefulMockPayload({
      categories: [
        // Existing category missing parent/rootSlug — must NOT be updated non-destructively
        { id: 'cat-existing', title: 'Electronics', slug: 'electronics' },
      ],
      products: [
        // Same title with a custom slug — must be skipped and untouched
        {
          id: 'prod-existing',
          title: 'Wireless Noise-Canceling Headphones',
          slug: 'custom-headphones-slug',
          inventory: 99,
        },
      ],
      services: [
        // Same name — must be skipped and untouched
        {
          id: 'srv-existing',
          name: 'Comprehensive Cardiology Consultation & ECG',
          priceInUSD: 99999,
        },
      ],
      posts: [
        // Same title with a custom slug — must be skipped and untouched
        {
          id: 'post-existing',
          title: 'Sample Post 1 — Platform & Development Update',
          slug: 'my-custom-post-1',
        },
      ],
    })

    // Seed products with hostile override flags
    const prodRes = await (seedContentEndpoint.handler as any)({
      user: { role: 'admin' },
      payload: mock.payload,
      query: { override: 'true' },
      json: async () => ({ target: 'products', override: true }),
    })
    expect(prodRes.status).toBe(200)
    const prodBody = await prodRes.json()
    expect(prodBody.success).toBe(true)
    expect(prodBody.created.length).toBeGreaterThan(0)
    expect(prodBody.skipped).toContain('Product: Wireless Noise-Canceling Headphones')
    expect(mock.update).not.toHaveBeenCalled()
    expect(mock.delete).not.toHaveBeenCalled()
    expect((mock.store.products ?? []).find((p) => p.id === 'prod-existing')?.inventory).toBe(99)
    expect((mock.store.categories ?? []).find((c) => c.id === 'cat-existing')?.parent).toBeUndefined()

    mock.clearSpies()

    // Seed services with hostile override flags (and must not create fake bookings)
    const srvRes = await (seedContentEndpoint.handler as any)({
      user: { role: 'editor' },
      payload: mock.payload,
      query: { override: 'true' },
      json: async () => ({ target: 'services', override: true }),
    })
    expect(srvRes.status).toBe(200)
    const srvBody = await srvRes.json()
    expect(srvBody.success).toBe(true)
    expect(srvBody.skipped).toContain('Service: Comprehensive Cardiology Consultation & ECG')
    expect(mock.update).not.toHaveBeenCalled()
    expect(mock.delete).not.toHaveBeenCalled()
    expect((mock.store.services ?? []).find((s) => s.id === 'srv-existing')?.priceInUSD).toBe(99999)
    expect(mock.store.reservations ?? []).toHaveLength(0)

    mock.clearSpies()

    // Seed posts with hostile override flags
    const postRes = await (seedContentEndpoint.handler as any)({
      user: { role: 'admin' },
      payload: mock.payload,
      query: { override: 'true' },
      json: async () => ({ target: 'posts', override: true }),
    })
    expect(postRes.status).toBe(200)
    const postBody = await postRes.json()
    expect(postBody.success).toBe(true)
    expect(postBody.skipped).toContain('Post: Sample Post 1 — Platform & Development Update')
    expect(mock.update).not.toHaveBeenCalled()
    expect(mock.delete).not.toHaveBeenCalled()
    expect((mock.store.posts ?? []).find((p) => p.id === 'post-existing')?.slug).toBe(
      'my-custom-post-1',
    )

    // Re-running products must perform zero creates and zero updates (including variants)
    mock.clearSpies()
    const prodRes2 = await (seedContentEndpoint.handler as any)({
      user: { role: 'admin' },
      payload: mock.payload,
      query: {},
      json: async () => ({ target: 'products' }),
    })
    expect(prodRes2.status).toBe(200)
    expect(mock.create).not.toHaveBeenCalled()
    expect(mock.update).not.toHaveBeenCalled()
    expect(mock.delete).not.toHaveBeenCalled()
  })
})
