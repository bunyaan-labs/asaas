#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const defaultRepoRoot = path.resolve(__dirname, '..')

const EXACT_PIN_PACKAGES = new Set(['react', 'react-dom', 'next', '@types/react', '@types/react-dom'])

export function stripRangePrefix(spec) {
  return String(spec ?? '').trim().replace(/^[~^]/, '')
}

export function collectBunyaanWorkspaceVersions(repoRoot) {
  const versions = new Map()
  for (const parentFolder of ['plugins', 'packages']) {
    const parentDir = path.join(repoRoot, parentFolder)
    if (!fs.existsSync(parentDir)) continue
    for (const entry of fs.readdirSync(parentDir, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name === 'node_modules') continue
      const pkgPath = path.join(parentDir, entry.name, 'package.json')
      if (!fs.existsSync(pkgPath)) continue
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
        if (
          typeof pkg?.name === 'string' &&
          pkg.name.startsWith('@bunyaan/') &&
          typeof pkg?.version === 'string' &&
          pkg.version.trim().length > 0
        ) {
          versions.set(pkg.name, pkg.version.trim())
        }
      } catch {
        // Skip unreadable workspace manifests
      }
    }
  }
  return versions
}

function lookupAsaasVersion(asaasPkg, depName, preferDev = false) {
  const order = preferDev
    ? ['devDependencies', 'dependencies', 'peerDependencies']
    : ['dependencies', 'devDependencies', 'peerDependencies']
  for (const section of order) {
    const ver = asaasPkg?.[section]?.[depName]
    if (typeof ver === 'string' && ver.trim().length > 0) {
      return ver.trim()
    }
  }
  return null
}

export function syncTemplateVersions(options = {}) {
  const { repoRoot = defaultRepoRoot, dryRun = false, silent = false } = options
  const templatePkgPath = path.join(
    repoRoot,
    'packages',
    'create-asaas-app',
    'template',
    'package.json',
  )
  const asaasPkgPath = path.join(repoRoot, 'plugins', 'asaas', 'package.json')

  const templatePkg = JSON.parse(fs.readFileSync(templatePkgPath, 'utf8'))
  const asaasPkg = JSON.parse(fs.readFileSync(asaasPkgPath, 'utf8'))

  const workspaceVersions = collectBunyaanWorkspaceVersions(repoRoot)
  const rawPayloadVersion = lookupAsaasVersion(asaasPkg, 'payload', true)
  const asaasPayloadVersion = rawPayloadVersion ? stripRangePrefix(rawPayloadVersion) : ''

  const changes = []

  for (const section of ['dependencies', 'devDependencies']) {
    const deps = templatePkg[section]
    if (!deps || typeof deps !== 'object') continue

    for (const [depName, currentSpec] of Object.entries(deps)) {
      if (typeof currentSpec !== 'string') continue
      let nextSpec = null

      if (depName.startsWith('@bunyaan/')) {
        const wsVersion = workspaceVersions.get(depName)
        if (wsVersion) {
          nextSpec = `^${wsVersion}`
        }
      } else if (depName === 'payload' || depName.startsWith('@payloadcms/')) {
        const resolved = lookupAsaasVersion(asaasPkg, depName, section === 'devDependencies')
        const raw = resolved ?? asaasPayloadVersion
        const pinned = stripRangePrefix(raw)
        if (pinned) {
          nextSpec = pinned
        }
      } else if (depName.startsWith('payload-') || depName.includes('/payload-')) {
        const resolved = lookupAsaasVersion(asaasPkg, depName, section === 'devDependencies')
        if (resolved) {
          nextSpec = resolved
        }
      } else if (EXACT_PIN_PACKAGES.has(depName)) {
        const resolved = lookupAsaasVersion(asaasPkg, depName, depName.startsWith('@types/'))
        const pinned = resolved ? stripRangePrefix(resolved) : ''
        if (pinned) {
          nextSpec = pinned
        }
      }

      if (nextSpec && nextSpec !== currentSpec) {
        deps[depName] = nextSpec
        changes.push({ section, name: depName, from: currentSpec, to: nextSpec })
      }
    }
  }

  const written = changes.length > 0 && !dryRun
  if (written) {
    fs.writeFileSync(templatePkgPath, JSON.stringify(templatePkg, null, 2) + '\n', 'utf8')
  }

  if (!silent) {
    if (changes.length === 0) {
      console.log('✅ template/package.json is already in sync with workspace and Asaas versions.')
    } else {
      const prefix = dryRun ? '🔍 [dry-run] Would update' : '✅ Updated'
      console.log(`${prefix} ${changes.length} dependency version(s) in template/package.json:`)
      for (const ch of changes) {
        console.log(`  - [${ch.section}] ${ch.name}: ${ch.from} -> ${ch.to}`)
      }
    }
  }

  return { templatePkgPath, changes, written }
}

const isDirectExecution = Boolean(
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url,
)

if (isDirectExecution) {
  const dryRun = process.argv.includes('--dry-run')
  syncTemplateVersions({ dryRun })
}
