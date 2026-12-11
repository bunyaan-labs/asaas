import type { Payload } from 'payload'
import { decryptMultisitesSecret, isEncryptedSecret } from '../security/secrets'
import { getMultisitesOptions } from './config'

export interface ResolvedAgentCredentials {
  hubUrl: string | null
  siteId: string | null
  signingSecret: string | null
  previousSigningSecret: string | null
  source: 'env' | 'config' | 'db' | 'unconfigured'
}

function decryptIfNeeded(value?: string | null): string | null {
  if (!value || typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  if (isEncryptedSecret(trimmed)) {
    try {
      return decryptMultisitesSecret(trimmed)
    } catch {
      return null
    }
  }
  return trimmed
}

/**
 * Resolves spoke Agent credentials following precedence:
 *   1. Process environment variables (`MULTISITES_HUB_URL`, `MULTISITES_SITE_ID`, `MULTISITES_SIGNING_SECRET`)
 *   2. Explicit plugin options (`agent.hubUrl`, `agent.siteId`, `agent.signingSecret`)
 *   3. DB-backed `multisites-agent-settings` global (enabled by default for `/admin` pairing)
 */
export async function resolveAgentCredentials(payload: Payload): Promise<ResolvedAgentCredentials> {
  const opts = getMultisitesOptions(payload)

  const envHubUrl = process.env.MULTISITES_HUB_URL?.trim() || null
  const envSiteId = process.env.MULTISITES_SITE_ID?.trim() || null
  const envSecret = process.env.MULTISITES_SIGNING_SECRET?.trim() || null
  const envPrevSecret = process.env.MULTISITES_PREVIOUS_SIGNING_SECRET?.trim() || null

  const cfgHubUrl = opts?.agent.hubUrl?.trim() || null
  const cfgSiteId = opts?.agent.siteId?.trim() || null
  const cfgSecret = opts?.agent.signingSecret?.trim() || null
  const cfgPrevSecret = opts?.agent.previousSigningSecret?.trim() || null

  let dbPaired = false
  let dbHubUrl: string | null = null
  let dbSiteId: string | null = null
  let dbSecret: string | null = null
  let dbPrevSecret: string | null = null

  const useDbConfig = opts?.agent.useDbConfig !== false
  if (useDbConfig && (!envHubUrl || !envSiteId || !envSecret)) {
    try {
      const settings = (await (payload.findGlobal as any)({
        slug: 'multisites-agent-settings',
        overrideAccess: true,
        context: { multisitesDecrypt: true },
      })) as Record<string, unknown> | null

      if (settings) {
        dbPaired = settings.paired === true
        dbHubUrl = typeof settings.hubUrl === 'string' && settings.hubUrl.trim() ? settings.hubUrl.trim() : null
        dbSiteId = typeof settings.siteId === 'string' && settings.siteId.trim() ? settings.siteId.trim() : null
        dbSecret = decryptIfNeeded(settings.signingSecretEncrypted as string | undefined)
        dbPrevSecret = decryptIfNeeded(settings.previousSecretEncrypted as string | undefined)
      }
    } catch {
      // Global might not exist yet during early boot/migrations or unit mocks
    }
  }

  // Unified tier precedence (avoids split-brain between static config and DB pairing):
  //   1. Process environment variables (`MULTISITES_*`)
  //   2. DB-backed interactive pairing (`multisites-agent-settings`) when paired with a secret
  //   3. Static plugin config options (`agent.hubUrl`, `agent.siteId`, `agent.signingSecret`)
  const preferDbOverConfig = Boolean(dbSecret && (dbPaired || dbSiteId || dbHubUrl))

  const hubUrl = (
    envHubUrl ?? (preferDbOverConfig ? dbHubUrl ?? cfgHubUrl : cfgHubUrl ?? dbHubUrl)
  )?.replace(/\/+$/, '') || null
  const siteId = envSiteId ?? (preferDbOverConfig ? dbSiteId ?? cfgSiteId : cfgSiteId ?? dbSiteId) ?? null
  const signingSecret =
    envSecret ?? (preferDbOverConfig ? dbSecret ?? cfgSecret : cfgSecret ?? dbSecret) ?? null
  const previousSigningSecret =
    envPrevSecret ??
    (preferDbOverConfig
      ? dbPrevSecret ?? (dbSecret && cfgSecret && cfgSecret !== dbSecret ? cfgSecret : cfgPrevSecret)
      : cfgPrevSecret ?? dbPrevSecret) ??
    null

  let source: ResolvedAgentCredentials['source'] = 'unconfigured'
  if (envSiteId && envSecret) source = 'env'
  else if (preferDbOverConfig) source = 'db'
  else if (cfgSiteId && cfgSecret) source = 'config'

  return {
    hubUrl,
    siteId,
    signingSecret,
    previousSigningSecret,
    source,
  }
}

export function getActiveAgentSecrets(creds: ResolvedAgentCredentials): string[] {
  const list: string[] = []
  if (creds.signingSecret) list.push(creds.signingSecret)
  if (creds.previousSigningSecret && creds.previousSigningSecret !== creds.signingSecret) {
    list.push(creds.previousSigningSecret)
  }
  return list
}
