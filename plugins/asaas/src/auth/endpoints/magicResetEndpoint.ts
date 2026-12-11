import type { Endpoint, PayloadRequest } from 'payload'
import { makeSignature } from 'better-auth/crypto'
import crypto from 'crypto'
import { getServerSideURL } from '../../core/utils/getURL'

export const magicResetEndpoint: Omit<Endpoint, 'root'> = {
  path: '/auth/magic-reset',
  method: 'get',
  handler: async (req: PayloadRequest) => {
    try {
      const serverUrl = getServerSideURL(req)
      const url = new URL(req.url || '', serverUrl)
      const token = url.searchParams.get('token')?.trim()

      if (!token) {
        return Response.redirect(new URL('/password-reset?error=missing_token', serverUrl), 302)
      }

      // Query user with valid matching resetPasswordToken
      const users = await req.payload.find({
        collection: 'users',
        where: {
          and: [
            { resetPasswordToken: { equals: token } },
            { resetPasswordTokenExpires: { greater_than: new Date().toISOString() } },
          ],
        },
        limit: 1,
        overrideAccess: true,
      })

      if (!users.docs || users.docs.length === 0) {
        return Response.redirect(
          new URL('/password-reset?error=invalid_or_expired', serverUrl),
          302,
        )
      }

      const user = users.docs[0]

      // Invalidate the one-time token immediately so it cannot be reused
      await req.payload.update({
        collection: 'users' as any,
        id: user.id,
        data: {
          resetPasswordToken: null,
          resetPasswordTokenExpires: null,
          mustResetPassword: true,
          approveStatus: 'approved',
        } as any,
        overrideAccess: true,
      })

      // Generate a new unique session token
      const sessionToken =
        crypto.randomUUID().replace(/-/g, '') + crypto.randomBytes(16).toString('hex')
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days

      // Store in Better Auth sessions collection
      await req.payload.create({
        collection: 'sessions' as any,
        data: {
          token: sessionToken,
          user: user.id,
          expiresAt: expiresAt.toISOString(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        overrideAccess: true,
      })

      // Sign the session cookie with Better Auth / Payload secret
      const authOpts = (req.payload as any)?.betterAuth?.options
      const secret =
        authOpts?.secret || process.env.BETTER_AUTH_SECRET || process.env.PAYLOAD_SECRET || ''
      const signature = await makeSignature(sessionToken, secret)
      const signedCookieValue = encodeURIComponent(`${sessionToken}.${signature}`)

      const explicitSecureCookies = authOpts?.advanced?.useSecureCookies
      const isHttps =
        typeof explicitSecureCookies === 'boolean'
          ? explicitSecureCookies
          : url.protocol === 'https:' ||
            req.headers?.get('x-forwarded-proto') === 'https' ||
            serverUrl.startsWith('https://')

      const cookiePrefix = authOpts?.advanced?.cookiePrefix || 'better-auth'
      const cookieName = `${cookiePrefix}.session_token`
      const cookieOpts = `Path=/; HttpOnly; SameSite=Lax; Expires=${expiresAt.toUTCString()}${
        isHttps ? '; Secure' : ''
      }`

      const headers = new Headers()
      headers.append('Set-Cookie', `${cookieName}=${signedCookieValue}; ${cookieOpts}`)
      if (isHttps) {
        headers.append('Set-Cookie', `__Secure-${cookieName}=${signedCookieValue}; ${cookieOpts}`)
      }

      // Redirect the authenticated user to /password-reset
      const redirectDestination = new URL('/password-reset', serverUrl).toString()
      headers.set('Location', redirectDestination)

      return new Response(null, {
        status: 302,
        headers,
      })
    } catch (err: any) {
      req.payload.logger.error(`[magicResetEndpoint] Error: ${err?.message || err}`)
      const fallbackUrl = getServerSideURL(req)
      return Response.redirect(
        new URL('/password-reset?error=server_error', fallbackUrl),
        302,
      )
    }
  },
}
