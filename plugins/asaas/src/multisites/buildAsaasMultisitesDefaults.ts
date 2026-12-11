import type { MultisitesPluginOptions } from '@bunyaan/payload-multisites'
import { getRoleChecks } from '../auth/roleChecks'
import { getLiveVisitorsStats } from '../analytics/admin/live-visitors/service'
import { registerAsaasMetricCollectors } from './asaasCollectors'
import { registerAsaasSecurityChecks } from './asaasSecurityChecks'
import { createAsaasSsoSessionResponse } from './asaasSsoSession'

export function buildAsaasMultisitesDefaults(
  role: MultisitesPluginOptions['role'] = 'agent',
  dateDisplay?: MultisitesPluginOptions['dateDisplay'],
): MultisitesPluginOptions {
  registerAsaasMetricCollectors()
  registerAsaasSecurityChecks()

  const { isAdmin } = getRoleChecks()

  return {
    role,
    useDbConfig: true,
    isAdminUser: (user) => Boolean(isAdmin(user as any)),
    canManageMultisites: ({ req }) => isAdmin(req.user),
    ...(dateDisplay ? { dateDisplay } : {}),
    agent: {
      getActiveVisitors: async (payload) => {
        const stats = await getLiveVisitorsStats(payload)
        return stats?.totalActive ?? 0
      },
      sso: {
        enabled: true,
        createSessionResponse: createAsaasSsoSessionResponse,
      },
    },
  }
}
