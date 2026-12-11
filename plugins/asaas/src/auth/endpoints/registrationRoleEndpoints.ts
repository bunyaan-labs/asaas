import type { Endpoint } from 'payload'
import { canAccessAdmin } from '../roleChecks'
import {
  buildRegistrationContextSetCookieHeader,
  confirmAdminRoleAssignmentService,
  getRoleMetadataService,
} from '../services/registrationRole.service'

/**
 * Mounted under `/auth-roles/*` (intentionally outside Better Auth's `/auth/:path*` wildcard)
 * to expose role metadata, admin password confirmation for Register block admin role assignment,
 * and signed registration context cookies for OAuth / Magic Link / OTP flows.
 */
export const registrationRoleEndpoints: Endpoint[] = [
  {
    path: '/auth-roles/metadata',
    method: 'get',
    handler: async (req) => {
      if (!req.user || !canAccessAdmin(req.user)) {
        return Response.json(
          { error: 'Authentication with Admin Panel access is required.' },
          { status: 403 },
        )
      }
      return Response.json(getRoleMetadataService())
    },
  },
  {
    path: '/auth-roles/confirm-admin-assignment',
    method: 'post',
    handler: async (req) => {
      if (!req.user || !canAccessAdmin(req.user)) {
        return Response.json(
          {
            success: false,
            error: 'Authentication with Admin Panel access is required.',
          },
          { status: 403 },
        )
      }

      let body: Record<string, any> = {}
      try {
        if (typeof req.json === 'function') {
          body = await req.json()
        } else if (req.data && typeof req.data === 'object') {
          body = req.data as Record<string, any>
        }
      } catch {
        return Response.json(
          { success: false, error: 'Invalid JSON request body.' },
          { status: 400 },
        )
      }

      const result = await confirmAdminRoleAssignmentService({
        payload: req.payload,
        user: req.user,
        role: String(body?.role ?? ''),
        password: String(body?.password ?? ''),
      })

      if (!result.success) {
        return Response.json(result, { status: 400 })
      }

      return Response.json(result)
    },
  },
  {
    path: '/auth-roles/registration-context',
    method: 'post',
    handler: async (req) => {
      let body: Record<string, any> = {}
      try {
        if (typeof req.json === 'function') {
          body = await req.json()
        } else if (req.data && typeof req.data === 'object') {
          body = req.data as Record<string, any>
        }
      } catch {
        return Response.json(
          { success: false, error: 'Invalid JSON request body.' },
          { status: 400 },
        )
      }

      const registrationPageId =
        typeof body?.registrationPageId === 'string'
          ? body.registrationPageId.trim()
          : ''
      const registrationBlockId =
        typeof body?.registrationBlockId === 'string'
          ? body.registrationBlockId.trim()
          : ''

      if (!registrationPageId) {
        return Response.json(
          { success: false, error: 'registrationPageId is required.' },
          { status: 400 },
        )
      }

      const forwardedProto = req.headers?.get?.('x-forwarded-proto') || ''
      const isSecure =
        forwardedProto.toLowerCase().includes('https') ||
        req.url?.startsWith('https://') ||
        process.env.NODE_ENV === 'production'

      const cookieHeader = buildRegistrationContextSetCookieHeader({
        payload: req.payload,
        registrationPageId,
        registrationBlockId: registrationBlockId || undefined,
        isSecure: Boolean(isSecure),
      })

      return Response.json(
        { success: true },
        {
          status: 200,
          headers: {
            'Set-Cookie': cookieHeader,
          },
        },
      )
    },
  },
]
