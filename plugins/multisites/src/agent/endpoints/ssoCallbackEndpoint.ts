import { createHash, createHmac } from 'node:crypto'
import type { Endpoint, PayloadRequest } from 'payload'
import { sanitizeSsoTargetPath, verifySsoTicket } from '../../security/ssoTicket'
import { getActiveAgentSecrets, resolveAgentCredentials } from '../../utils/agentCredentials'
import { getMultisitesOptions, isAgentAdmin } from '../../utils/config'
import { extractClientIp, readRequestBody } from '../../utils/requestBody'
import { trackMultisitesAuthFailure } from '../security/detectors'
import { emitNetworkEvent } from '../services/hubPushClient'

function createNativePayloadJwtResponse(args: {
  req: PayloadRequest
  user: Record<string, unknown>
  userCollection: string
  targetPath: string
}): Response {
  const { req, user, userCollection, targetPath } = args
  const secretRaw = req.payload.secret || process.env.PAYLOAD_SECRET || ''
  if (!secretRaw) {
    return Response.json({ error: 'Cannot mint session: missing payload secret.' }, { status: 500 })
  }

  // Payload derives a 32-char SHA-256 prefix from `payload.secret` when signing `payload-token`
  const signingKey = createHash('sha256').update(secretRaw).digest('hex').slice(0, 32)
  const now = Math.floor(Date.now() / 1000)
  const exp = now + 7200

  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const body = Buffer.from(
    JSON.stringify({
      id: user.id,
      email: user.email,
      collection: userCollection,
      iat: now,
      exp,
    }),
  ).toString('base64url')
  const sig = createHmac('sha256', signingKey).update(`${header}.${body}`).digest('base64url')
  const token = `${header}.${body}.${sig}`

  const reqUrl = new URL(req.url || '/', 'http://localhost')
  const isHttps =
    reqUrl.protocol === 'https:' ||
    req.headers?.get?.('x-forwarded-proto') === 'https' ||
    process.env.NODE_ENV === 'production'

  const cookiePrefix = (req.payload.config as any)?.cookiePrefix || 'payload'
  const cookieName = `${cookiePrefix}-token`
  const expiresAt = new Date(exp * 1000).toUTCString()
  const cookie = `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Expires=${expiresAt}${
    isHttps ? '; Secure' : ''
  }`

  const headers = new Headers()
  headers.append('Set-Cookie', cookie)
  headers.set('Location', sanitizeSsoTargetPath(targetPath))

  return new Response(null, { status: 302, headers })
}

export function createSsoCallbackEndpoints(): Array<Omit<Endpoint, 'root'>> {
  return [
    {
      path: '/multisites/sso/callback',
      method: 'get',
      handler: () =>
        Response.json(
          { error: 'Method Not Allowed. SSO tickets must be submitted via POST form.' },
          { status: 405 },
        ),
    },
    {
      path: '/multisites/sso/callback',
      method: 'post',
      handler: async (req) => {
        const opts = getMultisitesOptions(req.payload)
        if (opts?.agent.sso.enabled === false) {
          return Response.json({ error: 'Admin SSO is disabled on this site.' }, { status: 403 })
        }

        const creds = await resolveAgentCredentials(req.payload)
        const secrets = getActiveAgentSecrets(creds)
        if (!creds.siteId || secrets.length === 0) {
          return Response.json({ error: 'Multisites agent is not configured.' }, { status: 503 })
        }

        const { rawBody, json } = await readRequestBody(req)
        let ticket = typeof json?.ticket === 'string' ? json.ticket : ''
        if (!ticket && rawBody) {
          const params = new URLSearchParams(rawBody)
          ticket = params.get('ticket') || ''
        }

        const verified = await verifySsoTicket({
          ticket,
          expectedSiteId: creds.siteId,
          secrets,
        })

        if (!verified.valid) {
          trackMultisitesAuthFailure(req.payload, {
            code: `SSO_${verified.code}`,
            pathname: '/api/multisites/sso/callback',
            ip: extractClientIp(req),
          })
          return Response.json(
            { error: verified.reason, code: verified.code },
            { status: 401 },
          )
        }

        const { email, targetPath } = verified.payload

        // Check optional allowlist
        const allowedEmails = opts?.agent.sso.allowedEmails
        if (Array.isArray(allowedEmails) && allowedEmails.length > 0) {
          if (!allowedEmails.includes(email.toLowerCase())) {
            return Response.json(
              { error: `Email '${email}' is not listed in spoke sso.allowedEmails.` },
              { status: 403 },
            )
          }
        }

        // STRICT User Decision #2: Match an existing local admin user by email ONLY (no JIT creation)
        const userCollection = String((req.payload.config as any)?.admin?.user || 'users')
        const usersRes = await req.payload.find({
          collection: userCollection as any,
          where: { email: { equals: email } },
          limit: 1,
          overrideAccess: true,
        })
        const matchedUser = usersRes?.docs?.[0] as Record<string, unknown> | undefined

        if (!matchedUser) {
          return Response.json(
            { error: `No local user account found for '${email}'.` },
            { status: 403 },
          )
        }

        if (!isAgentAdmin(req.payload, matchedUser)) {
          return Response.json(
            { error: `Local user '${email}' does not hold admin privileges on this site.` },
            { status: 403 },
          )
        }

        const approveStatus = matchedUser.approveStatus
        if (approveStatus === 'pending' || approveStatus === 'rejected') {
          return Response.json(
            { error: `Local admin account '${email}' is '${String(approveStatus)}'.` },
            { status: 403 },
          )
        }

        const safeTargetPath = sanitizeSsoTargetPath(targetPath)

        // Record audit info on spoke global + Hub event stream
        if (opts?.agent.useDbConfig !== false) {
          try {
            await (req.payload.updateGlobal as any)({
              slug: 'multisites-agent-settings',
              data: {
                lastSsoLoginAt: new Date().toISOString(),
                lastSsoActorEmail: email,
              },
              overrideAccess: true,
            })
          } catch {
            // ignore DB audit update failure
          }
        }

        req.payload.logger?.info?.(
          `[@bunyaan/payload-multisites] SSO login granted for '${email}' -> ${safeTargetPath}`,
        )

        emitNetworkEvent(req.payload, {
          category: 'auth',
          eventType: 'auth.sso_login',
          severity: 'info',
          title: `Super Admin SSO login: ${email}`,
          summary: `Opened ${safeTargetPath} via Hub SSO.`,
          actor: email,
          deepLinkPath: safeTargetPath,
        })

        if (typeof opts?.agent.sso.createSessionResponse === 'function') {
          return opts.agent.sso.createSessionResponse({
            payload: req.payload,
            req,
            user: matchedUser,
            targetPath: safeTargetPath,
          })
        }

        return createNativePayloadJwtResponse({
          req,
          user: matchedUser,
          userCollection,
          targetPath: safeTargetPath,
        })
      },
    },
  ]
}
