import type { Config, Plugin, TaskConfig, Payload } from 'payload'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { resolveAIPluginOptions } from './options'
import type { AIPluginOptions, ResolvedAIOptions } from './options'
import { aiCollections } from '../collections'
import { AISettings } from '../globals/AISettings'
import { userAIPreferencesField } from '../collections/fields/userAIPreferences'
import { aiEndpoints } from '../endpoints'
import { aiTasks } from '../scheduling/tasks'
import { registerBuiltinAdapters } from '../providers/builtin/index'
import { registerKnowledgeSource } from '../knowledge/sources'
import { ingestKnowledge } from '../knowledge/ingest.service'

// Module-level guard — ensures built-in adapters are registered at most once
// per process, even if aiPlugin is mounted multiple times (e.g. in tests).
let _aiInitialized = false

// Admin component paths — must match the './client' export in package.json.
const COPILOT_PROVIDER = '@bunyaan/payload-ai/client#CopilotProvider'
const COPILOT_LAUNCHER = '@bunyaan/payload-ai/client#CopilotLauncher'
const AI_REVIEW_QUEUE_VIEW = '@bunyaan/payload-ai/admin/views/AIReviewQueueView#AIReviewQueueView'

/**
 * Curried Payload plugin — (options) => (config) => Config
 *
 * Usage:
 *   plugins: [aiPlugin({ ... })]
 *
 * The inner function is synchronous (Config → Config); Payload accepts both
 * sync and async plugins.
 */
export const aiPlugin =
  (incoming: AIPluginOptions = {}): Plugin =>
  (config: Config): Config => {
    if (incoming.enabled === false) return config

    // Register built-in adapters exactly once per process.
    if (!_aiInitialized) {
      registerBuiltinAdapters()
      _aiInitialized = true
    }

    const options: ResolvedAIOptions = resolveAIPluginOptions(incoming)
    const queue = options.scheduling.queue

    // 1. Store resolved options in config.custom so services can read them
    //    without going through the module boundary.
    const custom: Record<string, unknown> = {
      ...(config.custom ?? {}),
      aiPluginOptions: options,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- dynamic Payload spread type
      aiTools: [...((config.custom as any)?.aiTools ?? []), ...options.tools],
    }

    // 2. Inject AI preferences into the users collection.
    const collections = (config.collections ?? []).map((c) =>
      c.slug === options.usersCollection
        ? { ...c, fields: [...c.fields, userAIPreferencesField(options)] }
        : c,
    )

    // 3. Merge jobs — append tasks and optionally register an autoRun cron.
    const existingAutoRun = config.jobs?.autoRun
    const tasks: TaskConfig[] = [...(config.jobs?.tasks ?? []), ...aiTasks(options)]
    const jobs: Config['jobs'] = {
      ...config.jobs,
      tasks,
      ...(options.scheduling.autoRun && {
        autoRun: async (payload: Payload) => {
          const existing =
            typeof existingAutoRun === 'function'
              ? await existingAutoRun(payload)
              : (existingAutoRun ?? [])
          return [...existing, { cron: '* * * * *', queue, limit: 20 }]
        },
      }),
    }

    // 4. Admin components — built imperatively to avoid ternary union type issues
    //    with Payload's strict AdminViewConfig index signature.
    const existingComponents = config.admin?.components ?? {}

    const providers = [...(existingComponents.providers ?? []), COPILOT_PROVIDER]
    const actions = options.admin.launcher
      ? [...(existingComponents.actions ?? []), COPILOT_LAUNCHER]
      : [...(existingComponents.actions ?? [])]

    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- dynamic Payload spread type
    const views: any = { ...(existingComponents.views ?? {}) }
    if (options.admin.reviewQueue) {
      views['aiReview'] = {
        Component: AI_REVIEW_QUEUE_VIEW,
        path: '/ai-review',
        exact: true,
      }
    }

    const admin: Config['admin'] = {
      ...config.admin,
      custom: {
        ...((config.admin?.custom as Record<string, unknown> | undefined) ?? {}),
        aiDateDisplay: {
          defaultLocale: options.dateDisplay.defaultLocale,
          defaultFormat: options.dateDisplay.defaultFormat,
          preferenceKey: options.dateDisplay.preferenceKey,
        },
      },
      components: {
        ...existingComponents,
        providers,
        actions,
        views,
      },
    }

    // 5. Register the built-in knowledge pack and wrap onInit to trigger ingestion.
    const _knowledgeDir = join(
      dirname(fileURLToPath(import.meta.url)),
      '..',
      '..',
      '..',
      'knowledge',
    )
    let config2 = registerKnowledgeSource({ ...config } as Config, {
      id: 'payload-ai-builtin',
      label: 'Payload AI Built-in Guide',
      content: _knowledgeDir,
    })

    // Preserve any previously registered knowledgeSources from the assembled config.
    config2 = {
      ...config2,
      custom: {
        ...custom,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- dynamic Payload custom spread
        knowledgeSources: (config2.custom as any)?.knowledgeSources ?? [],
      },
    }

    const _existingOnInit = config.onInit
    const _newOnInit = async (payload: Payload) => {
      if (_existingOnInit) await _existingOnInit(payload)
      void ingestKnowledge(payload).catch((err) => {
        console.error('[payload-ai] knowledge ingest failed on init:', err)
      })
    }
    config2 = { ...config2, onInit: _newOnInit }

    // 6. Return the fully merged config (preserving config2.custom which includes knowledgeSources).
    return {
      ...config2,
      admin,
      jobs,
      collections: [...collections, ...aiCollections(options)],
      globals: [...(config.globals ?? []), AISettings(options)],
      endpoints: [...(config.endpoints ?? []), ...aiEndpoints(options)],
    }
  }
