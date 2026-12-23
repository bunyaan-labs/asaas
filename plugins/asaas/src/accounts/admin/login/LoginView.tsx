import type { Payload, PayloadRequest } from 'payload'
import { redirect } from 'next/navigation'
import { AdminLogo } from '@/essentials/admin/logo/AdminLogo'
import { AdminThemeVariables } from '@/theme/admin/AdminThemeVariables'
import {
  ADMIN_LOGIN_PASS_QUERY_PARAM,
  hasValidAdminLoginPassCookie,
  isAdminLoginProtectionEnabled,
  isValidAdminLoginPass,
} from '../../../auth/adminLoginProtection'
import { resolveRequestUser } from '../../../auth/endpoints/resolveRequestUser'
import { getRoleChecks, type AsaasRoleUser } from '../../../auth/roleChecks'
import { LoginForm } from './LoginForm'
import { RegisterForm } from './RegisterForm'

type LoginViewSearchParams = Record<string, string | string[] | undefined>

export interface LoginViewProps {
  payload: Payload
  user?: AsaasRoleUser | null
  initPageResult?: {
    req?: PayloadRequest
  }
  searchParams?: LoginViewSearchParams | Promise<LoginViewSearchParams>
}

async function LoginView({ payload, user, initPageResult, searchParams }: LoginViewProps) {
  if (isAdminLoginProtectionEnabled()) {
    const req = initPageResult?.req
    const resolvedSearchParams = await searchParams
    const rawPass = resolvedSearchParams?.[ADMIN_LOGIN_PASS_QUERY_PARAM]
    const hasValidPassParam = isValidAdminLoginPass(rawPass)
    const hasValidPassCookie =
      !hasValidPassParam && (await hasValidAdminLoginPassCookie(req?.headers?.get?.('cookie')))

    if (!hasValidPassParam && !hasValidPassCookie) {
      let currentUser: AsaasRoleUser | null = (req?.user as AsaasRoleUser | null) ?? user ?? null
      if (!currentUser && req) {
        try {
          currentUser = await resolveRequestUser(req)
        } catch {
          currentUser = null
        }
      }
      if (!currentUser || !getRoleChecks().canAccessAdmin(currentUser)) {
        redirect('/')
      }
    }
  }

  const { docs } = await payload.find({ collection: 'users', overrideAccess: true })
  const hasUsers = docs.length > 0
  const rawAdminRoute = (payload?.config as any)?.routes?.admin
  const adminRoute =
    typeof rawAdminRoute === 'string' && rawAdminRoute.trim()
      ? rawAdminRoute.trim().replace(/\/+$/, '') || '/admin'
      : '/admin'

  return (
    <>
      {/* Inject CMS theme colors into the Payload admin CSS variable namespace */}
      <AdminThemeVariables />

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--theme-bg)',
          fontFamily: 'var(--font-body)',
        }}
      >
        <div
          className="card"
          style={{
            width: '100%',
            maxWidth: hasUsers ? '440px' : '540px',
            padding: '2.5rem',
            flexDirection: 'column',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.25rem' }}>
            <AdminLogo size="large" />
          </div>

          {hasUsers ? <LoginForm adminRoute={adminRoute} /> : <RegisterForm />}
        </div>
      </div>
    </>
  )
}

export { LoginView }
export default LoginView
