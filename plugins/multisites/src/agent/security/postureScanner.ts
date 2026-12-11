import type { Payload } from 'payload'
import { getRegisteredSecurityChecks } from '../../registry/securityChecks'
import type {
  PostureAuditResult,
  SecurityCheckDefinition,
  SecurityFinding,
  SecuritySeverity,
} from '../../types'
import { isAgentAdmin } from '../../utils/config'
import { collectInstalledVersions } from '../collectors/versionsCollector'

const SEVERITY_DEDUCTION: Record<SecuritySeverity, number> = {
  critical: 25,
  high: 15,
  medium: 7,
  low: 3,
}

const WEAK_SECRET_PATTERNS = new Set([
  'changeme',
  'secret',
  'your-secret',
  'payload-secret',
  'better-auth-secret',
  'test',
  'dev-secret',
  'development',
  '123456',
  'password',
])

function isWeakSecret(val?: string | null): boolean {
  if (!val || val.trim().length < 32) return true
  const lower = val.trim().toLowerCase()
  for (const bad of WEAK_SECRET_PATTERNS) {
    if (lower === bad || lower.includes(bad)) return true
  }
  return false
}

export const CORE_SECURITY_CHECKS: SecurityCheckDefinition[] = [
  {
    code: 'SEC_NO_HTTPS_URL',
    run: async () => {
      if (process.env.NODE_ENV !== 'production') return null
      const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL || ''
      if (!serverUrl || !serverUrl.toLowerCase().startsWith('https://')) {
        return {
          code: 'SEC_NO_HTTPS_URL',
          kind: 'posture',
          severity: 'critical',
          title: 'Production server URL is not configured for HTTPS',
          description:
            'NEXT_PUBLIC_SERVER_URL is missing or uses http:// in production, exposing cookies and signed links to downgrade/interception risks.',
          recommendation: 'Set NEXT_PUBLIC_SERVER_URL to your canonical https:// domain.',
          keyDimension: 'env',
        }
      }
      return null
    },
  },
  {
    code: 'SEC_MISSING_FIELD_ENCRYPTION_KEY',
    run: async () => {
      const keyHex = process.env.FIELD_ENCRYPTION_KEY?.trim()
      if (!keyHex || !/^[0-9a-fA-F]{64}$/.test(keyHex)) {
        const isProd = process.env.NODE_ENV === 'production'
        return {
          code: 'SEC_MISSING_FIELD_ENCRYPTION_KEY',
          kind: 'posture',
          severity: isProd ? 'critical' : 'medium',
          title: 'FIELD_ENCRYPTION_KEY missing or invalid',
          description:
            'FIELD_ENCRYPTION_KEY must be a 64-character hex string (32 bytes) to protect payment gateway and Multisites secrets via AES-256-GCM.',
          recommendation: 'Generate a 32-byte hex key (`openssl rand -hex 32`) and set FIELD_ENCRYPTION_KEY.',
          keyDimension: 'env',
        }
      }
      return null
    },
  },
  {
    code: 'SEC_WEAK_CORE_SECRETS',
    run: async () => {
      const weakPayload = isWeakSecret(process.env.PAYLOAD_SECRET)
      const weakBetterAuth =
        process.env.BETTER_AUTH_SECRET !== undefined && isWeakSecret(process.env.BETTER_AUTH_SECRET)

      if (weakPayload || weakBetterAuth) {
        const isProd = process.env.NODE_ENV === 'production'
        return {
          code: 'SEC_WEAK_CORE_SECRETS',
          kind: 'posture',
          severity: isProd ? 'critical' : 'medium',
          title: 'Weak core authentication/signing secret detected',
          description:
            'PAYLOAD_SECRET or BETTER_AUTH_SECRET is shorter than 32 characters or matches a known placeholder string.',
          recommendation: 'Replace core secrets with high-entropy 32+ byte random values.',
          keyDimension: 'env',
        }
      }
      return null
    },
  },
  {
    code: 'SEC_MISSING_CRON_SECRET',
    run: async () => {
      if (process.env.NODE_ENV !== 'production') return null
      if (!process.env.CRON_SECRET || process.env.CRON_SECRET.trim().length < 16) {
        return {
          code: 'SEC_MISSING_CRON_SECRET',
          kind: 'posture',
          severity: 'high',
          title: 'CRON_SECRET missing or too short in production',
          description:
            'Scheduled job endpoints require a strong CRON_SECRET in production to prevent unauthorized job runner invocations.',
          recommendation: 'Set CRON_SECRET to a strong random string (>= 24 chars).',
          keyDimension: 'env',
        }
      }
      return null
    },
  },
  {
    code: 'SEC_EXCESSIVE_ADMINS',
    run: async ({ payload }) => {
      try {
        const users = await payload.find({
          collection: 'users' as any,
          limit: 500,
          depth: 0,
          overrideAccess: true,
        })
        const adminCount = (users?.docs ?? []).filter((u) => isAgentAdmin(payload, u)).length
        if (adminCount > 5) {
          return {
            code: 'SEC_EXCESSIVE_ADMINS',
            kind: 'posture',
            severity: 'medium',
            title: `Excessive admin accounts (${adminCount})`,
            description: `There are ${adminCount} accounts with full admin privileges, increasing the blast radius of credential compromise.`,
            recommendation:
              'Downgrade non-super-admin staff to editor/member roles and audit stale admin accounts.',
            keyDimension: 'users',
            evidence: { adminCount },
          }
        }
      } catch {
        // Ignore if users collection unavailable
      }
      return null
    },
  },
  {
    code: 'SEC_PAYLOAD_VERSION_MISMATCH',
    run: async ({ versions }) => {
      if (versions.payloadLockstepMismatches.length > 0) {
        return {
          code: 'SEC_PAYLOAD_VERSION_MISMATCH',
          kind: 'posture',
          severity: 'high',
          title: 'Payload packages out of lockstep version',
          description: `${versions.payloadLockstepMismatches.length} @payloadcms/* package(s) do not match payload ${versions.payload ?? ''}.`,
          recommendation: 'Pin all @payloadcms/* packages to the exact same version in package.json.',
          keyDimension: 'packages',
          evidence: {
            mismatches: versions.payloadLockstepMismatches,
          },
        }
      }
      return null
    },
  },
]

export function calculateSecurityScore(findings: SecurityFinding[]): number {
  let score = 100
  for (const finding of findings) {
    score -= SEVERITY_DEDUCTION[finding.severity] ?? 5
  }
  return Math.max(0, Math.min(100, score))
}

export async function runPostureAudit(
  payload: Payload,
  siteId: string,
): Promise<PostureAuditResult> {
  const versions = collectInstalledVersions()
  const allChecks = new Map<string, SecurityCheckDefinition>()

  for (const check of CORE_SECURITY_CHECKS) {
    allChecks.set(check.code, check)
  }
  for (const customCheck of getRegisteredSecurityChecks()) {
    allChecks.set(customCheck.code, customCheck)
  }

  const checks = Array.from(allChecks.values())
  const findings: SecurityFinding[] = []

  for (const check of checks) {
    try {
      const finding = await check.run({ payload, siteId, versions })
      if (finding) {
        findings.push(finding)
      }
    } catch (err) {
      payload.logger?.warn?.(
        `[@bunyaan/payload-multisites] Security check '${check.code}' failed: ${
          err instanceof Error ? err.message : String(err)
        }`,
      )
    }
  }

  return {
    siteId,
    auditedAt: new Date().toISOString(),
    score: calculateSecurityScore(findings),
    totalChecks: checks.length,
    passedChecks: checks.length - findings.length,
    findings,
  }
}
