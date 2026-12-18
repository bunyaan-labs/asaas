import { createInterface } from 'node:readline/promises'
import { getPayload, type Payload } from 'payload'
import { seedPages, type SeedResult } from './seedPages'
import { seedMockData, type MockSeedResult } from './seedMockData'
import { seedProducts } from './seedProducts'
import { seedClinic } from './seedClinic'
import { seedPosts } from './seedPosts'
import { seedMedia } from './seedMedia'
import { seedWebsite } from './seedWebsite'
import { seedDefaultPageTemplates } from './seedDefaultPageTemplates'

export interface SeedAllOptions {
  pages?: boolean
  mock?: boolean
  demo?: boolean
  media?: boolean
  products?: boolean
  clinic?: boolean
  posts?: boolean
  postsCount?: number
  locale?: string
  override?: boolean
  overwriteLayouts?: boolean
  silent?: boolean
}

export interface MasterSeedResult {
  success: boolean
  pages?: SeedResult
  mock?: MockSeedResult
  products?: boolean
  clinic?: boolean
  posts?: boolean
  media?: boolean
  message: string
}

/**
 * Master Unified Seeder for Asaas Foundation.
 * Coordinates independent page seeding and mock content seeding.
 */
export async function seedAll(
  payload: Payload,
  options: SeedAllOptions = {},
): Promise<MasterSeedResult> {
  const log = options.silent ? () => {} : console.log

  log('================================================================')
  log('🌱 Starting Master Asaas Foundation Seeder...')
  log('================================================================')

  const shouldOverride = Boolean(options.override ?? options.overwriteLayouts)

  // 0. Default Page Templates (non-destructive unless override is enabled)
  log('🌱 Part 0: Seeding Default Page Templates...')
  try {
    await seedDefaultPageTemplates(payload, { override: shouldOverride })
  } catch (err) {
    log('⚠️  seedDefaultPageTemplates failed (non-critical):', err)
  }

  const shouldSeedPages = options.pages !== false
  const shouldSeedMock = options.mock !== false && options.demo !== false

  let pagesResult: SeedResult | undefined
  let mockResult: MockSeedResult | undefined

  // 1. Foundation Pages & System Globals
  if (shouldSeedPages) {
    log('🌱 Part 1: Seeding Asaas CMS Database Pages & Settings...')
    pagesResult = await seedPages(payload, {
      locale: options.locale,
      override: shouldOverride,
      overwriteLayouts: shouldOverride,
      silent: options.silent,
    })
  }

  // 2. Mock Content (Products with Variants, Services, Posts, Categories)
  if (shouldSeedMock) {
    log('🌱 Part 2: Seeding Asaas Mock Catalog, Services & Articles...')
    mockResult = await seedMockData(payload, {
      locale: options.locale,
      postsCount: options.postsCount,
      silent: options.silent,
      override: Boolean(options.override),
    })
  }

  log('\n================================================================')
  log('🎉 Asaas Platform Data Seeded Successfully!')
  log('================================================================')
  log('  📄 Dynamic Pages      : Core foundation & 2FA pages created')
  log('  🛍️ Products Catalog   : /products (with variations)')
  log('  🏥 Medical Services   : /services (with diverse appointment types)')
  log('  📅 Booking Portal     : /booking')
  log('  📰 Blog / Posts Feed  : /posts')
  log('  🔍 Search Page        : /search')
  log('  🛒 Cart Page          : /cart')
  log('  💳 Checkout Page      : /checkout')
  log('  👤 Account Page       : /account')
  log('  🔐 Login Page         : /login')
  log('  🎛️ Payload Admin      : /admin')
  log('================================================================\n')

  return {
    success: (pagesResult?.success ?? true) && (mockResult?.success ?? true),
    pages: pagesResult,
    mock: mockResult,
    message: 'Master Asaas seeding completed successfully.',
  }
}

export interface ParsedSeedFlags {
  all: boolean
  pages: boolean
  mock: boolean
  clinic: boolean
  products: boolean
  posts: boolean
  media: boolean
  website: boolean
  override: boolean
  overwriteLayouts: boolean
  help: boolean
  unknownFlags: string[]
  hasActionFlag: boolean
}

export interface SeedCliIO {
  isTTY?: boolean
  prompt?: (question: string) => Promise<string | null>
  log?: (message: string) => void
  error?: (message: string) => void
  exit?: (code: number) => never
  onAfterSeed?: (ctx: { payload: Payload; selection: ParsedSeedFlags }) => Promise<void> | void
}

type CanonicalSeedFlag =
  | 'all'
  | 'pages'
  | 'mock'
  | 'clinic'
  | 'products'
  | 'posts'
  | 'media'
  | 'website'
  | 'override'
  | 'overwrite-layouts'
  | 'help'

function normalizeSeedFlagToken(
  rawToken: string,
  options: { allowBare?: boolean } = {},
): CanonicalSeedFlag | 'unknown' | null {
  const trimmed = rawToken.trim()
  if (!trimmed || trimmed === '--') return null

  let key: string
  if (trimmed.startsWith('--')) {
    key = trimmed.slice(2).toLowerCase()
  } else if (trimmed.startsWith('-')) {
    key = trimmed.slice(1).toLowerCase()
  } else if (options.allowBare) {
    key = trimmed.toLowerCase()
  } else {
    return 'unknown'
  }

  switch (key) {
    case 'all':
      return 'all'
    case 'pages':
      return 'pages'
    case 'mock':
    case 'content':
    case 'data':
    case 'demo':
      return 'mock'
    case 'products':
      return 'products'
    case 'clinic':
    case 'services':
      return 'clinic'
    case 'posts':
      return 'posts'
    case 'media':
      return 'media'
    case 'website':
      return 'website'
    case 'override':
      return 'override'
    case 'overwrite-layouts':
    case 'force-layouts':
      return 'overwrite-layouts'
    case 'help':
    case 'h':
      return 'help'
    default:
      return 'unknown'
  }
}

export function parseSeedFlags(
  rawArgs: string[],
  options: { allowBare?: boolean } = {},
): ParsedSeedFlags {
  const flags: ParsedSeedFlags = {
    all: false,
    pages: false,
    mock: false,
    clinic: false,
    products: false,
    posts: false,
    media: false,
    website: false,
    override: false,
    overwriteLayouts: false,
    help: false,
    unknownFlags: [],
    hasActionFlag: false,
  }

  for (const token of rawArgs) {
    const normalized = normalizeSeedFlagToken(token, options)
    if (!normalized) continue
    if (normalized === 'unknown') {
      flags.unknownFlags.push(token)
      continue
    }
    switch (normalized) {
      case 'all':
        flags.all = true
        break
      case 'pages':
        flags.pages = true
        break
      case 'mock':
        flags.mock = true
        break
      case 'clinic':
        flags.clinic = true
        break
      case 'products':
        flags.products = true
        break
      case 'posts':
        flags.posts = true
        break
      case 'media':
        flags.media = true
        break
      case 'website':
        flags.website = true
        break
      case 'override':
        flags.override = true
        flags.overwriteLayouts = true
        break
      case 'overwrite-layouts':
        flags.overwriteLayouts = true
        break
      case 'help':
        flags.help = true
        break
    }
  }

  flags.hasActionFlag =
    flags.all ||
    flags.pages ||
    flags.mock ||
    flags.clinic ||
    flags.products ||
    flags.posts ||
    flags.media ||
    flags.website

  return flags
}

export function formatSeedOptionsHelp(): string {
  return `
Asaas Master Platform Seeder

Usage:
  pnpm seed <flag>          Run a specific seeder (for example: pnpm seed --all)
  pnpm seed                 Show options and prompt for a flag interactively
  npm run seed -- <flag>    Equivalent usage with npm

Available Flags (single '-' or '--' accepted, e.g. -all or --all):
  --all                Seed everything: CMS pages, templates, settings & mock data
  --pages              Seed only CMS database pages, templates & Website Settings
  --mock               Seed only mock data (products, variants, services & posts)
  --products           Seed only eCommerce data (categories, attributes, products & variants)
  --services, --clinic Seed only services data (specialists, schedules & bookings)
  --posts              Seed only 30 sample blog posts
  --media              Seed placeholder media assets into upload collections
  --website            Seed the bilingual (EN/AR) Asaas showcase website
  --help, -h           Show this help message

Optional Modifiers (by default existing records are skipped):
  --override           Overwrite existing seeded records/globals instead of skipping
  --overwrite-layouts  Overwrite existing CMS page layouts only (combine with --all or --pages)
`
}

const EXIT_PROMPT_VALUES = new Set(['exit', 'quit', 'cancel', 'q'])

/**
 * Resolves the seed CLI flag selection from argv or, when no action flag was
 * supplied, displays available options and prompts the user interactively.
 * Returns `null` when help was requested or the interactive prompt was cancelled.
 */
export async function resolveSeedCliSelection(
  rawArgs: string[],
  io: SeedCliIO = {},
): Promise<ParsedSeedFlags | null> {
  const log = io.log ?? console.log
  const logError = io.error ?? console.error
  const initial = parseSeedFlags(rawArgs)

  if (initial.unknownFlags.length > 0) {
    logError(`\n❌ Unknown seed flag(s): ${initial.unknownFlags.join(', ')}`)
    log(formatSeedOptionsHelp())
    throw new Error(`Unknown seed flag(s): ${initial.unknownFlags.join(', ')}`)
  }

  if (initial.help) {
    log(formatSeedOptionsHelp())
    return null
  }

  if (initial.hasActionFlag) {
    return initial
  }

  log(formatSeedOptionsHelp())

  const isInteractive = io.isTTY ?? Boolean(process.stdin.isTTY && process.stdout.isTTY)
  if (!isInteractive && !io.prompt) {
    logError(
      '❌ No seed flag was provided in a non-interactive terminal. Pass a flag such as --all, --pages, or --products.',
    )
    throw new Error('No seed flag provided.')
  }

  const rl = io.prompt ? null : createInterface({ input: process.stdin, output: process.stdout })
  const ask =
    io.prompt ??
    (async (question: string) => {
      try {
        return rl ? await rl.question(question) : null
      } catch {
        return null
      }
    })

  try {
    while (true) {
      const answer = await ask(
        'Enter seed flag (e.g. --all, --pages, --products) or "exit" to cancel: ',
      )
      if (answer === null) {
        log('Cancelled.')
        return null
      }
      const trimmed = answer.trim()
      if (EXIT_PROMPT_VALUES.has(trimmed.toLowerCase())) {
        log('Cancelled.')
        return null
      }
      if (!trimmed) {
        logError(
          '⚠️  Please enter a seed flag (for example: --all, --pages, --products), or "exit" to cancel.',
        )
        continue
      }

      const tokens = trimmed.split(/\s+/).filter(Boolean)
      const parsed = parseSeedFlags(tokens, { allowBare: true })
      parsed.override = parsed.override || initial.override
      parsed.overwriteLayouts =
        parsed.overwriteLayouts || parsed.override || initial.overwriteLayouts

      if (parsed.help) {
        log(formatSeedOptionsHelp())
        continue
      }
      if (parsed.unknownFlags.length > 0) {
        logError(
          `⚠️  Unknown option(s): ${parsed.unknownFlags.join(', ')}. Enter a valid flag or "exit" to cancel.`,
        )
        continue
      }
      if (!parsed.hasActionFlag) {
        logError(
          '⚠️  Modifier flags (--override / --overwrite-layouts) must be combined with a seed flag such as --all or --pages.',
        )
        continue
      }

      if (!parsed.override && !parsed.overwriteLayouts) {
        while (true) {
          const overrideAnswer = await ask(
            'Override existing records if found? (y/N): ',
          )
          if (overrideAnswer === null) {
            log('Cancelled.')
            return null
          }
          const normalizedAnswer = overrideAnswer.trim().toLowerCase()
          if (EXIT_PROMPT_VALUES.has(normalizedAnswer)) {
            log('Cancelled.')
            return null
          }
          if (
            normalizedAnswer === '' ||
            normalizedAnswer === 'n' ||
            normalizedAnswer === 'no' ||
            normalizedAnswer === 'false'
          ) {
            parsed.override = false
            break
          }
          if (
            normalizedAnswer === 'y' ||
            normalizedAnswer === 'yes' ||
            normalizedAnswer === 'true' ||
            normalizedAnswer === '--override' ||
            normalizedAnswer === '-override' ||
            normalizedAnswer === 'override'
          ) {
            parsed.override = true
            parsed.overwriteLayouts = true
            break
          }
          logError('⚠️  Please enter "y" (yes) or "n" (no), or "exit" to cancel.')
        }
      }

      return parsed
    }
  } finally {
    rl?.close()
  }
}

/**
 * Standard CLI runner for downstream apps and CI/CD terminal pipelines.
 * Parses CLI arguments (--all / -all, --pages, --mock, --products, --services / --clinic,
 * --posts, --media, --website, --overwrite-layouts, --help) and prompts interactively
 * when invoked without a seed flag.
 */
export async function runSeedCli(configPromise: any, io: SeedCliIO = {}): Promise<void> {
  const args = process.argv.slice(2)
  const exit = io.exit ?? ((code: number) => process.exit(code))
  let selection: ParsedSeedFlags | null

  try {
    selection = await resolveSeedCliSelection(args, io)
  } catch {
    return exit(1)
  }

  if (!selection) {
    return exit(0)
  }

  const resolvedConfig = await (typeof configPromise === 'function'
    ? configPromise()
    : configPromise)
  const payload = await getPayload({ config: resolvedConfig })

  try {
    if (selection.all) {
      await seedAll(payload, {
        override: selection.override,
        overwriteLayouts: selection.override || selection.overwriteLayouts,
      })
    } else {
      if (selection.pages) {
        console.log('🌱 Executing Part 1: Seeding CMS Dynamic Pages & Settings...')
        // Seed default page templates first (skip existing unless override is enabled)
        try {
          await seedDefaultPageTemplates(payload, { override: selection.override })
        } catch (err) {
          console.log('⚠️  seedDefaultPageTemplates failed (non-critical):', err)
        }
        await seedPages(payload, {
          override: selection.override,
          overwriteLayouts: selection.override || selection.overwriteLayouts,
        })
      }
      if (selection.website) {
        await seedWebsite(payload, { override: selection.override })
      }
      if (selection.mock) {
        console.log('🌱 Executing Part 2: Seeding Mock Products, Services & Posts...')
        await seedMockData(payload, { override: selection.override })
      }
      if (selection.clinic) {
        await seedClinic(payload, { override: selection.override })
      }
      if (selection.products) {
        await seedProducts(payload, { override: selection.override })
      }
      if (selection.posts) {
        await seedPosts(payload, { count: 30, override: selection.override })
      }
      if (selection.media) {
        await seedMedia(payload, { override: selection.override })
      }
    }

    if (io.onAfterSeed) {
      await io.onAfterSeed({ payload, selection })
    }

    return exit(0)
  } catch (err) {
    console.error('\n❌ Seeding terminated with error:', err)
    return exit(1)
  }
}
