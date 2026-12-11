import 'only-server'
import type { TaskConfig } from 'payload'
import type { ResolvedAIOptions } from '../../plugin/options'
import { computeSuggestions } from '../../suggestions'
import { dispatchOptionalRealtimeNotification } from '../realtimeNotify'

// ---------------------------------------------------------------------------
// Task output type
// ---------------------------------------------------------------------------

export interface ComputeSuggestionsOutput {
  usersProcessed: number
  suggestionsDelivered: number
}

// ---------------------------------------------------------------------------
// aiComputeSuggestions task — §25.3.6
// ---------------------------------------------------------------------------

/**
 * Scheduled task to compute and deliver daily suggestion digests.
 *
 * Schedule: `suggestions.digest.cron` (default '0 9 * * *' — 9am daily)
 *
 * Flow:
 * 1. Find users who have opted in to suggestion digests
 * 2. Compute suggestions for each user
 * 3. Send top suggestions via notify() (realtime/email)
 *
 * User opt-in: `aiPreferences.suggestionDigest = true` on user doc
 */
export function aiComputeSuggestionsTask(
  opts: ResolvedAIOptions,
): TaskConfig<{ input: Record<string, never>; output: ComputeSuggestionsOutput }> {
  const { digest, cacheMinutes: _cacheMinutes } = opts.suggestions
  const cronSchedule = digest.cron

  return {
    slug: 'aiComputeSuggestions',
    label: 'AI · Compute suggestion digest',
    // Only schedule if digest is enabled
    schedule: digest.enabled ? [{ cron: cronSchedule, queue: opts.scheduling.queue }] : [],
    outputSchema: [
      { name: 'usersProcessed', type: 'number', required: true },
      { name: 'suggestionsDelivered', type: 'number', required: true },
    ],
    handler: async ({ req }) => {
      const { payload } = req

      let usersProcessed = 0
      let suggestionsDelivered = 0

      // Skip if digest is not enabled
      if (!digest.enabled) {
        return { output: { usersProcessed: 0, suggestionsDelivered: 0 } }
      }

      try {
        // 1. Find users who have opted in to suggestion digests
        // Look for users with aiPreferences.suggestionDigest = true
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- dynamic collection
        const usersWithDigest = await payload.find({
          collection: opts.usersCollection as any,
          where: {
            'aiPreferences.suggestionDigest': { equals: true },
          },
          limit: 500, // Process in batches
          overrideAccess: true,
        })

        // 2. Process each user
        for (const userDoc of usersWithDigest.docs) {
          const user = userDoc as unknown as {
            id: string
            email: string
            name?: string
          }

          try {
            // 3. Compute suggestions for the user
            const suggestions = await computeSuggestions(
              payload,
              { id: user.id, email: user.email, name: user.name },
              { limit: 5 }, // Top 5 for digest
            )

            usersProcessed++

            // 4. If there are suggestions, send the digest
            if (suggestions.length > 0) {
              await sendDigestNotification(
                payload,
                user,
                suggestions as unknown as DigestSuggestion[],
              )
              suggestionsDelivered += suggestions.length
            }
          } catch (err) {
            console.warn(
              `[ai:scheduling] Error computing suggestions for user ${user.id}:`,
              err instanceof Error ? err.message : err,
            )
          }
        }
      } catch (err) {
        console.warn(
          '[ai:scheduling] Error in suggestion digest task:',
          err instanceof Error ? err.message : err,
        )
      }

      return {
        output: {
          usersProcessed,
          suggestionsDelivered,
        },
      }
    },
  }
}

// ---------------------------------------------------------------------------
// Helper: send digest notification
// ---------------------------------------------------------------------------

interface DigestSuggestion {
  key: string
  title: { en: string; ar: string }
  evidence: { count?: number }
  severity: string
}

async function sendDigestNotification(
  payload: { sendEmail: (args: { to: string; subject: string; text: string }) => Promise<unknown> },
  user: { id: string; email: string; name?: string },
  suggestions: DigestSuggestion[],
): Promise<void> {
  const greeting = user.name ? `Hi ${user.name}` : 'Hi'
  const subject = `${greeting}, here are your daily AI suggestions`

  // Build digest content
  const lines = suggestions.map(
    (s, i) =>
      `${i + 1}. ${getSeverityEmoji(s.severity)} ${s.title.en}${s.evidence.count ? ` (${s.evidence.count})` : ''}`,
  )
  const content = lines.join('\n\n')

  // Try to send via @bunyaan/payload-realtime if mounted
  let sentViaRealtime = false
  try {
    sentViaRealtime = await dispatchOptionalRealtimeNotification(payload, {
      event: 'ai.suggestions.digest',
      channels: ['email', 'database'],
      recipients: [{ userId: user.id }],
      subject,
      content,
      cta: { label: 'View all suggestions', url: '/admin' },
    })
  } catch (err) {
    console.warn(
      `[ai:scheduling] Realtime digest failed for ${user.email}, falling back to direct email:`,
      err instanceof Error ? err.message : err,
    )
  }

  // Realtime plugin not installed or failed — fall back to direct email
  if (!sentViaRealtime) {
    try {
      await payload.sendEmail({
        to: user.email,
        subject,
        text: `${content}\n\nView all suggestions in your admin panel.`,
      })
    } catch (err) {
      console.warn(
        `[ai:scheduling] Failed to send digest to ${user.email}:`,
        err instanceof Error ? err.message : err,
      )
    }
  }
}

function getSeverityEmoji(severity: string): string {
  switch (severity) {
    case 'critical':
      return '🔴'
    case 'warning':
      return '🟡'
    default:
      return '💡'
  }
}
