import type { Payload } from 'payload'
import { AdminLogo } from '@/essentials/admin/logo/AdminLogo'
import { AdminThemeVariables } from '@/theme/admin/AdminThemeVariables'
import { LoginForm } from './LoginForm'
import { RegisterForm } from './RegisterForm'

async function LoginView({ payload }: { payload: Payload }) {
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
