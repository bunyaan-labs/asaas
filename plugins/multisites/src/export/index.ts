// Main public barrel for @bunyaan/payload-multisites
// Server/config-safe — does not import React client UI components.

export { multisitesPlugin, default } from '../plugin'

export {
  registerMetricCollector,
  unregisterMetricCollector,
  getRegisteredMetricCollectors,
  clearMetricCollectors,
} from '../registry/collectors'

export {
  registerSecurityCheck,
  unregisterSecurityCheck,
  getRegisteredSecurityChecks,
  clearSecurityChecks,
} from '../registry/securityChecks'

export { emitNetworkEvent } from '../agent/services/hubPushClient'
export { reportSecurityIncident } from '../agent/security/incidentTracker'
export {
  trackFailedLoginAttempt,
  reportAdminPrivilegeEscalation,
  trackDocumentDeletionBurst,
  trackRateLimitRejection,
  trackCsrfRejection,
  trackWebhookSignatureFailure,
  trackMultisitesAuthFailure,
} from '../agent/security/detectors'

export {
  normalizeMultisitesOptions,
  getMultisitesOptions,
  defaultIsAdminUser,
  isHubSuperAdmin,
  isAgentAdmin,
  type NormalizedMultisitesOptions,
} from '../utils/config'

export { getMultisitesTranslations, resolveMultisitesLocale } from '../i18n'

export {
  BUNYAAN_CLOUD_HUB_URL,
  BUNYAAN_CLOUD_HUB_CONNECT_URL,
  isBunyaanCloudHubUrl,
  buildBunyaanCloudConnectUrl,
} from '../constants'

export {
  MULTISITES_FLEET_CHANNEL,
  MULTISITES_PRESENCE_CHANNEL,
  getMultisitesSiteChannel,
} from '../hub/realtime/channels'

export {
  MULTISITES_CUSTOM_CONFIG_KEY,
  MultisitesRoleSchema,
  SiteEnvironmentSchema,
  SiteStatusSchema,
  VersionStatusSchema,
  EventCategorySchema,
  EventSeveritySchema,
  SecuritySeveritySchema,
  IncidentKindSchema,
  IncidentStatusSchema,
  AuditResultSchema,
  InstalledVersionsSchema,
  SecurityAdvisorySchema,
  BaselineVersionsSchema,
  MetricsDeltaSchema,
  SiteHealthReportSchema,
  SiteSummaryPayloadSchema,
  HeartbeatPayloadSchema,
  NetworkEventInputSchema,
  SecurityFindingSchema,
  PostureAuditResultSchema,
  SsoTicketPayloadSchema,
  PairingExchangeRequestSchema,
  type MultisitesRole,
  type SiteEnvironment,
  type SiteStatus,
  type VersionStatus,
  type EventCategory,
  type EventSeverity,
  type SecuritySeverity,
  type IncidentKind,
  type IncidentStatus,
  type AuditResult,
  type InstalledVersions,
  type SecurityAdvisory,
  type BaselineVersions,
  type MetricsDelta,
  type SiteHealthReport,
  type SiteSummaryPayload,
  type HeartbeatPayload,
  type NetworkEventInput,
  type SecurityFinding,
  type PostureAuditResult,
  type SsoTicketPayload,
  type PairingExchangeRequest,
  type MultisitesLiveEventName,
  type MultisitesMetricsDeltaBroadcast,
  type FleetSummaryTotals,
  type MetricCollectorContext,
  type MetricCollectorDefinition,
  type SecurityCheckContext,
  type SecurityCheckDefinition,
  type MultisitesSsoSessionHandlerArgs,
  type MultisitesSsoSessionHandler,
  type MultisitesAgentOptions,
  type MultisitesHubOptions,
  type MultisitesPluginOptions,
} from '../types'
