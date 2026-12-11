import crypto from 'node:crypto'
import { makeSignature } from 'better-auth/crypto'
import type { MultisitesSsoSessionHandler } from '@bunyaan/payload-multisites'
import { getServerSideURL } from '../core/utils/getURL'
import {
  appendClearCookies,
  createMultisitesSsoBypassValue,
  getAuthCookieNames,
  resolveAuthCookiePrefix,
  resolveAuthSecret,
} from '../auth/twoFactorSsoBypass'

/**
 * Mints a Better Auth admin session on an Asaas spoke website using the same
 * `sessions` + signed HttpOnly cookie contract expected by `@delmaredigital/payload-better-auth`,
 * plus an HMAC-signed `multisites_sso` proof cookie so verified Hub Super-Admin SSO sessions
 * enter the spoke Admin panel seamlessly without a redundant 2FA prompt/setup redirect.
 */
export const createAsaasSsoSessionResponse: MultisitesSsoSessionHandler = async ({
  payload,
  req,
  user,
  targetPath,
}) => {
  const sessionToken =
    crypto.randomUUID().replace(/-/g, '') + crypto.randomBytes(16).toString('hex')
  const expiresAtMs = Date.now() + 8 * 60 * 60 * 1000 // 8 hours for Super Admin SSO
  const expiresAt = new Date(expiresAtMs)

  const forwardedFor = req.headers?.get?.('x-forwarded-for')
  const ipAddress =
    forwardedFor?.split(',')[0]?.trim() ||
    req.headers?.get?.('x-real-ip')?.trim() ||
    undefined
  const userAgent = req.headers?.get?.('user-agent')?.trim() || undefined

  await payload.create({
    collection: 'sessions' as any,
    data: {
      token: sessionToken,
      // @delmaredigital/payload-better-auth maps Better Auth's `session.userId`
      // reference onto Payload's required `user` relationship field.
      user: user.id,
      expiresAt: expiresAt.toISOString(),
      ...(ipAddress ? { ipAddress } : {}),
      ...(userAgent ? { userAgent } : {}),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as any,
    overrideAccess: true,
  })

  const authOpts = (payload as any)?.betterAuth?.options
  const secret = resolveAuthSecret(payload)
  const signature = await makeSignature(sessionToken, secret)
  const signedCookieValue = encodeURIComponent(`${sessionToken}.${signature}`)

  const serverUrl = getServerSideURL(req)
  const parsedUrl = new URL(req.url || serverUrl, serverUrl)
  const explicitSecureCookies = authOpts?.advanced?.useSecureCookies
  const isHttps =
    typeof explicitSecureCookies === 'boolean'
      ? explicitSecureCookies
      : parsedUrl.protocol === 'https:' ||
        req.headers?.get?.('x-forwarded-proto') === 'https' ||
        serverUrl.startsWith('https://')

  const cookiePrefix = resolveAuthCookiePrefix(payload)
  const names = getAuthCookieNames(cookiePrefix)
  const cookieOpts = `Path=/; HttpOnly; SameSite=Lax; Expires=${expiresAt.toUTCString()}${
    isHttps ? '; Secure' : ''
  }`

  const headers = new Headers()
  headers.append('Set-Cookie', `${names.sessionToken}=${signedCookieValue}; ${cookieOpts}`)
  if (isHttps) {
    headers.append('Set-Cookie', `${names.secureSessionToken}=${signedCookieValue}; ${cookieOpts}`)
  }

  if (secret) {
    const ssoBypassValue = encodeURIComponent(
      createMultisitesSsoBypassValue({
        sessionToken,
        userId: user.id as string | number,
        expiresAtMs,
        secret,
      }),
    )
    headers.append('Set-Cookie', `${names.ssoBypass}=${ssoBypassValue}; ${cookieOpts}`)
    if (isHttps) {
      headers.append('Set-Cookie', `${names.secureSsoBypass}=${ssoBypassValue}; ${cookieOpts}`)
    }
  }

  // Clear any stale pending 2FA challenge cookie left over from an earlier sign-in attempt.
  appendClearCookies(
    headers,
    isHttps ? [names.twoFactor, names.secureTwoFactor] : [names.twoFactor],
    isHttps,
  )

  const destination = new URL(targetPath, serverUrl).toString()
  headers.set('Location', destination)

  return new Response(null, {
    status: 302,
    headers,
  })
}
