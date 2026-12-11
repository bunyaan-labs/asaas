import { registerSecurityCheck } from '@bunyaan/payload-multisites'
import { isDebugEnabled } from '../core/debug'

const SEED_ADMIN_EMAILS = [
  'admin@asaas.dev',
  'admin@asaas.com',
  'admin@example.com',
  'superadmin@asaas.com',
]

function hasGlobal(payload: any, slug: string): boolean {
  return ((payload.config?.globals ?? []) as Array<{ slug: string }>).some(
    (g) => g.slug === slug,
  )
}

let _checksRegistered = false

export function registerAsaasSecurityChecks(): void {
  if (_checksRegistered) return
  _checksRegistered = true

  registerSecurityCheck({
    code: 'SEC_DEFAULT_SEED_ADMIN_ACTIVE',
    run: async ({ payload }) => {
      if (process.env.NODE_ENV !== 'production') return null
      try {
        const res = await payload.find({
          collection: 'users' as any,
          where: { email: { in: SEED_ADMIN_EMAILS } },
          limit: 5,
          depth: 0,
          overrideAccess: true,
        })
        const activeSeed = (res?.docs ?? []).filter((u: any) => u?.role === 'admin')
        if (activeSeed.length > 0) {
          return {
            code: 'SEC_DEFAULT_SEED_ADMIN_ACTIVE',
            kind: 'posture',
            severity: 'critical',
            title: 'Default demo/seed admin account is active in production',
            description: `Found ${activeSeed.length} default seed admin email(s) active in production.`,
            recommendation: 'Delete or demote default demo admin accounts immediately.',
            keyDimension: 'users',
            evidence: { count: activeSeed.length },
          }
        }
      } catch {
        // ignore if users collection unavailable
      }
      return null
    },
  })

  registerSecurityCheck({
    code: 'SEC_OPEN_REG_NO_VERIFY',
    run: async ({ payload }) => {
      if (!hasGlobal(payload, 'auth-settings')) return null
      try {
        const authSettings = (await payload.findGlobal({
          slug: 'auth-settings' as any,
          overrideAccess: true,
        })) as Record<string, any> | null

        if (
          authSettings?.enableRegistration === true &&
          !authSettings?.requireEmailVerification &&
          !authSettings?.requireUserApproval
        ) {
          return {
            code: 'SEC_OPEN_REG_NO_VERIFY',
            kind: 'posture',
            severity: 'high',
            title: 'Public registration is open without email verification or approval',
            description:
              'auth-settings allows open sign-ups while both requireEmailVerification and requireUserApproval are disabled.',
            recommendation:
              'Enable requireEmailVerification or requireUserApproval, or disable public registration if unused.',
            keyDimension: 'auth-settings',
          }
        }
      } catch {
        // ignore
      }
      return null
    },
  })

  registerSecurityCheck({
    code: 'SEC_CAPTCHA_DISABLED',
    run: async ({ payload }) => {
      if (process.env.NODE_ENV !== 'production') return null
      if (!hasGlobal(payload, 'settings')) return null
      try {
        const settings = (await payload.findGlobal({
          slug: 'settings' as any,
          overrideAccess: true,
        })) as Record<string, any> | null

        const hasRecaptcha = Boolean(
          settings?.recaptcha?.enabled && settings?.recaptcha?.siteKey && settings?.recaptcha?.projectId,
        )
        const hasTurnstile = Boolean(
          settings?.cloudflareTurnstile?.enabled &&
            settings?.cloudflareTurnstile?.siteKey &&
            settings?.cloudflareTurnstile?.secretKey,
        )

        if (!hasRecaptcha && !hasTurnstile) {
          return {
            code: 'SEC_CAPTCHA_DISABLED',
            kind: 'posture',
            severity: 'medium',
            title: 'Bot protection (CAPTCHA / Turnstile) is not enabled in production',
            description:
              'Neither Google reCAPTCHA Enterprise nor Cloudflare Turnstile is configured in settings.',
            recommendation: 'Enable Turnstile or reCAPTCHA Enterprise in Website Settings.',
            keyDimension: 'settings',
          }
        }
      } catch {
        // ignore
      }
      return null
    },
  })

  registerSecurityCheck({
    code: 'SEC_NO_CLOUD_STORAGE',
    run: async () => {
      if (process.env.NODE_ENV !== 'production') return null
      const hasS3Env = Boolean(
        process.env.S3_BUCKET_NAME ||
          process.env.S3_BUCKET ||
          process.env.R2_BUCKET ||
          process.env.S3_ENDPOINT ||
          process.env.AWS_S3_BUCKET,
      )
      if (!hasS3Env) {
        return {
          code: 'SEC_NO_CLOUD_STORAGE',
          kind: 'posture',
          severity: 'medium',
          title: 'Production media uploads lack external S3/R2 object storage config',
          description:
            'No S3/R2 storage environment variables detected; container filesystem uploads risk data loss on redeploy.',
          recommendation: 'Configure S3 / Cloudflare R2 storage environment variables for media durability.',
          keyDimension: 'storage',
        }
      }
      return null
    },
  })

  registerSecurityCheck({
    code: 'SEC_DEBUG_ENABLED_PROD',
    run: async () => {
      if (process.env.NODE_ENV === 'production' && isDebugEnabled()) {
        return {
          code: 'SEC_DEBUG_ENABLED_PROD',
          kind: 'posture',
          severity: 'medium',
          title: 'Asaas debug logging is enabled in production',
          description: 'Debug mode is active while NODE_ENV=production.',
          recommendation: 'Disable Asaas debug mode in production configurations.',
          keyDimension: 'debug',
        }
      }
      return null
    },
  })
}
