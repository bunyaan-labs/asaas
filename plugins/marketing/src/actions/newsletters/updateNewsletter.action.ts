'use server'

import { revalidatePath } from 'next/cache'

/**
 * Marks a newsletter as sent and records the sent timestamp.
 * Only admins and editors may call this action.
 */
export async function updateNewsletter(id: string) {
  const { headers: getHeaders } = await import('next/headers')
  const { getPayload } = await import('payload')
  // @ts-ignore
  const config = await import('@payload-config').then((m) => m.default || m)
  const payload = await getPayload({ config })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  // ── Authorization using request-safe role checks (fixes Issue #11) ────────
  const { getRoleChecksFromPayload } = await import('../../utils/config')
  const { isAdmin, isEditor } = getRoleChecksFromPayload(payload)
  if (!isAdmin(user as any) && !isEditor(user as any)) {
    return { success: false, message: 'Unauthorized' }
  }

  try {
    await payload.update({
      collection: 'newsletters',
      id,
      data: {
        isSent: true,
        sentAt: new Date().toISOString(),
      },
    })
    revalidatePath(`/admin/collections/newsletters/${id}`)
    return { success: true, message: 'Newsletter sent successfully' }
  } catch (error) {
    console.error('Error updating newsletter:', error)
    return { success: false, message: 'Error updating newsletter' }
  }
}
