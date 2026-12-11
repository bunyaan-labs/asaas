import type { Payload } from 'payload'
import { logChannelError, logChannelWarning } from '../utils/logger'
import { getNotificationsConfig } from '../utils/config'

export interface DispatchDatabaseArgs {
  payload: Payload
  event: string
  userId?: string
  data?: Record<string, any>
  channel?: string
  status?: 'delivered' | 'failed'
}

export async function dispatchDatabase(
  args: DispatchDatabaseArgs,
): Promise<{ success: boolean; id?: string; error?: string }> {
  const { payload, event, userId, data, channel, status = 'delivered' } = args

  try {
    const pluginConfig = getNotificationsConfig(payload)
    if (pluginConfig.channels.database === false) {
      logChannelWarning(payload, 'database', 'Database log channel is disabled in plugin options.', {
        event,
      })
      return { success: false, error: 'Database channel disabled' }
    }

    const doc = await payload.create({
      collection: 'realtime-logs' as any,
      overrideAccess: true,
      data: {
        event,
        payload: {
          event,
          userId,
          channel: channel || 'notifications',
          data,
          timestamp: Date.now(),
        },
        status,
        dispatchedAt: new Date().toISOString(),
      },
    })
    return { success: true, id: doc.id as string }
  } catch (err: unknown) {
    const error = logChannelError(payload, 'database', 'Failed to persist log entry', err, { event })
    return { success: false, error }
  }
}
