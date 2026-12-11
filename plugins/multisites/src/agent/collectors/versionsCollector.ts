import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { InstalledVersions } from '../../types'

let cachedVersions: InstalledVersions | null = null

function readJsonFile(filePath: string): Record<string, unknown> | null {
  try {
    if (!existsSync(filePath)) return null
    return JSON.parse(readFileSync(filePath, 'utf8')) as Record<string, unknown>
  } catch {
    return null
  }
}

function resolveInstalledPackageVersion(
  pkgName: string,
  rootDir: string,
): string | undefined {
  // 1. Direct node_modules resolution
  const directPkgPath = join(rootDir, 'node_modules', ...pkgName.split('/'), 'package.json')
  const direct = readJsonFile(directPkgPath)
  if (typeof direct?.version === 'string') return direct.version

  // 2. Node require.resolve fallback (works with pnpm symlinks)
  try {
    const req = createRequire(join(rootDir, 'package.json'))
    const entry = req.resolve(`${pkgName}/package.json`)
    const resolved = readJsonFile(entry)
    if (typeof resolved?.version === 'string') return resolved.version
  } catch {
    // Package may not export ./package.json or is not installed
  }

  return undefined
}

export function collectInstalledVersions(forceRefresh = false): InstalledVersions {
  if (cachedVersions && !forceRefresh) {
    return cachedVersions
  }

  const rootDir = resolve(process.cwd())
  const rootPkg = readJsonFile(join(rootDir, 'package.json'))
  const declaredDeps: Record<string, string> = {
    ...((rootPkg?.dependencies as Record<string, string>) ?? {}),
    ...((rootPkg?.devDependencies as Record<string, string>) ?? {}),
  }

  const payloadPackages: Record<string, string> = {}
  const bunyaanPackages: Record<string, string> = {}
  let dbAdapter: InstalledVersions['dbAdapter']

  const allNames = new Set<string>([
    'next',
    'react',
    'payload',
    '@bunyaan/asaas',
    '@bunyaan/payload-multisites',
    '@bunyaan/payload-realtime',
    '@bunyaan/payload-ai',
    '@bunyaan/payload-social',
    '@bunyaan/payload-marketing',
    '@bunyaan/payload-categorization',
    '@bunyaan/payload-gamifications',
    '@bunyaan/payload-frontend-editor',
    ...Object.keys(declaredDeps),
  ])

  for (const name of allNames) {
    if (
      !name.startsWith('@payloadcms/') &&
      !name.startsWith('@bunyaan/') &&
      name !== 'next' &&
      name !== 'react' &&
      name !== 'payload'
    ) {
      continue
    }

    const installed = resolveInstalledPackageVersion(name, rootDir) ?? declaredDeps[name]
    if (!installed) continue

    const cleanVersion = installed.replace(/^[\^~]/, '')

    if (name.startsWith('@payloadcms/')) {
      payloadPackages[name] = cleanVersion
      if (name.startsWith('@payloadcms/db-')) {
        dbAdapter = { name, version: cleanVersion }
      }
    } else if (name.startsWith('@bunyaan/')) {
      bunyaanPackages[name] = cleanVersion
    }
  }

  // Also locate multisites own package.json cleanly in monorepo/non-bundled layouts
  if (!bunyaanPackages['@bunyaan/payload-multisites']) {
    if (
      rootPkg?.name === '@bunyaan/payload-multisites' &&
      typeof rootPkg.version === 'string'
    ) {
      bunyaanPackages['@bunyaan/payload-multisites'] = rootPkg.version
    } else {
      try {
        let dir = dirname(fileURLToPath(import.meta.url))
        for (let i = 0; i < 4; i++) {
          const candidate = readJsonFile(join(dir, 'package.json'))
          if (
            candidate?.name === '@bunyaan/payload-multisites' &&
            typeof candidate.version === 'string'
          ) {
            bunyaanPackages['@bunyaan/payload-multisites'] = candidate.version
            break
          }
          const parent = dirname(dir)
          if (parent === dir) break
          dir = parent
        }
      } catch {
        // ignore when import.meta.url is not a file URL in bundled environments
      }
    }
  }

  const nextVer = resolveInstalledPackageVersion('next', rootDir) ?? declaredDeps.next?.replace(/^[\^~]/, '')
  const reactVer = resolveInstalledPackageVersion('react', rootDir) ?? declaredDeps.react?.replace(/^[\^~]/, '')
  const payloadVer = resolveInstalledPackageVersion('payload', rootDir) ?? declaredDeps.payload?.replace(/^[\^~]/, '')

  const payloadLockstepMismatches: InstalledVersions['payloadPackages'] extends Record<string, string>
    ? InstalledVersions['payloadLockstepMismatches']
    : never = []

  if (payloadVer) {
    for (const [pkgName, installed] of Object.entries(payloadPackages)) {
      if (pkgName.startsWith('@payloadcms/') && installed !== payloadVer) {
        payloadLockstepMismatches.push({
          packageName: pkgName,
          installed,
          expected: payloadVer,
        })
      }
    }
  }

  cachedVersions = {
    node: process.version.replace(/^v/, ''),
    next: nextVer,
    react: reactVer,
    payload: payloadVer,
    dbAdapter,
    payloadPackages,
    payloadLockstepMismatches,
    bunyaanPackages,
    appVersion:
      process.env.APP_VERSION ||
      (typeof rootPkg?.version === 'string' ? rootPkg.version : undefined),
    gitCommitSha:
      process.env.GIT_COMMIT_SHA ||
      process.env.VERCEL_GIT_COMMIT_SHA ||
      process.env.DOKPLOY_GIT_COMMIT ||
      undefined,
    nodeEnv: process.env.NODE_ENV || 'development',
  }

  return cachedVersions
}

export function resetInstalledVersionsCache(): void {
  cachedVersions = null
}
