import 'only-server'
import type { TaskConfig } from 'payload'
import type { ResolvedAIOptions } from '../../plugin/options'

// ---------------------------------------------------------------------------
// Task output type
// ---------------------------------------------------------------------------

export interface CleanupHistoryOutput {
  deletedMessages: number
  deletedAudioFiles: number
}

// ---------------------------------------------------------------------------
// aiCleanupHistory task — §14.3
// ---------------------------------------------------------------------------

/**
 * Daily cron task that cleans up old AI messages and unlinked audio files.
 *
 * Schedule: `cron: '0 3 * * *'` on queue 'ai' (3am daily)
 *
 * Flow:
 * 1. Hard delete `ai-messages` older than 90 days
 * 2. Clean up unlinked audio files (if audio collection exists)
 */
export function aiCleanupHistoryTask(
  opts: ResolvedAIOptions,
): TaskConfig<{ input: Record<string, never>; output: CleanupHistoryOutput }> {
  const retentionDays = 90 // Could be configurable in the future

  return {
    slug: 'aiCleanupHistory',
    label: 'AI · Cleanup old messages',
    schedule: [{ cron: '0 3 * * *', queue: opts.scheduling.queue }],
    outputSchema: [
      { name: 'deletedMessages', type: 'number', required: true },
      { name: 'deletedAudioFiles', type: 'number', required: true },
    ],
    handler: async ({ req }) => {
      const { payload } = req
      const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000).toISOString()

      let deletedMessages = 0
      let deletedAudioFiles = 0

      // 1. Delete old messages
      try {
        // Check if ai-messages collection exists
        const hasMessagesCollection = payload.collections['ai-messages']
        if (hasMessagesCollection) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
          const oldMessages = await payload.find({
            collection: 'ai-messages' as any,
            where: {
              createdAt: { less_than: cutoffDate },
            },
            limit: 1000, // Process in batches
            overrideAccess: true,
          })

          for (const doc of oldMessages.docs) {
            const message = doc as unknown as { id: string }
            try {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              await payload.delete({
                collection: 'ai-messages' as any,
                id: message.id,
                overrideAccess: true,
              })
              deletedMessages++
            } catch {
              // Ignore individual delete failures
            }
          }
        }
      } catch (err) {
        console.warn(
          '[ai:scheduling] Error cleaning up old messages:',
          err instanceof Error ? err.message : err,
        )
      }

      // 2. Clean up unlinked audio files
      try {
        // Check if ai-audio collection exists
        const hasAudioCollection = payload.collections['ai-audio']
        if (hasAudioCollection) {
          // Find audio files older than retention period that are not linked to any conversation
          // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom slug
          const unlinkedAudio = await payload.find({
            collection: 'ai-audio' as any,
            where: {
              and: [
                { createdAt: { less_than: cutoffDate } },
                // Audio files without a linked conversation
                {
                  or: [
                    { conversation: { exists: false } },
                    { conversation: { equals: null } },
                  ],
                },
              ],
            },
            limit: 100, // Process in smaller batches for file operations
            overrideAccess: true,
          })

          for (const doc of unlinkedAudio.docs) {
            const audio = doc as unknown as { id: string }
            try {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              await payload.delete({
                collection: 'ai-audio' as any,
                id: audio.id,
                overrideAccess: true,
              })
              deletedAudioFiles++
            } catch {
              // Ignore individual delete failures
            }
          }
        }
      } catch (err) {
        console.warn(
          '[ai:scheduling] Error cleaning up audio files:',
          err instanceof Error ? err.message : err,
        )
      }

      return {
        output: {
          deletedMessages,
          deletedAudioFiles,
        },
      }
    },
  }
}
