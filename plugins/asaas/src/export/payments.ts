import type { Config, Payload, Plugin, TaskConfig } from 'payload'
import { PaymentSettings } from '../payments/config'
import { Transactions } from '../payments/collections/Transactions'
import { Subscriptions } from '../payments/collections/Subscriptions'
import { Refunds } from '../payments/collections/Refunds'
import { StripeConnectedAccounts } from '../payments/collections/StripeConnectedAccounts'
import { MollieConnectedAccounts } from '../payments/collections/MollieConnectedAccounts'
import { stripeWebhookEndpoint } from '../payments/endpoints/stripeWebhook'
import { mollieWebhookEndpoint } from '../payments/endpoints/mollieWebhook'
import { stripeConnectStartEndpoint } from '../payments/endpoints/stripeConnectStart'
import { stripeConnectCallbackEndpoint } from '../payments/endpoints/stripeConnectCallback'
import { stripeConnectDisconnectEndpoint } from '../payments/endpoints/stripeConnectDisconnect'
import {
  expressConnectCallbackEndpoint,
  expressConnectDisconnectEndpoint,
  expressConnectStartEndpoint,
  expressConnectSwitchModeEndpoint,
} from '../payments/endpoints/expressConnect'
import { stripeCustomerPortalEndpoint } from '../payments/endpoints/stripeCustomerPortal'
import {
  buildFxSyncTask,
  FX_SYNC_DEFAULT_CRON,
  FX_SYNC_DEFAULT_QUEUE,
  FX_SYNC_TASK_SLUG,
} from '../payments/currency/fxSyncTask'

export interface PaymentsPluginOptions {
  disabled?: boolean
  collections?: {
    transactions?: boolean
    subscriptions?: boolean
    refunds?: boolean
    stripeConnect?: boolean
    mollieConnect?: boolean
  }
  globals?: {
    paymentSettings?: boolean
  }
  endpoints?: {
    stripeWebhook?: boolean
    mollieWebhook?: boolean
    stripeConnect?: boolean
    expressConnect?: boolean
    stripeCustomerPortal?: boolean
  }
  fxSync?: {
    enabled?: boolean
    /** Queue name for scheduled `asaas:fx-sync` jobs. Defaults to `'asaas-fx'`. */
    queue?: string
    /** Cron expression for `asaas:fx-sync`. Defaults to `'0 * * * *'` (hourly). */
    cron?: string
    /**
     * Register an in-process Payload `jobs.autoRun` runner for `queue`.
     * Defaults to `process.env.NODE_ENV !== 'production'` (matching `@bunyaan/payload-ai`);
     * on serverless production deployments, trigger via `POST /api/payload-jobs/run?queue=asaas-fx`
     * with `Authorization: Bearer ${CRON_SECRET}` or pass `autoRun: true` on persistent servers.
     */
    autoRun?: boolean
  }
}

export const asaasPaymentsPlugin =
  (options: PaymentsPluginOptions = {}): Plugin =>
  (incomingConfig: Config): Config => {
    if (options.disabled) return incomingConfig

    const config = { ...incomingConfig }

    if (!config.globals) config.globals = []
    if (!config.collections) config.collections = []
    if (!config.endpoints) config.endpoints = []

    // 1. Inject Global & Global Admin Test-Mode Warning Banner
    if (options.globals?.paymentSettings !== false) {
      if (!config.globals.some((g) => g.slug === PaymentSettings.slug)) {
        config.globals.push(PaymentSettings)
      }

      const bannerComponent =
        '@bunyaan/asaas/admin/StripeTestModeBannerServer#StripeTestModeBannerServer'
      const existingHeaders = config.admin?.components?.header ?? []
      const hasBanner = existingHeaders.some((entry) =>
        typeof entry === 'string'
          ? entry === bannerComponent
          : typeof entry === 'object' &&
            entry !== null &&
            'path' in entry &&
            (entry as any).path === bannerComponent,
      )
      if (!hasBanner) {
        config.admin = {
          ...(config.admin || {}),
          components: {
            ...(config.admin?.components || {}),
            header: [...existingHeaders, bannerComponent],
          },
        }
      }
    }

    // 2. Inject Collections
    if (options.collections?.transactions !== false) {
      if (!config.collections.some((c) => c.slug === Transactions.slug)) {
        config.collections.push(Transactions)
      }
    }
    if (options.collections?.subscriptions !== false) {
      if (!config.collections.some((c) => c.slug === Subscriptions.slug)) {
        config.collections.push(Subscriptions)
      }
    }
    if (options.collections?.refunds !== false) {
      if (!config.collections.some((c) => c.slug === Refunds.slug)) {
        config.collections.push(Refunds)
      }
    }
    if (options.collections?.stripeConnect !== false) {
      if (!config.collections.some((c) => c.slug === StripeConnectedAccounts.slug)) {
        config.collections.push(StripeConnectedAccounts)
      }
    }
    if (options.collections?.mollieConnect !== false) {
      if (!config.collections.some((c) => c.slug === MollieConnectedAccounts.slug)) {
        config.collections.push(MollieConnectedAccounts)
      }
    }

    // 3. Inject Endpoints
    const endpointsToInject = [
      options.endpoints?.stripeWebhook !== false ? stripeWebhookEndpoint : null,
      options.endpoints?.mollieWebhook !== false ? mollieWebhookEndpoint : null,
      options.endpoints?.stripeConnect !== false ? stripeConnectStartEndpoint : null,
      options.endpoints?.stripeConnect !== false ? stripeConnectCallbackEndpoint : null,
      options.endpoints?.stripeConnect !== false ? stripeConnectDisconnectEndpoint : null,
      options.endpoints?.expressConnect !== false ? expressConnectStartEndpoint : null,
      options.endpoints?.expressConnect !== false ? expressConnectCallbackEndpoint : null,
      options.endpoints?.expressConnect !== false ? expressConnectSwitchModeEndpoint : null,
      options.endpoints?.expressConnect !== false ? expressConnectDisconnectEndpoint : null,
      options.endpoints?.stripeCustomerPortal !== false ? stripeCustomerPortalEndpoint : null,
    ].filter(Boolean)

    for (const ep of endpointsToInject) {
      if (ep && !config.endpoints.some((e) => e.path === ep.path && e.method === ep.method)) {
        config.endpoints.push(ep)
      }
    }

    // 4. Inject Live FX Exchange Rate Sync Task (`asaas:fx-sync`)
    if (options.fxSync?.enabled !== false) {
      const fxQueue = options.fxSync?.queue || FX_SYNC_DEFAULT_QUEUE
      const fxCron = options.fxSync?.cron || FX_SYNC_DEFAULT_CRON
      const shouldAutoRun =
        options.fxSync?.autoRun !== undefined
          ? options.fxSync.autoRun
          : process.env['NODE_ENV'] !== 'production'

      const existingTasks: TaskConfig<any>[] = [...(config.jobs?.tasks ?? [])]
      if (!existingTasks.some((t) => t.slug === FX_SYNC_TASK_SLUG)) {
        existingTasks.push(buildFxSyncTask({ queue: fxQueue, cron: fxCron }))
      }

      const existingAutoRun = config.jobs?.autoRun
      config.jobs = {
        ...config.jobs,
        tasks: existingTasks,
        ...(shouldAutoRun && {
          autoRun: async (payload: Payload) => {
            const existing =
              typeof existingAutoRun === 'function'
                ? await existingAutoRun(payload)
                : (existingAutoRun ?? [])
            if (existing.some((entry) => entry.queue === fxQueue || entry.allQueues)) {
              return existing
            }
            return [...existing, { cron: fxCron, queue: fxQueue, limit: 5 }]
          },
        }),
      }
    }

    return config
  }

export default asaasPaymentsPlugin

// ── Re-exports ───────────────────────────────────────────────────────────────
export {
  resolvePrice,
  type CurrencyConversionMode,
  type PriceUnavailableReason,
  type ResolvePriceInput,
  type ResolvePriceResult,
} from '../payments/currency/resolvePrice'
export {
  resolveItemPrice,
  type ResolvedItemPrice,
  type ResolveItemPriceOptions,
} from '../payments/currency/resolveItemPrice'
export {
  buildFxSyncTask,
  FX_SYNC_DEFAULT_CRON,
  FX_SYNC_DEFAULT_QUEUE,
  FX_SYNC_TASK_SLUG,
  type BuildFxSyncTaskOptions,
} from '../payments/currency/fxSyncTask'
export {
  getActiveRatesAction,
  triggerFxSyncAction,
} from '../payments/currency/triggerFxSync.action'
export { PaymentSettings } from '../payments/config'
export { Transactions } from '../payments/collections/Transactions'
export { Subscriptions } from '../payments/collections/Subscriptions'
export { Refunds } from '../payments/collections/Refunds'
export { StripeConnectedAccounts } from '../payments/collections/StripeConnectedAccounts'
export { MollieConnectedAccounts } from '../payments/collections/MollieConnectedAccounts'
export { PaymentMethodTabs } from '../payments/PaymentMethodTabs'
export { ConnectStripeButton } from '../payments/ConnectStripeButton'
export {
  PaymentSettingsProvider,
  usePaymentSettings,
  type PublicPaymentSettings,
} from '../payments/PaymentSettings.provider'
export {
  CurrencyProvider,
  useCurrency,
  useOptionalCurrency,
  type CurrencyContextType,
  type ClientPriceResult,
  type ClientResolvePriceOptions,
} from '../essentials/providers/Currency.provider'
export { getPaymentSettings, getPaymentSettingsCache } from '../payments/getPaymentSettings'
export { registerAdapters } from '../payments/adapters/registerAdapters'
export { ASAAS_SLUGS } from '../payments/adapters/asaas/constants'
export {
  getMerchantStripeContext,
  resolveConnectedAccount,
} from '../payments/adapters/stripe/getStripeClient'
export { STRIPE_API_VERSION } from '../payments/adapters/stripe/constants'
export { stripeWebhookHandlers } from '../payments/adapters/stripe/web-hooks'
export { refundTransaction } from '../payments/adapters/stripe/refundTransaction.action'
export { getMollieContext } from '../payments/adapters/mollie/getMollieClient'
export { stripeWebhookEndpoint } from '../payments/endpoints/stripeWebhook'
export { mollieWebhookEndpoint } from '../payments/endpoints/mollieWebhook'
export { stripeConnectStartEndpoint } from '../payments/endpoints/stripeConnectStart'
export { stripeConnectCallbackEndpoint } from '../payments/endpoints/stripeConnectCallback'
export { stripeConnectDisconnectEndpoint } from '../payments/endpoints/stripeConnectDisconnect'
export {
  expressConnectStartEndpoint,
  expressConnectCallbackEndpoint,
  expressConnectSwitchModeEndpoint,
  expressConnectDisconnectEndpoint,
} from '../payments/endpoints/expressConnect'
export { stripeCustomerPortalEndpoint } from '../payments/endpoints/stripeCustomerPortal'
export { createStripePortalSession } from '../payments/adapters/stripe/createPortalSession.action'
export { requestGuestPortalLink } from '../payments/adapters/stripe/requestGuestPortalLink.action'
export { ManageSubscriptionButton } from '../payments/components/ManageSubscriptionButton'
export { generateSubscriptionKey } from '../payments/collections/Subscriptions'
export { signPortalToken, verifyPortalToken } from '../payments/utils/portalToken'
export { docToPayableItem } from '../payments/adapters/docToPayableItem'
export * from '../payments/types'
