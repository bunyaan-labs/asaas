import type { TaskConfig } from 'payload'

export const FX_SYNC_TASK_SLUG = 'asaas:fx-sync' as const
export const FX_SYNC_DEFAULT_QUEUE = 'asaas-fx' as const
export const FX_SYNC_DEFAULT_CRON = '0 * * * *' as const

export interface BuildFxSyncTaskOptions {
  queue?: string
  cron?: string
}

/**
 * Builds the Payload Jobs Queue `asaas:fx-sync` task (`plan` §13.2, `money-contract.md` §11).
 *
 * Uses a dynamic `import('./fxSync.service')` inside `handler` so importing
 * `asaasPaymentsPlugin` from `@bunyaan/asaas/payments` never taints client bundles
 * with a top-level `only-server` import.
 */
export function buildFxSyncTask(options: BuildFxSyncTaskOptions = {}): TaskConfig<any> {
  const queue = options.queue || FX_SYNC_DEFAULT_QUEUE
  const cron = options.cron || FX_SYNC_DEFAULT_CRON

  return {
    slug: FX_SYNC_TASK_SLUG,
    interfaceName: 'TaskAsaasFxSync',
    label: 'Asaas · Sync Live FX Exchange Rates',
    schedule: [
      {
        cron,
        queue,
      },
    ],
    inputSchema: [
      {
        name: 'force',
        type: 'checkbox',
        defaultValue: false,
      },
    ],
    outputSchema: [
      {
        name: 'synced',
        type: 'checkbox',
      },
      {
        name: 'skipped',
        type: 'checkbox',
      },
      {
        name: 'base',
        type: 'text',
      },
      {
        name: 'rateCount',
        type: 'number',
      },
      {
        name: 'fetchedAt',
        type: 'text',
      },
      {
        name: 'error',
        type: 'text',
      },
    ],
    handler: async ({ input, req }) => {
      const force = Boolean((input as Record<string, unknown> | undefined)?.['force'])
      const settings = (await req.payload.findGlobal({
        slug: 'settings',
        depth: 0,
        overrideAccess: true,
      })) as unknown as Record<string, unknown> | null

      if (!force && settings?.['currencyConversionMode'] !== 'live_api') {
        return {
          output: {
            synced: false,
            skipped: true,
            base: typeof settings?.['defaultCurrency'] === 'string' ? settings['defaultCurrency'] : 'USD',
            rateCount: 0,
            fetchedAt: null,
            error: null,
          },
        }
      }

      const { syncFxRates } = await import('./fxSync.service')
      const result = await syncFxRates(req.payload, { force })

      return {
        output: {
          synced: result.synced,
          skipped: false,
          base: result.base,
          rateCount: result.rateCount,
          fetchedAt: result.fetchedAt,
          error: result.error,
        },
      }
    },
  }
}

