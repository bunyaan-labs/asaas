import type { Payload } from 'payload'
import {
  maskEmailAddress,
  maskIpAddress,
  recordSlidingSignal,
  reportSecurityIncident,
} from './incidentTracker'

/**
 * Detector 1 — INC_LOGIN_BRUTE_FORCE
 * Triggered when >= 10 failed logins from the same IP OR >= 5 failed logins on
 * an admin account occur within 5 minutes.
 */
export function trackFailedLoginAttempt(
  payload: Payload,
  args: { ip?: string; email?: string; isAdminAccount?: boolean },
): boolean {
  const windowMs = 5 * 60 * 1000
  const maskedIp = maskIpAddress(args.ip)
  const ipRes = recordSlidingSignal(`brute:ip:${maskedIp}`, windowMs, 10)

  let adminRes = { triggered: false, count: 0 }
  if (args.isAdminAccount && args.email) {
    adminRes = recordSlidingSignal(`brute:admin:${args.email.toLowerCase()}`, windowMs, 5)
  }

  if (ipRes.triggered || adminRes.triggered) {
    reportSecurityIncident(payload, {
      code: 'INC_LOGIN_BRUTE_FORCE',
      kind: 'incident',
      severity: 'high',
      title: 'Login brute-force attempt detected',
      description: adminRes.triggered
        ? `Repeated failed login attempts (${adminRes.count} in 5m) targeting an admin account.`
        : `High volume of failed logins (${ipRes.count} in 5m) from subnet ${maskedIp}.`,
      recommendation:
        'Verify CAPTCHA/Turnstile protection, review rate limits, and temporarily block abusive IPs at the edge proxy.',
      keyDimension: adminRes.triggered ? maskEmailAddress(args.email) : maskedIp,
      evidence: {
        subnet: maskedIp,
        account: maskEmailAddress(args.email),
        adminTargeted: Boolean(args.isAdminAccount),
        attemptsInWindow: Math.max(ipRes.count, adminRes.count),
      },
    })
    return true
  }

  return false
}

/**
 * Detector 2 — INC_ADMIN_PRIVILEGE_ESCALATION
 * Triggered immediately when a user is promoted to admin or a new admin user is created outside seed/SSO.
 */
export function reportAdminPrivilegeEscalation(
  payload: Payload,
  args: { targetEmail?: string; actorEmail?: string; reason: 'promoted' | 'created' },
): void {
  reportSecurityIncident(payload, {
    code: 'INC_ADMIN_PRIVILEGE_ESCALATION',
    kind: 'incident',
    severity: 'critical',
    title:
      args.reason === 'created'
        ? 'New admin user created'
        : 'User account escalated to admin privileges',
    description: `Admin privileges were ${args.reason} for ${maskEmailAddress(args.targetEmail)}.`,
    recommendation:
      'Confirm this admin change was authorized. If unexpected, use Remote Actions to revoke sessions and force a password reset.',
    keyDimension: maskEmailAddress(args.targetEmail),
    evidence: {
      reason: args.reason,
      targetAccount: maskEmailAddress(args.targetEmail),
      actor: args.actorEmail ? maskEmailAddress(args.actorEmail) : 'system',
    },
  })
}

/**
 * Detector 3 — INC_BULK_DELETION_BURST
 * Triggered when >= 20 deletions are recorded within 2 minutes.
 */
export function trackDocumentDeletionBurst(
  payload: Payload,
  args: { collection: string; actorEmail?: string },
): boolean {
  const res = recordSlidingSignal('deletion:burst', 2 * 60 * 1000, 20)
  if (res.triggered) {
    reportSecurityIncident(payload, {
      code: 'INC_BULK_DELETION_BURST',
      kind: 'incident',
      severity: 'high',
      title: 'Bulk document deletion burst detected',
      description: `${res.count} documents deleted within 2 minutes (latest collection: ${args.collection}).`,
      recommendation:
        'Inspect deletion logs immediately and verify whether a bulk cleanup script or compromised account triggered these deletions.',
      keyDimension: args.collection,
      evidence: {
        collection: args.collection,
        deletionsIn2Min: res.count,
        actor: maskEmailAddress(args.actorEmail),
      },
    })
    return true
  }
  return false
}

/**
 * Detector 4 — INC_RATE_LIMIT_FLOOD
 * Triggered when >= 50 rate-limit rejections occur within 5 minutes.
 */
export function trackRateLimitRejection(
  payload: Payload,
  args: { ip?: string; route?: string },
): boolean {
  const maskedIp = maskIpAddress(args.ip)
  const res = recordSlidingSignal(`ratelimit:${maskedIp}`, 5 * 60 * 1000, 50)
  if (res.triggered) {
    reportSecurityIncident(payload, {
      code: 'INC_RATE_LIMIT_FLOOD',
      kind: 'incident',
      severity: res.count >= 150 ? 'high' : 'medium',
      title: 'Rate-limit flood detected',
      description: `${res.count} rate-limit rejections triggered within 5 minutes from ${maskedIp}.`,
      recommendation: 'Monitor WAF/CDN rules and verify DDoS protection on public API routes.',
      keyDimension: maskedIp,
      evidence: {
        subnet: maskedIp,
        route: args.route ?? 'unknown',
        hitsIn5Min: res.count,
      },
    })
    return true
  }
  return false
}

/**
 * Detector 5 — INC_CSRF_REJECTION_SPIKE
 * Triggered when >= 10 CSRF/origin rejections occur within 5 minutes.
 */
export function trackCsrfRejection(payload: Payload, args: { ip?: string; origin?: string }): boolean {
  const maskedIp = maskIpAddress(args.ip)
  const res = recordSlidingSignal(`csrf:${maskedIp}`, 5 * 60 * 1000, 10)
  if (res.triggered) {
    reportSecurityIncident(payload, {
      code: 'INC_CSRF_REJECTION_SPIKE',
      kind: 'incident',
      severity: 'high',
      title: 'CSRF/Origin validation failure spike',
      description: `${res.count} CSRF/origin rejections detected within 5 minutes.`,
      recommendation: 'Verify ALLOWED_ORIGINS configuration or inspect potential cross-site forging attempts.',
      keyDimension: maskedIp,
      evidence: {
        subnet: maskedIp,
        origin: args.origin ?? 'unknown',
        failuresIn5Min: res.count,
      },
    })
    return true
  }
  return false
}

/**
 * Detector 6 — INC_WEBHOOK_SIGNATURE_FAILURES
 * Triggered when >= 5 invalid Stripe/Mollie/Telegram webhook signatures occur within 10 minutes.
 */
export function trackWebhookSignatureFailure(
  payload: Payload,
  args: { source: string; ip?: string },
): boolean {
  const res = recordSlidingSignal(`webhook:${args.source}`, 10 * 60 * 1000, 5)
  if (res.triggered) {
    reportSecurityIncident(payload, {
      code: 'INC_WEBHOOK_SIGNATURE_FAILURES',
      kind: 'incident',
      severity: 'high',
      title: `Repeated invalid ${args.source} webhook signatures`,
      description: `${res.count} invalid webhook signature checks on '${args.source}' within 10 minutes.`,
      recommendation:
        'Confirm your webhook signing secret matches your payment/messaging provider, or investigate spoofed webhook traffic.',
      keyDimension: args.source,
      evidence: {
        source: args.source,
        subnet: maskIpAddress(args.ip),
        failuresIn10Min: res.count,
      },
    })
    return true
  }
  return false
}

/**
 * Detector 7 — INC_MULTISITES_AUTH_FAILURE
 * Triggered when >= 5 invalid HMAC signatures or replayed SSO tickets hit `/api/multisites/*` within 5 minutes.
 */
export function trackMultisitesAuthFailure(
  payload: Payload,
  args: { code: string; pathname: string; ip?: string },
): boolean {
  const maskedIp = maskIpAddress(args.ip)
  const res = recordSlidingSignal(`ms-auth:${maskedIp}`, 5 * 60 * 1000, 5)
  if (res.triggered) {
    reportSecurityIncident(payload, {
      code: 'INC_MULTISITES_AUTH_FAILURE',
      kind: 'incident',
      severity: 'critical',
      title: 'Repeated invalid Multisites HMAC/SSO authentication attempts',
      description: `${res.count} rejected Multisites auth requests (${args.code}) to ${args.pathname} from ${maskedIp}.`,
      recommendation:
        'Verify your Hub/Spoke signing secret synchronization or rotate the site signing key if probing is suspected.',
      keyDimension: maskedIp,
      evidence: {
        failureCode: args.code,
        pathname: args.pathname,
        subnet: maskedIp,
        attemptsIn5Min: res.count,
      },
    })
    return true
  }
  return false
}
