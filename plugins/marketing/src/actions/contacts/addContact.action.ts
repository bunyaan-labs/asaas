'use server'

import { z } from 'zod'
import { getContactsCollectionFromPayload } from '../../utils/config'

/**
 * Error messages for contact form submission.
 * These can be customized by the host application.
 */
export interface AddContactMessages {
  uploadError?: string
  createError?: string
  success?: string
  validationError?: string
}

const defaultMessages: Required<AddContactMessages> = {
  uploadError: 'Failed to upload attachments',
  createError: 'Failed to submit contact form',
  success: 'Message sent successfully',
  validationError: 'Invalid form data. Please check your input.',
}

export interface AddContactResult {
  success: boolean
  message: string
}

// ── Input validation schema ───────────────────────────────────────────────
// Validates known fields with sensible limits. Unknown fields are stripped by
// default in Zod to prevent prototype-pollution via arbitrary key injection.
// The schema is intentionally lenient (all fields optional) because required
// fields are enforced by the Payload collection schema; here we only guard
// against oversized strings and malformed emails.

const contactDataSchema = z.object({
  name: z.string().max(100).trim().optional(),
  email: z.string().email().max(254).trim().optional(),
  phone: z.string().max(30).trim().optional(),
  subject: z.string().max(200).trim().optional(),
  message: z.string().max(10_000).optional(),
  userId: z.string().optional(),
  // Attachments are handled separately — accept any array value here
  attachments: z.array(z.any()).max(5).optional(),
})

/**
 * Sanitizes a contact data object by:
 * 1. Parsing through Zod to strip prototype chain and validate known fields
 * 2. Preserving any extra fields (host-defined collection fields) with basic
 *    length limits applied to string values
 */
function sanitizeContactData(
  raw: unknown,
): { known: z.infer<typeof contactDataSchema>; extra: Record<string, unknown> } | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null

  // Break prototype chain before anything else
  const safe = JSON.parse(JSON.stringify(raw)) as Record<string, unknown>

  // Validate and strip known fields
  const knownKeys = new Set(Object.keys(contactDataSchema.shape))
  const knownRaw: Record<string, unknown> = {}
  const extra: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(safe)) {
    // Reject keys that look like prototype pollution attempts
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue
    if (knownKeys.has(key)) {
      knownRaw[key] = value
    } else {
      // For extra fields, enforce a 1 000-char cap on strings
      extra[key] = typeof value === 'string' ? value.slice(0, 1_000) : value
    }
  }

  const result = contactDataSchema.safeParse(knownRaw)
  if (!result.success) return null

  return { known: result.data, extra }
}

/**
 * Validates that a server URL is a safe http/https URL.
 * Returns the validated URL string or null if unsafe / missing.
 */
function validateServerUrl(url: string | undefined): string | null {
  if (!url || typeof url !== 'string') return null
  try {
    const parsed = new URL(url)
    if (!['http:', 'https:'].includes(parsed.protocol)) return null
    // Return normalized origin+pathname to prevent path-traversal via env var
    return parsed.href.replace(/\/+$/, '')
  } catch {
    return null
  }
}

/**
 * Server action to add a new contact form submission.
 *
 * Uses the `contactsCollection` option from plugin config to determine
 * which collection to create the contact in. If `contactsCollection` is
 * set to `false`, returns an error.
 *
 * @param contactData - The contact form data
 * @param messages - Optional custom messages for success/error states
 * @returns Result object with success status and message
 */
export const addContact = async (
  contactData: unknown,
  messages?: AddContactMessages,
): Promise<AddContactResult> => {
  const msgs = { ...defaultMessages, ...messages }

  // ── Input validation (fixes Issue #4) ─────────────────────────────────────
  const sanitized = sanitizeContactData(contactData)
  if (!sanitized) {
    return { success: false, message: msgs.validationError }
  }

  const { getPayload } = await import('payload')
  // @ts-ignore
  const config = await import('@payload-config').then((m) => m.default || m)
  const payload = await getPayload({ config })

  // Get the contacts collection slug from plugin config
  const contactsCollection = getContactsCollectionFromPayload(payload)

  if (contactsCollection === false) {
    return { success: false, message: 'Contact form is disabled' }
  }

  // Merge validated known fields with sanitized extra fields (minus attachments,
  // which are handled separately below)
  const { attachments: rawAttachments, ...knownWithoutAttachments } = sanitized.known
  const cleanData: Record<string, unknown> = {
    ...knownWithoutAttachments,
    ...sanitized.extra,
  }

  let uploadedDocs
  try {
    if (Array.isArray(rawAttachments) && rawAttachments.length > 0) {
      // ── Attachment upload (fixes Issue #5) ─────────────────────────────
      // Validate the server URL before making a fetch to it, preventing SSRF.
      const serverUrl = validateServerUrl(process.env.NEXT_PUBLIC_SERVER_URL)
      if (!serverUrl) {
        return { success: false, message: msgs.uploadError }
      }

      const uploadPromises = rawAttachments.map((attachment: any) => {
        const mediaBody = new FormData()
        mediaBody.append('file', attachment)
        mediaBody.append(
          '_payload',
          JSON.stringify({
            user: sanitized.known.userId,
            uploadReason: 'user-contact',
          }),
        )
        return fetch(`${serverUrl}/api/media`, {
          method: 'POST',
          body: mediaBody,
        })
      })

      const uploadResults = await Promise.allSettled(uploadPromises)
      const failedUploads = uploadResults.filter((r) => r.status === 'rejected')
      if (failedUploads.length > 0) {
        return { success: false, message: msgs.uploadError }
      }

      const jsonResults = await Promise.all(
        uploadResults.map(async (r) => (r.status === 'fulfilled' ? r.value.json() : null)),
      )
      uploadedDocs = jsonResults.filter(Boolean)
    }

    await payload.create({
      collection: contactsCollection as any,
      data: {
        ...cleanData,
        ...(uploadedDocs
          ? { attachments: uploadedDocs.map((file: any) => ({ attachment: file.doc?.id })) }
          : {}),
      },
    })
  } catch (error) {
    console.error('Error adding contact:', error)
    return { success: false, message: msgs.createError }
  }

  return { success: true, message: msgs.success }
}
