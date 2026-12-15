import 'only-server'

import { headers } from 'next/headers'
import type { Payload } from 'payload'
import { getResolvedPayload } from '../../core/utils/getResolvedPayload'
import { getRequestLocale } from '../../core/utils/getRequestLocale'
import { getRequestCurrency } from '../../core/utils/getRequestCurrency'
import { isRtlLocale } from '../../core/utils/localeRegistry'
import { getCachedGlobal } from '../../export/payload'
import {
  appSettingsCache,
  getActiveCurrencyCache,
  type PublicAppSettings,
} from '../../essentials/actions/getAppSettings'
import { authSettingsCache } from '../../auth/getAuthSettings'
import { getPageUrls } from '../../core/services/pageUrls.service'
import {
  getHeaderData,
  type AsaasHeaderData,
  type GetHeaderDataOptions,
} from '../../content/helpers/getHeaderData'
import {
  getFooterData,
  type AsaasFooterData,
  type GetFooterDataOptions,
} from '../../content/helpers/getFooterData'
import { getThemeData, type GetThemeDataOptions } from '../../theme/getThemeData'
import {
  getItemPrice,
  type GetItemPriceServerOptions,
} from '../../payments/currency/getItemPrice.service'
import { SELLABLE_PRODUCT_WHERE } from '../../ecommerce/utils/sellable'
import { withPublishedWhereIfDrafts } from '../../content/utils/drafts'
import { buildExtendedPageUrls } from '../themeTokens'
import type { CollectionQueryOptions, ExtendedPageUrls, PaginatedListResponse } from '../types'

export interface ServerFindOptions extends Omit<CollectionQueryOptions, 'signal'> {
  /** Override access control (defaults to `false` so Payload ACL is always enforced). */
  overrideAccess?: boolean
  /** Explicit Payload user (when omitted, automatically resolves from request cookies). */
  user?: any
}

export interface ServerByIdOptions {
  depth?: number
  locale?: string
  draft?: boolean
  overrideAccess?: boolean
  user?: any
}

/**
 * Creates a unified, server-only SDK instance for React Server Component blocks,
 * custom `Header.tsx`, and custom `Footer.tsx`.
 *
 * Automatically resolves Payload, active locale, currency, and the authenticated
 * user while keeping access control (`overrideAccess: false`) safe by default.
 */
export function createAsaasServer(options?: { payload?: Payload }) {
  const resolvePayload = async (): Promise<Payload> => {
    if (options?.payload) return options.payload
    return getResolvedPayload()
  }

  const resolveCurrentUser = async (payload?: Payload): Promise<any | null> => {
    try {
      const p = payload ?? (await resolvePayload())
      const hdrs = await headers()
      const res = await p.auth({ headers: hdrs })
      return res?.user ?? null
    } catch {
      return null
    }
  }

  const resolveLocaleSafe = async (explicit?: string): Promise<string> => {
    if (explicit) return explicit
    try {
      return await getRequestLocale()
    } catch {
      return 'en'
    }
  }

  const context = async (opts?: { locale?: string }) => {
    const [locale, currencyFromCookie, siteSettings, coreUrls, user] = await Promise.all([
      resolveLocaleSafe(opts?.locale),
      getRequestCurrency().catch(() => undefined),
      appSettingsCache().catch(() => null),
      getPageUrls().catch(() => null),
      resolveCurrentUser().catch(() => null),
    ])

    const currency =
      currencyFromCookie ||
      (await getActiveCurrencyCache().catch(() => siteSettings?.defaultCurrency || 'USD')) ||
      'USD'
    const urls: ExtendedPageUrls = buildExtendedPageUrls(coreUrls, siteSettings)

    return {
      locale,
      dir: (isRtlLocale(locale) ? 'rtl' : 'ltr') as 'ltr' | 'rtl',
      isRtl: isRtlLocale(locale),
      currency,
      settings: siteSettings,
      urls,
      user,
      isAuthenticated: Boolean(user),
    }
  }

  const collections = {
    async find<T = any>(
      collection: string,
      opts?: ServerFindOptions,
    ): Promise<PaginatedListResponse<T>> {
      const payload = await resolvePayload()
      const locale = await resolveLocaleSafe(opts?.locale)
      const user =
        opts?.user !== undefined ? opts.user : await resolveCurrentUser(payload)

      return (await payload.find({
        collection: collection as any,
        where: opts?.where as any,
        sort: opts?.sort,
        limit: opts?.limit,
        page: opts?.page,
        depth: opts?.depth ?? 2,
        locale: locale as any,
        draft: opts?.draft,
        select: opts?.select as any,
        pagination: opts?.pagination,
        user,
        overrideAccess: opts?.overrideAccess ?? false,
      })) as unknown as PaginatedListResponse<T>
    },

    async findById<T = any>(
      collection: string,
      id: string | number,
      opts?: ServerByIdOptions,
    ): Promise<T | null> {
      const payload = await resolvePayload()
      const locale = await resolveLocaleSafe(opts?.locale)
      const user =
        opts?.user !== undefined ? opts.user : await resolveCurrentUser(payload)

      try {
        return (await payload.findByID({
          collection: collection as any,
          id: String(id),
          depth: opts?.depth ?? 2,
          locale: locale as any,
          draft: opts?.draft,
          user,
          overrideAccess: opts?.overrideAccess ?? false,
        })) as T
      } catch {
        return null
      }
    },

    async findBySlug<T = any>(
      collection: string,
      slug: string,
      opts?: ServerByIdOptions,
    ): Promise<T | null> {
      const res = await collections.find<T>(collection, {
        where: { slug: { equals: slug } },
        limit: 1,
        depth: opts?.depth ?? 2,
        locale: opts?.locale,
        draft: opts?.draft,
        overrideAccess: opts?.overrideAccess,
        user: opts?.user,
      })
      return res.docs?.[0] ?? null
    },
  }

  const globalsApi = {
    async get<T = any>(
      slug: string,
      opts?: { depth?: number; locale?: string; cached?: boolean },
    ): Promise<T | null> {
      const locale = await resolveLocaleSafe(opts?.locale)
      const depth = opts?.depth ?? 1
      if (opts?.cached !== false && !options?.payload) {
        return (await getCachedGlobal(slug, depth)(locale).catch(() => null)) as T | null
      }
      const payload = await resolvePayload()
      return (await payload
        .findGlobal({
          slug: slug as any,
          depth,
          locale: locale as any,
        })
        .catch(() => null)) as T | null
    },
  }

  const products = {
    async list<T = any>(opts?: ServerFindOptions): Promise<PaginatedListResponse<T>> {
      const payload = await resolvePayload()
      const baseWhere = opts?.where
        ? { and: [SELLABLE_PRODUCT_WHERE, opts.where] }
        : SELLABLE_PRODUCT_WHERE
      const where = withPublishedWhereIfDrafts(payload, 'products', baseWhere, Boolean(opts?.draft))
      return collections.find<T>('products', {
        limit: 12,
        depth: 2,
        ...opts,
        where,
      })
    },

    async bySlug<T = any>(slug: string, opts?: ServerByIdOptions): Promise<T | null> {
      const payload = await resolvePayload()
      const where = withPublishedWhereIfDrafts(
        payload,
        'products',
        { slug: { equals: slug } },
        Boolean(opts?.draft),
      )
      const res = await collections.find<T>('products', {
        where,
        limit: 1,
        depth: opts?.depth ?? 2,
        locale: opts?.locale,
        draft: opts?.draft,
        overrideAccess: opts?.overrideAccess,
        user: opts?.user,
      })
      return res.docs?.[0] ?? null
    },
  }

  const services = {
    async list<T = any>(opts?: ServerFindOptions): Promise<PaginatedListResponse<T>> {
      const where = opts?.where
        ? { and: [{ active: { equals: true } }, opts.where] }
        : { active: { equals: true } }
      return collections.find<T>('services', {
        limit: 24,
        depth: 2,
        ...opts,
        where,
      })
    },

    async bySlug<T = any>(slug: string, opts?: ServerByIdOptions): Promise<T | null> {
      return collections.findBySlug<T>('services', slug, {
        depth: opts?.depth ?? 3,
        ...opts,
      })
    },
  }

  const posts = {
    async list<T = any>(opts?: ServerFindOptions): Promise<PaginatedListResponse<T>> {
      const payload = await resolvePayload()
      const where = withPublishedWhereIfDrafts(payload, 'posts', opts?.where, Boolean(opts?.draft))
      return collections.find<T>('posts', {
        sort: '-publishedAt',
        limit: 12,
        depth: 1,
        ...opts,
        where,
      })
    },

    async bySlug<T = any>(slug: string, opts?: ServerByIdOptions): Promise<T | null> {
      const payload = await resolvePayload()
      const where = withPublishedWhereIfDrafts(
        payload,
        'posts',
        { slug: { equals: slug } },
        Boolean(opts?.draft),
      )
      const res = await collections.find<T>('posts', {
        where,
        limit: 1,
        depth: opts?.depth ?? 2,
        locale: opts?.locale,
        draft: opts?.draft,
        overrideAccess: opts?.overrideAccess,
        user: opts?.user,
      })
      return res.docs?.[0] ?? null
    },
  }

  const faqs = {
    list<T = any>(opts?: ServerFindOptions): Promise<PaginatedListResponse<T>> {
      return collections.find<T>('faqs', { limit: 50, ...opts })
    },
  }

  const categories = {
    list<T = any>(rootSlug?: string, opts?: ServerFindOptions): Promise<PaginatedListResponse<T>> {
      const where = rootSlug
        ? opts?.where
          ? { and: [{ rootSlug: { equals: rootSlug } }, opts.where] }
          : { rootSlug: { equals: rootSlug } }
        : opts?.where
      return collections.find<T>('categories', {
        limit: 100,
        ...opts,
        where,
      })
    },
  }

  const profiles = {
    /**
     * Loads sanitized public profile data and unlocked badges for `/u/[userId]` without exposing private email PII.
     */
    async getPublic(
      userId: string | number,
      opts?: { locale?: string; includeBadges?: boolean },
    ): Promise<{
      user: {
        id: string
        name?: string | null
        createdAt?: string | null
        role?: string | null
      } | null
      profile: Record<string, any> | null
      badges: Array<{ id: string; name: string }>
    }> {
      const payload = await resolvePayload()
      const locale = await resolveLocaleSafe(opts?.locale)
      const loc = (locale === 'ar' ? 'ar' : 'en') as 'en' | 'ar'
      const cleanId = String(userId)

      const [foundUser, foundProfiles] = await Promise.all([
        payload
          .findByID({
            collection: 'users' as any,
            id: cleanId,
            depth: 0,
            locale: locale as any,
            overrideAccess: true,
          })
          .catch(() => null),
        payload
          .find({
            collection: 'profiles' as any,
            where: { user: { equals: cleanId } },
            limit: 1,
            depth: 1,
            locale: locale as any,
            overrideAccess: true,
          })
          .catch(() => ({ docs: [] })),
      ])

      if (!foundUser) {
        return { user: null, profile: null, badges: [] }
      }

      let badges: Array<{ id: string; name: string }> = []
      if (opts?.includeBadges !== false) {
        const badgeRes = await payload
          .find({
            collection: 'user-badge-progress' as any,
            where: {
              and: [{ user: { equals: cleanId } }, { unlocked: { equals: true } }],
            },
            depth: 1,
            limit: 20,
            overrideAccess: true,
          })
          .catch(() => ({ docs: [] }))

        badges = (badgeRes?.docs ?? [])
          .map((entry: any) => {
            const badgeDoc = typeof entry.badge === 'object' ? entry.badge : null
            const label =
              typeof badgeDoc?.name === 'string'
                ? badgeDoc.name
                : badgeDoc?.name?.[loc] || badgeDoc?.name?.en || null
            return label ? { id: String(entry.id), name: String(label) } : null
          })
          .filter((b): b is { id: string; name: string } => Boolean(b))
      }

      return {
        user: {
          id: String((foundUser as any).id),
          name: (foundUser as any).name ?? null,
          createdAt: (foundUser as any).createdAt ?? null,
          role: (foundUser as any).role ?? null,
        },
        profile: (foundProfiles?.docs?.[0] as Record<string, any>) ?? null,
        badges,
      }
    },
  }

  return {
    context,
    header: <THeader = any>(opts?: GetHeaderDataOptions): Promise<AsaasHeaderData<THeader>> =>
      getHeaderData<THeader>(opts),
    footer: <TFooter = any>(opts?: GetFooterDataOptions): Promise<AsaasFooterData<TFooter>> =>
      getFooterData<TFooter>(opts),
    settings: (): Promise<PublicAppSettings | null> => appSettingsCache(),
    authSettings: () => authSettingsCache(),
    theme: (opts?: GetThemeDataOptions) =>
      getThemeData(options?.payload ? { payload: options.payload, ...opts } : opts),
    urls: async (): Promise<ExtendedPageUrls> => {
      const [coreUrls, settings] = await Promise.all([getPageUrls(), appSettingsCache()])
      return buildExtendedPageUrls(coreUrls, settings)
    },
    pricing: {
      resolve: (item: unknown, opts?: GetItemPriceServerOptions) => getItemPrice(item, opts),
    },
    auth: {
      currentUser: () => resolveCurrentUser(),
    },
    collections,
    globals: globalsApi,
    products,
    services,
    posts,
    faqs,
    categories,
    profiles,
  }
}

export type AsaasServer = ReturnType<typeof createAsaasServer>

/**
 * Default server-only Asaas SDK singleton for RSC blocks, custom headers, and footers.
 */
export const asaasServer: AsaasServer = createAsaasServer()
