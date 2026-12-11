import type { Payload, PayloadRequest } from 'payload'
import {
  MULTISITES_CUSTOM_CONFIG_KEY,
  type MultisitesAgentOptions,
  type MultisitesHubOptions,
  type MultisitesPluginOptions,
  type MultisitesRole,
} from '../types'

export interface NormalizedMultisitesOptions {
  enabled: boolean
  hidden: boolean
  role: MultisitesRole
  selfSiteUrl?: string
  agent: Required<Pick<MultisitesAgentOptions, 'useDbConfig' | 'heartbeatIntervalMinutes' | 'enableLiveVisitorPulse'>> &
    Omit<MultisitesAgentOptions, 'useDbConfig' | 'heartbeatIntervalMinutes' | 'enableLiveVisitorPulse'> & {
      sso: NonNullable<MultisitesAgentOptions['sso']>
    }
  hub: Required<Pick<MultisitesHubOptions, 'pollIntervalMinutes'>> &
    Omit<MultisitesHubOptions, 'pollIntervalMinutes'> & {
      realtime: Required<NonNullable<MultisitesHubOptions['realtime']>>
    }
  dateDisplay: {
    defaultLocale: string
    defaultFormat: string
    preferenceKey: string
  }
}

export function defaultIsAdminUser(user: unknown): boolean {
  if (!user || typeof user !== 'object') return false
  const record = user as Record<string, unknown>
  if (record.role === 'admin') return true
  if (Array.isArray(record.roles) && record.roles.includes('admin')) return true
  return false
}

export function normalizeMultisitesOptions(
  incoming: MultisitesPluginOptions,
): NormalizedMultisitesOptions {
  const allowPrivateNetworks =
    incoming.allowPrivateNetworks ??
    incoming.agent?.allowPrivateNetworks ??
    incoming.hub?.allowPrivateNetworks ??
    process.env.NODE_ENV !== 'production'

  const mergedAgent: MultisitesAgentOptions = {
    ...(incoming.agent ?? {}),
    hubUrl: incoming.hubUrl ?? incoming.agent?.hubUrl,
    siteId: incoming.siteId ?? incoming.agent?.siteId,
    signingSecret: incoming.signingSecret ?? incoming.agent?.signingSecret,
    useDbConfig: incoming.useDbConfig ?? incoming.agent?.useDbConfig ?? true,
    heartbeatIntervalMinutes:
      incoming.heartbeatIntervalMinutes ?? incoming.agent?.heartbeatIntervalMinutes ?? 5,
    enableLiveVisitorPulse: incoming.agent?.enableLiveVisitorPulse ?? true,
    sso: {
      enabled: incoming.sso?.enabled ?? incoming.agent?.sso?.enabled ?? true,
      allowedEmails: incoming.sso?.allowedEmails ?? incoming.agent?.sso?.allowedEmails,
      createSessionResponse:
        incoming.sso?.createSessionResponse ?? incoming.agent?.sso?.createSessionResponse,
    },
    collectMetrics: incoming.collectMetrics ?? incoming.agent?.collectMetrics,
    isAdminUser: incoming.isAdminUser ?? incoming.agent?.isAdminUser ?? defaultIsAdminUser,
    allowPrivateNetworks,
  }

  const mergedHub: MultisitesHubOptions = {
    ...(incoming.hub ?? {}),
    pollIntervalMinutes: incoming.pollIntervalMinutes ?? incoming.hub?.pollIntervalMinutes ?? 5,
    allowPrivateNetworks,
    canManageMultisites: incoming.canManageMultisites ?? incoming.hub?.canManageMultisites,
    realtime: {
      coalesceWindowMs: incoming.realtime?.coalesceWindowMs ?? incoming.hub?.realtime?.coalesceWindowMs ?? 1000,
      enablePresence: incoming.realtime?.enablePresence ?? incoming.hub?.realtime?.enablePresence ?? true,
    },
  }

  return {
    enabled: incoming.enabled !== false && incoming.disabled !== true,
    hidden: incoming.hidden === true,
    role: incoming.role,
    selfSiteUrl: incoming.selfSiteUrl,
    agent: {
      ...mergedAgent,
      useDbConfig: mergedAgent.useDbConfig ?? true,
      heartbeatIntervalMinutes: Math.max(1, Number(mergedAgent.heartbeatIntervalMinutes ?? 5)),
      enableLiveVisitorPulse: mergedAgent.enableLiveVisitorPulse ?? true,
      sso: {
        enabled: mergedAgent.sso?.enabled !== false,
        allowedEmails: mergedAgent.sso?.allowedEmails?.map((e) => e.trim().toLowerCase()),
        createSessionResponse: mergedAgent.sso?.createSessionResponse,
      },
    },
    hub: {
      ...mergedHub,
      pollIntervalMinutes: Math.max(1, Number(mergedHub.pollIntervalMinutes ?? 5)),
      realtime: {
        coalesceWindowMs: Math.max(100, Number(mergedHub.realtime?.coalesceWindowMs ?? 1000)),
        enablePresence: mergedHub.realtime?.enablePresence !== false,
      },
    },
    dateDisplay: {
      defaultLocale: incoming.dateDisplay?.defaultLocale ?? 'auto',
      defaultFormat: incoming.dateDisplay?.defaultFormat ?? 'auto',
      preferenceKey: incoming.dateDisplay?.preferenceKey ?? 'admin-date-display',
    },
  }
}

export function getMultisitesOptions(payload?: Payload | null): NormalizedMultisitesOptions | null {
  const custom = (payload?.config?.custom ?? {}) as Record<string, unknown>
  const stored = custom[MULTISITES_CUSTOM_CONFIG_KEY] as NormalizedMultisitesOptions | undefined
  return stored ?? null
}

export async function isHubSuperAdmin(req: PayloadRequest): Promise<boolean> {
  if (!req?.user) return false
  const opts = getMultisitesOptions(req.payload)
  if (typeof opts?.hub.canManageMultisites === 'function') {
    return Boolean(await opts.hub.canManageMultisites({ req }))
  }
  if (typeof opts?.agent.isAdminUser === 'function') {
    return Boolean(opts.agent.isAdminUser(req.user))
  }
  return defaultIsAdminUser(req.user)
}

export function isAgentAdmin(payload: Payload, user: unknown): boolean {
  if (!user) return false
  const opts = getMultisitesOptions(payload)
  if (typeof opts?.agent.isAdminUser === 'function') {
    return Boolean(opts.agent.isAdminUser(user))
  }
  return defaultIsAdminUser(user)
}
