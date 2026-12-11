import type { Config, Plugin, TaskConfig } from 'payload'
import { createAgentStatusEndpoint } from './agent/endpoints/agentStatusEndpoint'
import { createAuditEndpoint } from './agent/endpoints/auditEndpoint'
import { createHealthEndpoint } from './agent/endpoints/healthEndpoint'
import { createHeartbeatNowEndpoint } from './agent/endpoints/heartbeatNowEndpoint'
import { createPairEndpoint } from './agent/endpoints/pairEndpoint'
import { createSsoCallbackEndpoints } from './agent/endpoints/ssoCallbackEndpoint'
import { createSummaryEndpoint } from './agent/endpoints/summaryEndpoint'
import { createAgentSettingsGlobal } from './agent/globals/AgentSettings'
import { buildHeartbeatTask } from './agent/jobs/heartbeatTask'
import {
  MULTISITES_DASHBOARD_VIEW_PATH,
  MULTISITES_EVENTS_VIEW_PATH,
  MULTISITES_NAV_LINK_PATH,
  MULTISITES_OVERVIEW_WIDGET_PATH,
  MULTISITES_OVERVIEW_WIDGET_SLUG,
  MULTISITES_SECURITY_VIEW_PATH,
  MULTISITES_SITE_DETAIL_VIEW_PATH,
} from './export/admin'
import { createHealthChecksCollection } from './hub/collections/HealthChecks'
import { createManagedSitesCollection } from './hub/collections/ManagedSites'
import { createNetworkAuditLogsCollection } from './hub/collections/NetworkAuditLogs'
import { createNetworkEventsCollection } from './hub/collections/NetworkEvents'
import { createSecurityIncidentsCollection } from './hub/collections/SecurityIncidents'
import { createAcknowledgeEventEndpoint } from './hub/endpoints/acknowledgeEvent'
import { createCompletePairingEndpoint } from './hub/endpoints/completePairing'
import { createGeneratePairingTokenEndpoint } from './hub/endpoints/generatePairingToken'
import { createIngestEventEndpoint } from './hub/endpoints/ingestEvent'
import { createIngestHeartbeatEndpoint } from './hub/endpoints/ingestHeartbeat'
import { createIngestIncidentEndpoint } from './hub/endpoints/ingestIncident'
import { createLaunchSsoEndpoint } from './hub/endpoints/launchSso'
import { createLiveSnapshotEndpoint } from './hub/endpoints/liveSnapshot'
import { createSitePreviewEndpoint } from './hub/endpoints/sitePreview'
import { createTriageIncidentEndpoint } from './hub/endpoints/triageIncident'
import { createViewerPingEndpoint } from './hub/endpoints/viewerPing'
import { createHubSettingsGlobal } from './hub/globals/HubSettings'
import { buildPollSitesTask } from './hub/jobs/pollSitesTask'
import { buildPruneHistoryTask } from './hub/jobs/pruneHistoryTask'
import { registerMultisitesNotificationTemplates } from './hub/realtime/templates'
import {
  MULTISITES_CUSTOM_CONFIG_KEY,
  type MultisitesPluginOptions,
} from './types'
import { normalizeMultisitesOptions } from './utils/config'

export const multisitesPlugin =
  (incoming: MultisitesPluginOptions): Plugin =>
  (config: Config): Config => {
    const options = normalizeMultisitesOptions(incoming)
    if (!options.enabled) return config

    const includesHub = options.role === 'hub' || options.role === 'both'
    const includesAgent = options.role === 'agent' || options.role === 'both'

    const applyHidden = <T extends { admin?: Record<string, any> }>(item: T): T =>
      options.hidden
        ? {
            ...item,
            admin: {
              ...(item.admin ?? {}),
              hidden: true,
            },
          }
        : item

    const custom: Record<string, unknown> = {
      ...(config.custom ?? {}),
      [MULTISITES_CUSTOM_CONFIG_KEY]: options,
    }

    const collections = [...(config.collections ?? [])]
    const globals = [...(config.globals ?? [])]
    const endpoints = [...(config.endpoints ?? [])]
    const tasks: TaskConfig[] = [...(config.jobs?.tasks ?? [])]

    if (includesHub) {
      collections.push(
        applyHidden(createManagedSitesCollection(options)),
        applyHidden(createHealthChecksCollection(options)),
        applyHidden(createNetworkEventsCollection(options)),
        applyHidden(createSecurityIncidentsCollection(options)),
        applyHidden(createNetworkAuditLogsCollection(options)),
      )
      globals.push(applyHidden(createHubSettingsGlobal(options)))
      endpoints.push(
        createIngestHeartbeatEndpoint(),
        createIngestEventEndpoint(),
        createAcknowledgeEventEndpoint(),
        createIngestIncidentEndpoint(),
        createTriageIncidentEndpoint(),
        createCompletePairingEndpoint(),
        createGeneratePairingTokenEndpoint(),
        createViewerPingEndpoint(),
        createLiveSnapshotEndpoint(),
        createSitePreviewEndpoint(),
        createLaunchSsoEndpoint(),
      )
      tasks.push(
        buildPollSitesTask(options.hub.pollIntervalMinutes),
        buildPruneHistoryTask(),
      )
    }

    if (includesAgent) {
      if (options.agent.useDbConfig !== false) {
        globals.push(applyHidden(createAgentSettingsGlobal(options)))
      }
      endpoints.push(
        createHealthEndpoint(),
        createSummaryEndpoint(),
        createAuditEndpoint(),
        createPairEndpoint(),
        createAgentStatusEndpoint(),
        createHeartbeatNowEndpoint(),
        ...createSsoCallbackEndpoints(),
      )
      tasks.push(buildHeartbeatTask(options.agent.heartbeatIntervalMinutes))
    }

    let admin: Config['admin'] = {
      ...(config.admin ?? {}),
      custom: {
        ...(((config.admin as Record<string, any> | undefined)?.custom as
          | Record<string, unknown>
          | undefined) ?? {}),
        multisitesDateDisplay: options.dateDisplay,
      },
    }
    if (includesHub && !options.hidden) {
      const existingComponents = config.admin?.components ?? {}
      const beforeNavLinks = [...(existingComponents.beforeNavLinks ?? [])]
      if (!beforeNavLinks.includes(MULTISITES_NAV_LINK_PATH)) {
        beforeNavLinks.push(MULTISITES_NAV_LINK_PATH)
      }

      const views: Record<string, any> = {
        ...(existingComponents.views ?? {}),
        multisitesDashboard: {
          Component: MULTISITES_DASHBOARD_VIEW_PATH,
          path: '/multisites',
          exact: true,
        },
        multisitesSiteDetail: {
          Component: MULTISITES_SITE_DETAIL_VIEW_PATH,
          path: '/multisites/sites/:siteId',
          exact: true,
        },
        multisitesEvents: {
          Component: MULTISITES_EVENTS_VIEW_PATH,
          path: '/multisites/events',
          exact: true,
        },
        multisitesSecurity: {
          Component: MULTISITES_SECURITY_VIEW_PATH,
          path: '/multisites/security',
          exact: true,
        },
      }

      const existingDashboard = (config.admin as any)?.dashboard
      let nextDashboard = existingDashboard

      if (!options.hidden) {
        const existingWidgets = Array.isArray(existingDashboard?.widgets)
          ? [...existingDashboard.widgets]
          : []

        if (!existingWidgets.some((w: any) => w?.slug === MULTISITES_OVERVIEW_WIDGET_SLUG)) {
          existingWidgets.push({
            slug: MULTISITES_OVERVIEW_WIDGET_SLUG,
            label: ({ i18n }: { i18n?: { language?: string } }) =>
              i18n?.language?.toLowerCase().startsWith('ar')
                ? 'نظرة عامة على شبكة المواقع'
                : 'Network Hub Overview',
            Component: MULTISITES_OVERVIEW_WIDGET_PATH,
            minWidth: 'medium',
            maxWidth: 'full',
          })
        }

        const insertWidgetIntoLayout = (items: unknown): any[] => {
          const list = Array.isArray(items) ? [...items] : []
          if (list.some((item: any) => item?.widgetSlug === MULTISITES_OVERVIEW_WIDGET_SLUG)) {
            return list
          }
          const entry = { widgetSlug: MULTISITES_OVERVIEW_WIDGET_SLUG, width: 'full' }
          const insertIndex = (list[0] as any)?.widgetSlug === 'welcome' ? 1 : 0
          list.splice(insertIndex, 0, entry)
          return list
        }

        const origDefaultLayout = existingDashboard?.defaultLayout
        let defaultLayout: any
        if (typeof origDefaultLayout === 'function') {
          defaultLayout = (args: any) => {
            const res = origDefaultLayout(args)
            if (res && typeof (res as PromiseLike<any>).then === 'function') {
              return (res as PromiseLike<any>).then(insertWidgetIntoLayout)
            }
            return insertWidgetIntoLayout(res)
          }
        } else if (Array.isArray(origDefaultLayout)) {
          defaultLayout = insertWidgetIntoLayout(origDefaultLayout)
        } else {
          defaultLayout = [
            { widgetSlug: MULTISITES_OVERVIEW_WIDGET_SLUG, width: 'full' },
            { widgetSlug: 'collections', width: 'full' },
          ]
        }

        nextDashboard = {
          ...(existingDashboard ?? {}),
          widgets: existingWidgets,
          defaultLayout,
        }
      }

      admin = {
        ...admin,
        components: {
          ...existingComponents,
          beforeNavLinks,
          views,
        },
        ...(nextDashboard !== undefined ? { dashboard: nextDashboard as any } : {}),
      }
    }

    const existingOnInit = config.onInit
    const onInit = async (payload: Parameters<NonNullable<Config['onInit']>>[0]) => {
      if (existingOnInit) {
        await existingOnInit(payload)
      }

      if (includesHub) {
        await registerMultisitesNotificationTemplates()

        // Optional local demo/self-monitoring bootstrap when role === 'both'
        if (options.role === 'both' && options.selfSiteUrl && options.agent.siteId) {
          try {
            const existing = await payload.find({
              collection: 'multisites-sites' as any,
              where: { siteId: { equals: options.agent.siteId } },
              limit: 1,
              overrideAccess: true,
            })

            if (!existing?.docs?.length && options.agent.signingSecret) {
              await (payload.create as any)({
                collection: 'multisites-sites',
                data: {
                  name: 'Local Demo Site (Self)',
                  siteId: options.agent.siteId,
                  url: options.selfSiteUrl.replace(/\/+$/, ''),
                  environment: 'development',
                  clientGroup: 'Internal Demo',
                  status: 'online',
                  signingSecretEncrypted: options.agent.signingSecret,
                  ssoEnabled: options.agent.sso.enabled !== false,
                  pollEnabled: true,
                },
                overrideAccess: true,
              })
            }
          } catch {
            // Non-blocking: ignore if collections are still migrating
          }
        }
      }
    }

    return {
      ...config,
      custom,
      admin,
      collections,
      globals,
      endpoints,
      onInit,
      jobs: {
        ...config.jobs,
        tasks,
      },
    }
  }

export default multisitesPlugin
