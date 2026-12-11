import { getClientSideURL } from './getURL'
import { resolvePayloadCookiePrefix } from '../../auth/cookiePrefix'

export const getMeUser = async (args?: {
  nullUserRedirect?: string
  validUserRedirect?: string
}): Promise<{
  token: string
  user: any
}> => {
  const { nullUserRedirect, validUserRedirect } = args || {}
  let token = ''
  try {
    const { cookies } = await import('next/headers')
    const cookieStore = await cookies()
    const resolvedPrefix = resolvePayloadCookiePrefix({
      envPrefix: process.env.PAYLOAD_COOKIE_PREFIX,
      serverUrl: process.env.NEXT_PUBLIC_SERVER_URL || process.env.BETTER_AUTH_URL,
    })
    token =
      (resolvedPrefix ? cookieStore.get(`${resolvedPrefix}-token`)?.value : undefined) ||
      cookieStore.get('payload-hub-token')?.value ||
      cookieStore.get('payload-token')?.value ||
      ''
  } catch {
    // Non-request context fallback
  }

  const meUserReq = await fetch(`${getClientSideURL()}/api/users/me`, {
    headers: {
      Authorization: `JWT ${token}`,
    },
  })

  const { user } = await meUserReq.json()

  if (validUserRedirect && meUserReq.ok && user) {
    try {
      const { redirect } = await import('next/navigation')
      redirect(validUserRedirect)
    } catch {
      // Fallback
    }
  }

  if (nullUserRedirect && (!meUserReq.ok || !user)) {
    try {
      const { redirect } = await import('next/navigation')
      redirect(nullUserRedirect)
    } catch {
      // Fallback
    }
  }

  return {
    token,
    user,
  }
}
