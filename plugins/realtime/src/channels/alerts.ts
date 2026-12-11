import 'only-server'

import type { Payload } from 'payload'
import type { CreateAlertInput, AlertStatus } from '../types'
import { resolveAdminUsers } from '../utils/config'
import {
  ALERTS_RESOLVE_BATCH_SIZE,
  ALERTS_DEFAULT_LIMIT,
  ALERTS_PAGE_SIZE,
} from '../constants/limits'

export interface DispatchAlertArgs {
  payload: Payload
  alert: CreateAlertInput
}

export interface DispatchAdminAlertArgs {
  payload: Payload
  alert: Omit<CreateAlertInput, 'recipient'>
  adminRole?: string
}

export interface ResolveAlertsArgs {
  payload: Payload
  relationTo: string
  entityId: string | number
}

/**
 * Dispatches (creates) a single persistent alert in the database for a specific recipient.
 * Always uses overrideAccess for reliable internal / background execution.
 */
export async function dispatchAlert(
  payloadOrArgs: Payload | DispatchAlertArgs,
  maybeInput?: CreateAlertInput,
): Promise<{ success: boolean; id?: string }> {
  // Support both (args) and (payload, input) signatures
  let payload: Payload
  let input: CreateAlertInput

  if ('payload' in payloadOrArgs && 'alert' in payloadOrArgs) {
    payload = payloadOrArgs.payload
    input = payloadOrArgs.alert
  } else {
    payload = payloadOrArgs as Payload
    input = maybeInput!
  }

  const {
    classification = 'info',
    priority = '3',
    title,
    description,
    icon,
    url,
    recipient,
    createdBy,
    isDismissible = true,
    expiresAt,
    reference,
    alertType = 'general',
  } = input

  try {
    const alertsConfig = (payload.collections as any)?.['alerts']?.config
    const hasReference = alertsConfig?.fields?.some((f: any) => f.name === 'reference')

    const createData: any = {
      title,
      description,
      icon,
      url,
      recipient,
      createdBy,
      isDismissible,
      expiresAt,
      alertType,
      classification,
      priority,
      status: 'active',
      seen: false,
      dismissed: false,
    }
    if (reference && hasReference) {
      createData.reference = reference
    }

    let doc
    try {
      doc = await payload.create({
        collection: 'alerts' as any,
        data: createData,
        overrideAccess: true,
      })
    } catch (createErr) {
      // If reference caused validation failure, retry without reference
      if (createData.reference) {
        delete createData.reference
        doc = await payload.create({
          collection: 'alerts' as any,
          data: createData,
          overrideAccess: true,
        })
      } else {
        throw createErr
      }
    }

    return { success: true, id: String(doc.id) }
  } catch (err: any) {
    payload.logger.error(
      { err },
      `[Notifications:Alerts] Failed to dispatch alert for recipient ${recipient}`,
    )
    return { success: false }
  }
}

/**
 * Convenience aliases for dispatchAlert.
 */
export const createAlert = dispatchAlert
export const addAlert = dispatchAlert

/**
 * Dispatches an alert to all administrators.
 */
export async function dispatchAdminAlert(
  payloadOrArgs: Payload | DispatchAdminAlertArgs,
  maybeInput?: Omit<CreateAlertInput, 'recipient'>,
  maybeAdminRole?: string,
): Promise<{ success: boolean; count: number }> {
  let payload: Payload
  let alertData: Omit<CreateAlertInput, 'recipient'>
  let explicitAdminRole: string | undefined

  if ('payload' in payloadOrArgs && 'alert' in payloadOrArgs) {
    payload = payloadOrArgs.payload
    alertData = payloadOrArgs.alert
    explicitAdminRole = payloadOrArgs.adminRole
  } else {
    payload = payloadOrArgs as Payload
    alertData = maybeInput!
    explicitAdminRole = maybeAdminRole
  }

  try {
    const admins = await resolveAdminUsers(payload, explicitAdminRole)
    if (admins.length === 0) return { success: true, count: 0 }

    const results = await Promise.allSettled(
      admins.map((admin) =>
        dispatchAlert(payload, {
          ...alertData,
          recipient: String(admin.id),
        }),
      ),
    )

    const fulfilledCount = results.filter((r) => r.status === 'fulfilled').length
    return { success: true, count: fulfilledCount }
  } catch (err: any) {
    payload.logger.error({ err }, '[Notifications:Alerts] Failed to broadcast alerts to admins')
    return { success: false, count: 0 }
  }
}

/**
 * Convenience alias for dispatchAdminAlert.
 */
export const createAdminAlerts = dispatchAdminAlert

/**
 * Resolves (auto-completes) active alerts linked to a specific entity.
 */
export async function resolveAlerts(
  payloadOrArgs: Payload | ResolveAlertsArgs,
  maybeRelationTo?: string,
  maybeEntityId?: string | number,
): Promise<{ success: boolean; count: number }> {
  let payload: Payload
  let relationTo: string
  let entityId: string | number

  if ('payload' in payloadOrArgs && 'relationTo' in payloadOrArgs && 'entityId' in payloadOrArgs) {
    payload = payloadOrArgs.payload
    relationTo = payloadOrArgs.relationTo
    entityId = payloadOrArgs.entityId
  } else {
    payload = payloadOrArgs as Payload
    relationTo = maybeRelationTo!
    entityId = maybeEntityId!
  }

  try {
    const { docs } = await payload.find({
      collection: 'alerts' as any,
      where: {
        and: [
          { 'reference.relationTo': { equals: relationTo } },
          { 'reference.value': { equals: String(entityId) } },
          { status: { equals: 'active' } },
        ],
      },
      limit: ALERTS_RESOLVE_BATCH_SIZE,
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })

    if (docs.length === 0) return { success: true, count: 0 }

    await Promise.allSettled(
      docs.map((alert) =>
        payload.update({
          collection: 'alerts' as any,
          id: alert.id,
          data: { status: 'resolved' },
          overrideAccess: true,
        }),
      ),
    )

    payload.logger.info(
      `[Notifications:Alerts] Resolved ${docs.length} alert(s) for ${relationTo}:${entityId}`,
    )
    return { success: true, count: docs.length }
  } catch (err: any) {
    payload.logger.error(
      { err },
      `[Notifications:Alerts] Failed to resolve alerts for ${relationTo}:${entityId}`,
    )
    return { success: false, count: 0 }
  }
}

/**
 * Dismisses a single alert for a specific user after validating ownership.
 */
export async function dismissAlert(
  payload: Payload,
  alertId: string | number,
  userId: string | number,
): Promise<boolean> {
  try {
    const alert = (await payload.findByID({
      collection: 'alerts' as any,
      id: alertId,
      overrideAccess: true,
    })) as any

    if (!alert) return false

    const recipientId =
      typeof alert.recipient === 'object' && alert.recipient !== null
        ? alert.recipient.id
        : alert.recipient

    if (String(recipientId) !== String(userId)) {
      return false
    }

    if (alert.isDismissible === false) {
      return false
    }

    await payload.update({
      collection: 'alerts' as any,
      id: alertId,
      data: {
        dismissed: true,
        dismissedAt: new Date().toISOString(),
        status: 'resolved',
      },
      overrideAccess: true,
    })

    return true
  } catch (err: any) {
    payload.logger.error({ err }, `[Notifications:Alerts] Failed to dismiss alert ${alertId}`)
    return false
  }
}

/**
 * Marks unseen alert(s) for a specific user as seen.
 * If alertIds is provided, only those specific alerts are marked as seen.
 * Otherwise, all unseen alerts for the user are marked as seen.
 */
export async function markAlertsAsSeen(
  payload: Payload,
  userId: string | number,
  alertIds?: (string | number)[] | string | number,
): Promise<boolean> {
  try {
    const andConditions: any[] = [{ recipient: { equals: userId } }, { seen: { not_equals: true } }]

    if (alertIds) {
      if (Array.isArray(alertIds)) {
        if (alertIds.length === 0) return true
        if (alertIds.length === 1) {
          andConditions.push({ id: { equals: alertIds[0] } })
        } else {
          andConditions.push({ id: { in: alertIds } })
        }
      } else {
        andConditions.push({ id: { equals: alertIds } })
      }
    }

    await payload.update({
      collection: 'alerts' as any,
      where: {
        and: andConditions,
      },
      data: {
        seen: true,
        seenAt: new Date().toISOString(),
      },
      overrideAccess: true,
    })

    return true
  } catch (err: any) {
    payload.logger.error(
      { err },
      `[Notifications:Alerts] Failed to mark alerts as seen for user ${userId}`,
    )
    return false
  }
}

/**
 * Marks a single alert as seen for a specific user.
 */
export async function markAlertAsSeen(
  payload: Payload,
  alertId: string | number,
  userId: string | number,
): Promise<boolean> {
  return markAlertsAsSeen(payload, userId, [alertId])
}

/**
 * Retrieves alerts for a given user.
 */
export async function getUserAlerts(
  payload: Payload,
  userId: string | number,
  options: {
    limit?: number
    status?: AlertStatus | 'all'
    unseenOnly?: boolean
    sort?: string | string[]
  } = {},
): Promise<any[]> {
  const {
    limit = ALERTS_DEFAULT_LIMIT,
    status = 'active',
    unseenOnly = false,
    sort = ['-priority', '-createdAt'],
  } = options

  try {
    const conditions: any[] = [{ recipient: { equals: userId } }]

    if (status && status !== 'all') {
      conditions.push({ status: { equals: status } })
    }

    if (unseenOnly) {
      conditions.push({ seen: { not_equals: true } })
    }

    const res = await payload.find({
      collection: 'alerts' as any,
      where: { and: conditions },
      limit,
      sort,
      overrideAccess: true,
    })

    return res.docs
  } catch (err: any) {
    payload.logger.error(
      { err },
      `[Notifications:Alerts] Failed to fetch alerts for user ${userId}`,
    )
    return []
  }
}

/**
 * Retrieves paginated alerts for a given user along with the total unseen count.
 */
export async function getUserAlertsPaginated(
  payload: Payload,
  userId: string | number,
  options: {
    page?: number
    limit?: number
    status?: AlertStatus | 'all'
    unseenOnly?: boolean
    sort?: string | string[]
  } = {},
): Promise<{
  docs: any[]
  totalDocs: number
  totalPages: number
  page: number
  hasNextPage: boolean
  nextPage: number | null
  unseenCount: number
}> {
  const {
    page = 1,
    limit = ALERTS_PAGE_SIZE,
    status = 'active',
    unseenOnly = false,
    sort = ['-priority', '-createdAt'],
  } = options

  try {
    const conditions: any[] = [{ recipient: { equals: userId } }]

    if (status && status !== 'all') {
      conditions.push({ status: { equals: status } })
    }

    if (unseenOnly) {
      conditions.push({ seen: { not_equals: true } })
    }

    const [paginatedRes, unseenRes] = await Promise.all([
      payload.find({
        collection: 'alerts' as any,
        where: { and: conditions },
        page,
        limit,
        sort,
        overrideAccess: true,
      }),
      payload.count({
        collection: 'alerts' as any,
        where: {
          and: [
            { recipient: { equals: userId } },
            { seen: { not_equals: true } },
            { status: { equals: 'active' } },
          ],
        },
        overrideAccess: true,
      }),
    ])

    return {
      docs: paginatedRes.docs,
      totalDocs: paginatedRes.totalDocs,
      totalPages: paginatedRes.totalPages,
      page: paginatedRes.page || page,
      hasNextPage: paginatedRes.hasNextPage,
      nextPage: paginatedRes.nextPage ?? null,
      unseenCount: unseenRes.totalDocs,
    }
  } catch (err: any) {
    payload.logger.error(
      { err },
      `[Notifications:Alerts] Failed to fetch paginated alerts for user ${userId}`,
    )
    return {
      docs: [],
      totalDocs: 0,
      totalPages: 0,
      page: 1,
      hasNextPage: false,
      nextPage: null,
      unseenCount: 0,
    }
  }
}

/**
 * Retrieves total unseen active alerts count for a given user.
 */
export async function getUnseenAlertsCount(
  payload: Payload,
  userId: string | number,
): Promise<number> {
  try {
    const res = await payload.count({
      collection: 'alerts' as any,
      where: {
        and: [
          { recipient: { equals: userId } },
          { seen: { not_equals: true } },
          { status: { equals: 'active' } },
        ],
      },
      overrideAccess: true,
    })
    return res.totalDocs
  } catch (err: any) {
    payload.logger.error(
      { err },
      `[Notifications:Alerts] Failed to count unseen alerts for user ${userId}`,
    )
    return 0
  }
}
