'use server'

import {
  getRoleChecksFromPayload,
  getContactsCollectionFromPayload,
  getNotificationsFromPayload,
} from '../../utils/config'

/**
 * Server action to update a contact after sending a reply.
 *
 * This action:
 * 1. Verifies the user has admin or editor privileges
 * 2. Optionally sends an email notification to the contact
 * 3. Updates the contact document with reply status
 *
 * Uses the `contactsCollection` option from plugin config to determine
 * which collection to update. If `contactsCollection` is set to `false`,
 * throws an error.
 *
 * @param contactId - The ID of the contact to update
 * @param email - Optional email address to send the reply to
 * @param replyContent - Optional content of the reply message
 * @throws Error if user is unauthorized or contacts are disabled
 */
export const updateContactAfterReply = async (
  contactId: string,
  email?: string,
  replyContent?: string,
): Promise<void> => {
  const { headers: getHeaders } = await import('next/headers')
  const { getPayload } = await import('payload')
  // @ts-ignore
  const config = await import('@payload-config').then((m) => m.default || m)
  const payload = await getPayload({ config })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  // Use request-safe config helpers
  const { isAdmin, isEditor } = getRoleChecksFromPayload(payload)
  const contactsCollection = getContactsCollectionFromPayload(payload)

  if (!isAdmin(user as any) && !isEditor(user as any)) {
    throw new Error('Unauthorized')
  }

  if (contactsCollection === false) {
    throw new Error('Contact form is disabled')
  }

  const contact = await payload.findByID({
    collection: contactsCollection as any,
    id: contactId,
  })

  if (contact) {
    if (email && replyContent) {
      try {
        const notifService = getNotificationsFromPayload(payload)
        if (notifService?.sendEmailNotification) {
          await notifService.sendEmailNotification('ADMIN_CONTACT', email, replyContent)
        }
      } catch {
        // notification is optional
      }
    }

    await payload.update({
      collection: contactsCollection as any,
      id: contactId,
      data: {
        replySent: true,
        replySentDate: new Date().toISOString(),
      },
    })
  }
}
