import type { Endpoint, PayloadRequest } from 'payload'
import { getRoleChecks } from '../roleChecks'
import { clearTwoFactorEnrollments, evaluateUserTwoFactorPolicy } from '../twoFactorPolicy'
import { resolveAuthSettingsGlobal, resolveRequestUser, resolveUserTwoFactorContext } from './resolveRequestUser'

async function readJsonBody(req: PayloadRequest): Promise<Record<string, any>> {
  try {
    if (typeof (req as any).clone === 'function') {
      const cloned = await (req as any).clone().json()
      if (cloned && typeof cloned === 'object') return cloned
    }
  } catch {
    // ignore and try alternatives
  }

  try {
    if (typeof (req as any).json === 'function') {
      const parsed = await (req as any).json()
      if (parsed && typeof parsed === 'object') return parsed
    }
  } catch {
    // ignore
  }

  try {
    if (typeof (req as any).text === 'function') {
      const raw = await (req as any).text()
      if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === 'object') return parsed
      }
    }
  } catch {
    // ignore
  }

  if ((req as any).data && typeof (req as any).data === 'object') {
    return (req as any).data
  }

  return {}
}

/**
 * Custom 2FA policy and Admin-level management endpoints:
 * - `GET /api/two-factor/policy-status`: returns evaluated 2FA policy for the current user
 *   (or for a specified `?userId=...` when requested by an Admin).
 * - `POST /api/two-factor/admin-disable`: Admin-only endpoint to disable/reset a user's
 *   authenticator-app 2FA enrollment (`twoFactors` records + `twoFactorEnabled: false`).
 */
export const twoFactorAdminEndpoints: Omit<Endpoint, 'root'>[] = [
  {
    path: '/two-factor/policy-status',
    method: 'get',
    handler: async (req: PayloadRequest) => {
      const requestUrl = req.url || 'http://localhost'
      let targetUserId: string | null = null
      try {
        const parsed = new URL(requestUrl, 'http://localhost')
        targetUserId = parsed.searchParams.get('userId')?.trim() || null
      } catch {
        targetUserId = null
      }

      const currentUser = await resolveRequestUser(req)
      if (!currentUser?.id) {
        return Response.json(
          { error: 'Authentication required' },
          { status: 401, headers: { 'Cache-Control': 'no-store' } },
        )
      }

      const isSelf = !targetUserId || targetUserId === String(currentUser.id)
      const checks = getRoleChecks()
      if (!isSelf && !checks.isAdmin(currentUser as any)) {
        return Response.json(
          { error: 'Only admins can view another user two-factor policy.' },
          { status: 403, headers: { 'Cache-Control': 'no-store' } },
        )
      }

      const { targetUser, policy, ssoBypass } = await resolveUserTwoFactorContext(
        req,
        isSelf ? currentUser.id : targetUserId,
      )

      if (!targetUser) {
        return Response.json(
          { error: 'User not found' },
          { status: 404, headers: { 'Cache-Control': 'no-store' } },
        )
      }

      return Response.json(
        {
          isSelf,
          ssoBypass: isSelf ? ssoBypass : false,
          userId: String(targetUser.id),
          role: typeof targetUser.role === 'string' ? targetUser.role : null,
          ...policy,
        },
        { headers: { 'Cache-Control': 'no-store' } },
      )
    },
  },
  {
    path: '/two-factor/admin-disable',
    method: 'post',
    handler: async (req: PayloadRequest) => {
      const currentUser = await resolveRequestUser(req)
      if (!currentUser?.id) {
        return Response.json(
          { error: 'Authentication required' },
          { status: 401, headers: { 'Cache-Control': 'no-store' } },
        )
      }

      const checks = getRoleChecks()
      if (!checks.isAdmin(currentUser as any)) {
        return Response.json(
          { error: 'Only administrators can disable two-factor authentication for another user.' },
          { status: 403, headers: { 'Cache-Control': 'no-store' } },
        )
      }

      const body = await readJsonBody(req)
      const targetUserId =
        body.userId !== undefined && body.userId !== null ? String(body.userId).trim() : ''

      if (!targetUserId) {
        return Response.json(
          { error: 'userId is required' },
          { status: 400, headers: { 'Cache-Control': 'no-store' } },
        )
      }

      const targetUser = await req.payload
        .findByID({
          collection: 'users' as any,
          id: targetUserId,
          depth: 0,
          overrideAccess: true,
        })
        .catch(() => null)

      if (!targetUser) {
        return Response.json(
          { error: 'User not found' },
          { status: 404, headers: { 'Cache-Control': 'no-store' } },
        )
      }

      const clearedCount = await clearTwoFactorEnrollments({
        payload: req.payload,
        scope: 'specific',
        userIds: [targetUserId],
      })

      const authSettings = await resolveAuthSettingsGlobal(req)
      const updatedUser = await req.payload
        .findByID({
          collection: 'users' as any,
          id: targetUserId,
          depth: 0,
          overrideAccess: true,
        })
        .catch(() => ({ ...(targetUser as any), twoFactorEnabled: false }))

      const updatedPolicy = evaluateUserTwoFactorPolicy({
        user: updatedUser as any,
        authSettings,
      })

      return Response.json(
        {
          ok: true,
          userId: targetUserId,
          clearedCount,
          policy: updatedPolicy,
        },
        { headers: { 'Cache-Control': 'no-store' } },
      )
    },
  },
]
