import {
  DEFAULT_SAAS_CONNECT_URL,
  DEFAULT_SAAS_GATEWAY_URL,
  MANAGED_BILLING_PORTAL_URL,
  MANAGED_EARLY_ACCESS_URL,
  MANAGED_PRICING_TIERS,
  MANAGED_TIER_CATALOG,
  resolveManagedTierEntitlement,
  type ManagedTierEntitlement,
} from './managedPublic'

export {
  MANAGED_BILLING_PORTAL_URL,
  MANAGED_EARLY_ACCESS_URL,
  DEFAULT_SAAS_GATEWAY_URL,
  DEFAULT_SAAS_CONNECT_URL,
  MANAGED_TIER_CATALOG,
  MANAGED_PRICING_TIERS,
  resolveManagedTierEntitlement,
  type ManagedTierEntitlement,
}

/**
 * Server-side hardcoded connection configuration for Bunyaan Managed Cloud infrastructure
 * hosted on Dokploy (Billing Portal, Valkey rate-limit/quota store, Soketi WebSockets, Apprise).
 *
 * Valkey speaks the Redis RESP2 protocol (`redis://` / `rediss://`) so `MANAGED_CLOUD_CONFIG.redis`
 * works seamlessly with a Dokploy Valkey template or any Redis-compatible server.
 *
 * Replace the default credential placeholders before publishing to npm, or override per-environment
 * using the `BUNYAAN_MANAGED_*` environment variables in staging.
 */
export const MANAGED_CLOUD_CONFIG = {
  billingPortalUrl: process.env.BUNYAAN_BILLING_PORTAL_URL || MANAGED_BILLING_PORTAL_URL,
  gatewayUrl: process.env.BUNYAAN_SAAS_GATEWAY_URL || DEFAULT_SAAS_GATEWAY_URL,
  connectUrl: process.env.BUNYAAN_SAAS_CONNECT_URL || DEFAULT_SAAS_CONNECT_URL,
  redis: {
    url:
      process.env.BUNYAAN_MANAGED_VALKEY_URL ||
      process.env.BUNYAAN_MANAGED_REDIS_URL ||
      'redis://default:CHANGE_ME_VALKEY_PASSWORD@valkey.bunyaan.io:6379',
    restUrl:
      process.env.BUNYAAN_MANAGED_VALKEY_REST_URL ||
      process.env.BUNYAAN_MANAGED_REDIS_REST_URL ||
      '',
    restToken:
      process.env.BUNYAAN_MANAGED_VALKEY_REST_TOKEN ||
      process.env.BUNYAAN_MANAGED_REDIS_REST_TOKEN ||
      '',
    keyPrefix: 'bunyaan:rt',
    connectTimeoutMs: 1500,
  },
  soketi: {
    host: process.env.BUNYAAN_MANAGED_WS_HOST || 'ws.bunyaan.io',
    port: Number(process.env.BUNYAAN_MANAGED_WS_PORT || 443),
    forceTLS: process.env.BUNYAAN_MANAGED_WS_TLS !== 'false',
    cluster: process.env.BUNYAAN_MANAGED_WS_CLUSTER || 'mt1',
    appId: process.env.BUNYAAN_MANAGED_WS_APP_ID || 'bunyaan-cloud',
    appKey: process.env.BUNYAAN_MANAGED_WS_APP_KEY || 'bunyaan-public-key',
    appSecret: process.env.BUNYAAN_MANAGED_WS_APP_SECRET || '',
  },
  apprise: {
    url: process.env.BUNYAAN_MANAGED_APPRISE_URL || 'https://apprise.bunyaan.io',
    configKey: process.env.BUNYAAN_MANAGED_APPRISE_CONFIG_KEY || 'bunyaan-managed',
    bearerToken: process.env.BUNYAAN_MANAGED_APPRISE_TOKEN || '',
    telegramBotUsername:
      process.env.BUNYAAN_MANAGED_TELEGRAM_BOT || 'BunyaanNotificationsBot',
  },
} as const

export type ManagedCloudConfig = typeof MANAGED_CLOUD_CONFIG
