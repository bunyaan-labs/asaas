import type {
  BaselineVersions,
  InstalledVersions,
  SecurityAdvisory,
  SecurityFinding,
  VersionStatus,
} from '../../types'

function parseSemverTuple(raw?: string | null): [number, number, number] | null {
  if (!raw || typeof raw !== 'string') return null
  const cleaned = raw.trim().replace(/^v/i, '').split(/[-+]/)[0]
  if (!cleaned) return null
  const parts = cleaned.split('.').map((p) => Number(p))
  if (parts.length === 0 || parts.some((n) => !Number.isInteger(n) || n < 0)) return null
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0]
}

/**
 * Returns -1 if a < b, 0 if a == b, 1 if a > b.
 */
export function compareSemver(a?: string | null, b?: string | null): number | null {
  const pa = parseSemverTuple(a)
  const pb = parseSemverTuple(b)
  if (!pa || !pb) return null

  for (let i = 0; i < 3; i += 1) {
    if (pa[i]! < pb[i]!) return -1
    if (pa[i]! > pb[i]!) return 1
  }
  return 0
}

export interface OutdatedPackageInfo {
  packageName: string
  installed: string
  baseline: string
}

export interface VersionEvaluationResult {
  versionStatus: VersionStatus
  outdatedPackages: OutdatedPackageInfo[]
  matchedAdvisories: SecurityAdvisory[]
  advisoryFindings: SecurityFinding[]
}

function lookupInstalledVersion(versions: InstalledVersions, packageName: string): string | undefined {
  if (packageName === 'node') return versions.node
  if (packageName === 'next') return versions.next
  if (packageName === 'react') return versions.react
  if (packageName === 'payload') return versions.payload
  if (packageName === '@bunyaan/asaas' || packageName === 'asaas') {
    return versions.bunyaanPackages?.['@bunyaan/asaas']
  }
  if (packageName === '@bunyaan/payload-multisites' || packageName === 'multisites') {
    return versions.bunyaanPackages?.['@bunyaan/payload-multisites']
  }
  return (
    versions.payloadPackages?.[packageName] ??
    versions.bunyaanPackages?.[packageName] ??
    undefined
  )
}

export function evaluateSiteVersions(
  versions: InstalledVersions | undefined | null,
  baseline: BaselineVersions = {},
  advisories: SecurityAdvisory[] = [],
): VersionEvaluationResult {
  if (!versions) {
    return {
      versionStatus: 'unknown',
      outdatedPackages: [],
      matchedAdvisories: [],
      advisoryFindings: [],
    }
  }

  const outdatedPackages: OutdatedPackageInfo[] = []
  const matchedAdvisories: SecurityAdvisory[] = []
  const advisoryFindings: SecurityFinding[] = []

  const checks: Array<[string, string | undefined, string | undefined]> = [
    ['node', versions.node, baseline.node],
    ['next', versions.next, baseline.next],
    ['payload', versions.payload, baseline.payload],
    ['@bunyaan/asaas', versions.bunyaanPackages?.['@bunyaan/asaas'], baseline.asaas],
    [
      '@bunyaan/payload-multisites',
      versions.bunyaanPackages?.['@bunyaan/payload-multisites'],
      baseline.multisites,
    ],
  ]

  for (const [pkg, inst, base] of checks) {
    if (!inst || !base) continue
    const cmp = compareSemver(inst, base)
    if (cmp !== null && cmp < 0) {
      outdatedPackages.push({ packageName: pkg, installed: inst, baseline: base })
    }
  }

  for (const adv of advisories) {
    const installed = lookupInstalledVersion(versions, adv.packageName)
    if (!installed) continue
    const cmp = compareSemver(installed, adv.affectedBelow)
    if (cmp !== null && cmp < 0) {
      matchedAdvisories.push(adv)
      advisoryFindings.push({
        code: 'SEC_PACKAGE_ADVISORY',
        kind: 'posture',
        severity: adv.severity ?? 'high',
        title: `Security Advisory: ${adv.packageName} (${installed})`,
        description: `${adv.title}. Installed version ${installed} is below patched threshold ${adv.affectedBelow}.`,
        recommendation: adv.fixedIn
          ? `Upgrade ${adv.packageName} to ${adv.fixedIn} or later.`
          : `Upgrade ${adv.packageName} to >= ${adv.affectedBelow}.`,
        keyDimension: adv.packageName,
        evidence: {
          packageName: adv.packageName,
          installed,
          affectedBelow: adv.affectedBelow,
          fixedIn: adv.fixedIn,
          advisoryUrl: adv.advisoryUrl,
        },
      })
    }
  }

  const hasMismatch = (versions.payloadLockstepMismatches?.length ?? 0) > 0
  let versionStatus: VersionStatus = 'up_to_date'
  if (matchedAdvisories.length > 0 || hasMismatch) {
    versionStatus = 'advisory'
  } else if (outdatedPackages.length > 0) {
    versionStatus = 'outdated'
  }

  return {
    versionStatus,
    outdatedPackages,
    matchedAdvisories,
    advisoryFindings,
  }
}
