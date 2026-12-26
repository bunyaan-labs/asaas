import { Plugin } from 'payload'
import { betterAuth } from 'better-auth'
import {
  betterAuthCollections,
  createBetterAuthPlugin,
  payloadAdapter,
} from '@delmaredigital/payload-better-auth'
import { betterAuthOptions } from '@/auth/betterAuthOptions'
import { payloadRelatedItems } from 'payload-plugin-related-items'
import { getServerSideURL } from '@/core'
import { deepMerge } from '@/core/utils/deepMerge'
import {
  resolveBetterAuthCookiePrefix,
  resolvePayloadCookiePrefix,
  sanitizeCookiePrefix,
} from '../../auth/cookiePrefix'
import { getDefaultRegistrationRole } from '../../auth/roles'

export const betterAuthCollectionsOptions: Parameters<typeof betterAuthCollections>[0] = {
  customizeCollection(modelKey, collection) {
    return {
      ...collection,
      admin: {
        ...(collection.admin ?? {}),
        hidden: true,
      },
    }
  },
  adminGroup: '',
  betterAuthOptions: betterAuthOptions as any,
  skipCollections: ['user'],
  firstUserAdmin: {
    adminRole: 'admin',
    defaultRole: 'member',
    roleField: 'role',
  },
}

export function createDefaultBetterAuthPluginOptions(
  context: OtherPluginsContext = {},
): Parameters<typeof createBetterAuthPlugin>[0] {
  return {
    autoRegisterEndpoints: false,
    autoInjectAdminComponents: false,
    admin: {
      loginViewComponent: '@bunyaan/asaas/admin/LoginView#LoginView',
    },
    createAuth: (payload) => {
      const runtimeNextPublicServerUrlKey = ['NEXT_PUBLIC', 'SERVER_URL'].join('_')
      const rawServerUrl = (
        process.env[runtimeNextPublicServerUrlKey] ||
        process.env.NEXT_PUBLIC_SERVER_URL ||
        process.env.BETTER_AUTH_URL ||
        getServerSideURL() ||
        ''
      )
        .trim()
        .replace(/\/+$/, '')
      const serverUrl = rawServerUrl || 'http://localhost:3030'
      const isDev = process.env.NODE_ENV !== 'production'

      let serverHost = ''
      try {
        if (rawServerUrl) {
          serverHost = new URL(rawServerUrl).host
        }
      } catch {
        // ignore invalid URL format
      }

      const allowedHostsEnv = process.env.BETTER_AUTH_ALLOWED_HOSTS
      const rawAllowedHosts = allowedHostsEnv
        ? allowedHostsEnv
            .split(',')
            .map((h) => h.trim())
            .filter(Boolean)
        : []

      // Build unique set of allowed hosts
      const allowedHostsSet = new Set<string>(rawAllowedHosts)

      // Ensure the primary host from serverUrl is always allowed
      if (serverHost && rawAllowedHosts.length > 0) {
        allowedHostsSet.add(serverHost)
      }

      // In local development, always allow any localhost / 127.0.0.1 port (e.g. 3000, 3030, 3040)
      if (isDev && rawAllowedHosts.length > 0) {
        allowedHostsSet.add('localhost:*')
        allowedHostsSet.add('127.0.0.1:*')
      }

      // For any wildcard like "*.example.com", also allow the root domain "example.com"
      for (const host of Array.from(allowedHostsSet)) {
        if (host.startsWith('*.')) {
          const rootDomain = host.slice(2)
          if (rootDomain) allowedHostsSet.add(rootDomain)
        }
      }

      const allowedHosts = Array.from(allowedHostsSet)

      // Build trusted origins
      const trustedOriginsSet = new Set<string>()
      if (rawServerUrl) {
        trustedOriginsSet.add(rawServerUrl)
      }
      if (process.env.BETTER_AUTH_URL) {
        trustedOriginsSet.add(process.env.BETTER_AUTH_URL.trim().replace(/\/+$/, ''))
      }
      if (isDev) {
        trustedOriginsSet.add('http://localhost:*')
        trustedOriginsSet.add('http://127.0.0.1:*')
      }

      const extraOriginsEnv = process.env.BETTER_AUTH_TRUSTED_ORIGINS
      if (extraOriginsEnv) {
        extraOriginsEnv
          .split(',')
          .map((o) => o.trim().replace(/\/+$/, ''))
          .filter(Boolean)
          .forEach((o) => trustedOriginsSet.add(o))
      }

      for (const host of allowedHosts) {
        if (host.startsWith('*.')) {
          const rootDomain = host.slice(2)
          trustedOriginsSet.add(`https://${rootDomain}`)
          trustedOriginsSet.add(`http://${rootDomain}`)
          trustedOriginsSet.add(`https://${host}`)
        } else {
          trustedOriginsSet.add(`https://${host}`)
          trustedOriginsSet.add(`http://${host}`)
        }
      }

      const trustedOrigins = Array.from(trustedOriginsSet)

      const isHttps = serverUrl.startsWith('https://')

      const baseURLConfig =
        allowedHosts.length > 0
          ? {
              allowedHosts,
              protocol: (isHttps ? 'https' : 'http') as 'https' | 'http',
              ...(serverUrl ? { fallback: serverUrl } : {}),
            }
          : serverUrl || 'http://localhost:3030'

      const cookiePrefix = resolveBetterAuthCookiePrefix({
        explicitPrefix:
          (betterAuthOptions as any)?.advanced?.cookiePrefix || context?.betterAuthCookiePrefix,
        envPrefix: process.env.BETTER_AUTH_COOKIE_PREFIX,
        multisitesRole: context?.multisitesRole,
        serverUrl,
      })

      return betterAuth({
        ...betterAuthOptions,
        database: payloadAdapter({
          payloadClient: payload,
          adapterConfig: { idType: 'text', transaction: false },
        }),
        baseURL: baseURLConfig,
        ...(trustedOrigins.length > 0 ? { trustedOrigins } : {}),
        advanced: {
          ...(betterAuthOptions as any)?.advanced,
          trustedProxyHeaders: true,
          ...(cookiePrefix ? { cookiePrefix } : {}),
        },
      })
    },
  }
}

export const betterAuthPluginOptions: Parameters<typeof createBetterAuthPlugin>[0] =
  createDefaultBetterAuthPluginOptions()

/**
 * Automatically backfills the `issuer` column/field for existing Better Auth accounts.
 * Required when upgrading to Better Auth 1.7+ / @delmaredigital/payload-better-auth v0.11+,
 * where account identity is scoped by (issuer, accountId) instead of providerId alone.
 */
export async function backfillAccountIssuers(payload: any): Promise<void> {
  try {
    const db = payload?.db?.connection?.db
    if (!db) return

    const collections = await db
      .listCollections()
      .toArray()
      .catch(() => [])
    const collectionNames = collections.map((c: any) => c.name)
    const targetCollection = collectionNames.includes('accounts')
      ? 'accounts'
      : collectionNames.includes('account')
        ? 'account'
        : null

    if (!targetCollection) return

    const col = db.collection(targetCollection)

    // 1. Email/password credentials
    await col.updateMany(
      {
        providerId: 'credential',
        $or: [{ issuer: { $exists: false } }, { issuer: null }, { issuer: '' }],
      },
      { $set: { issuer: 'local:credential' } },
    )

    // 2. Built-in social providers declaring their own issuer
    await col.updateMany(
      {
        providerId: 'google',
        $or: [{ issuer: { $exists: false } }, { issuer: null }, { issuer: '' }],
      },
      { $set: { issuer: 'https://accounts.google.com' } },
    )

    await col.updateMany(
      {
        providerId: 'facebook',
        $or: [{ issuer: { $exists: false } }, { issuer: null }, { issuer: '' }],
      },
      { $set: { issuer: 'https://www.facebook.com' } },
    )

    await col.updateMany(
      {
        providerId: 'apple',
        $or: [{ issuer: { $exists: false } }, { issuer: null }, { issuer: '' }],
      },
      { $set: { issuer: 'https://appleid.apple.com' } },
    )

    // 3. Fallback for any other provider: 'local:oauth:<providerId>'
    const remaining = await col
      .find({
        $or: [{ issuer: { $exists: false } }, { issuer: null }, { issuer: '' }],
      })
      .toArray()
      .catch(() => [])

    for (const doc of remaining) {
      const providerId = doc.providerId || 'credential'
      const issuer = providerId === 'credential' ? 'local:credential' : `local:oauth:${providerId}`
      await col.updateOne({ _id: doc._id }, { $set: { issuer } }).catch(() => null)
    }
  } catch {
    // Non-blocking defensive backfill
  }
}

export const payloadRelatedItemsOptions: Parameters<typeof payloadRelatedItems>[0] = {
  collections: {
    posts: {
      fields: [{ name: 'keywords', weight: 1 }],
      recency: { field: 'publishedAt', halfLifeDays: 60 },
    },
    products: {
      fields: [
        { name: 'title', weight: 2 },
        { name: 'shortDescription', weight: 1.5 },
        { name: 'categories', weight: 2 },
      ],
      recency: { field: 'updatedAt', halfLifeDays: 90 },
    },
  },
}

export type BetterAuthPluginOptions = Parameters<typeof createBetterAuthPlugin>[0]
export type BetterAuthCollectionsOptions = Parameters<typeof betterAuthCollections>[0]
export type RelatedItemsPluginOptions = Parameters<typeof payloadRelatedItems>[0]

export type RelatedItemsPluginOverrides = Partial<Parameters<typeof payloadRelatedItems>[0]> & {
  extraCollections?: Record<string, any>
}

export interface OtherPluginsOverrides {
  betterAuth?:
    | boolean
    | Partial<BetterAuthPluginOptions>
    | ((defaults: BetterAuthPluginOptions) => BetterAuthPluginOptions)
  betterAuthCollections?:
    | boolean
    | Partial<BetterAuthCollectionsOptions>
    | ((defaults: BetterAuthCollectionsOptions) => BetterAuthCollectionsOptions)
  relatedItems?:
    | boolean
    | RelatedItemsPluginOverrides
    | ((defaults: RelatedItemsPluginOptions) => RelatedItemsPluginOptions)
}

export interface OtherPluginsContext {
  uploadCollections?: (string | { slug: string })[]
  multisitesRole?: 'hub' | 'agent' | 'both'
  betterAuthCookiePrefix?: string
  defaultRegistrationRole?: string
}

export const getOtherPlugins = (
  overrides: OtherPluginsOverrides = {},
  context: OtherPluginsContext = {},
): Plugin[] => {
  const plugins: Plugin[] = []

  // 1. Better Auth Collections
  if (overrides.betterAuth !== false && overrides.betterAuthCollections !== false) {
    const dynamicDefaultRole = context?.defaultRegistrationRole || getDefaultRegistrationRole()
    const contextualCollectionsOptions = {
      ...betterAuthCollectionsOptions,
      firstUserAdmin: {
        ...(typeof betterAuthCollectionsOptions.firstUserAdmin === 'object' &&
        betterAuthCollectionsOptions.firstUserAdmin !== null
          ? betterAuthCollectionsOptions.firstUserAdmin
          : {}),
        adminRole: 'admin',
        defaultRole: dynamicDefaultRole,
        roleField: 'role',
      },
    }
    let opts: any
    if (typeof overrides.betterAuthCollections === 'function') {
      opts = overrides.betterAuthCollections(contextualCollectionsOptions)
    } else if (
      typeof overrides.betterAuthCollections === 'object' &&
      overrides.betterAuthCollections !== null
    ) {
      opts = deepMerge(contextualCollectionsOptions, overrides.betterAuthCollections)
    } else {
      opts = contextualCollectionsOptions
    }
    plugins.push(betterAuthCollections(opts))
  }

  // 2. Better Auth Core Plugin
  if (overrides.betterAuth !== false) {
    const defaultBetterAuthPluginOptions = createDefaultBetterAuthPluginOptions(context)
    let opts: any
    if (typeof overrides.betterAuth === 'function') {
      opts = overrides.betterAuth(defaultBetterAuthPluginOptions)
    } else if (typeof overrides.betterAuth === 'object' && overrides.betterAuth !== null) {
      opts = deepMerge(defaultBetterAuthPluginOptions, overrides.betterAuth)
    } else {
      opts = defaultBetterAuthPluginOptions
    }
    plugins.push(async (incomingConfig) => {
      const authPlugin = createBetterAuthPlugin(opts)
      const config: any = await authPlugin(incomingConfig)
      const prevOnInit = config.onInit
      config.onInit = async (payload: any) => {
        await backfillAccountIssuers(payload)
        if (typeof prevOnInit === 'function') {
          await prevOnInit(payload)
        }
      }
      return config
    })
  }

  // 3. Related Items
  if (overrides.relatedItems !== false) {
    let opts: any
    if (typeof overrides.relatedItems === 'function') {
      opts = overrides.relatedItems(payloadRelatedItemsOptions)
    } else if (typeof overrides.relatedItems === 'object' && overrides.relatedItems !== null) {
      opts = deepMerge(payloadRelatedItemsOptions, overrides.relatedItems)
      if (overrides.relatedItems.extraCollections) {
        opts.collections = {
          ...(opts.collections || {}),
          ...overrides.relatedItems.extraCollections,
        }
      }
    } else {
      opts = payloadRelatedItemsOptions
    }
    plugins.push(payloadRelatedItems(opts))
  }

  return plugins
}

export const otherPlugins: Plugin[] = getOtherPlugins()

export {
  resolveBetterAuthCookiePrefix,
  resolvePayloadCookiePrefix,
  sanitizeCookiePrefix,
} from '../../auth/cookiePrefix'
