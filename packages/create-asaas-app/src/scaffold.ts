import fs from 'node:fs'
import path from 'node:path'
import { generateCryptoSecrets } from './utils/secrets.js'

export type MultisitesMode = 'disabled' | 'agent' | 'hub'

export interface ScaffoldOptions {
  projectName: string
  targetDir: string
  templateDir: string
  databaseChoice?: 'mongodb' | 'postgres'
  multisitesMode?: MultisitesMode
  bunyaanVersion?: string
}

export function resolveCliPackageVersion(templateDir: string): string | null {
  try {
    const cliPkgPath = path.resolve(templateDir, '..', 'package.json')
    if (!fs.existsSync(cliPkgPath)) return null
    const cliPkg = JSON.parse(fs.readFileSync(cliPkgPath, 'utf8'))
    if (
      cliPkg?.name === '@bunyaan/create-asaas-app' &&
      typeof cliPkg?.version === 'string' &&
      cliPkg.version.trim().length > 0
    ) {
      return cliPkg.version.trim()
    }
  } catch {
    // Fall back to versions declared in template/package.json
  }
  return null
}

export interface UpdateDocsOptions {
  targetDir: string
  templateDir: string
}

export interface UpdateDocsResult {
  updatedCount: number
  targetDocsDir: string
}

const IGNORE_PATTERNS = new Set([
  'node_modules',
  '.next',
  '.turbo',
  '.git',
  'dist',
  'test-results',
  'playwright-report',
  '.payload',
  'tsconfig.tsbuildinfo',
])

export function copyDirectoryRecursive(src: string, dest: string): number {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true })
  }

  let count = 0
  const entries = fs.readdirSync(src, { withFileTypes: true })

  for (const entry of entries) {
    if (IGNORE_PATTERNS.has(entry.name)) {
      continue
    }

    const srcPath = path.join(src, entry.name)
    // Handle npm's renaming quirks (_gitignore -> .gitignore, _dockerignore -> .dockerignore)
    let destName = entry.name
    if (destName === '_gitignore') destName = '.gitignore'
    if (destName === '_dockerignore') destName = '.dockerignore'
    if (destName === '_env.example') destName = '.env.example'

    const destPath = path.join(dest, destName)

    if (entry.isDirectory()) {
      count += copyDirectoryRecursive(srcPath, destPath)
    } else {
      fs.copyFileSync(srcPath, destPath)
      count++
    }
  }

  return count
}

/**
 * Replaces existing documentation files in the target project with the latest versions from template/docs.
 * Does not touch or overwrite any code, configuration, or user files.
 */
export function updateDocsFiles(options: UpdateDocsOptions): UpdateDocsResult {
  const { targetDir, templateDir } = options
  const templateDocsDir = path.join(templateDir, 'docs')
  const targetDocsDir = path.join(targetDir, 'docs')

  if (!fs.existsSync(templateDocsDir)) {
    throw new Error(`Template docs directory not found at: ${templateDocsDir}`)
  }

  const updatedCount = copyDirectoryRecursive(templateDocsDir, targetDocsDir)

  return {
    updatedCount,
    targetDocsDir,
  }
}

export function scaffoldProject(options: ScaffoldOptions): void {
  const {
    projectName,
    targetDir,
    templateDir,
    databaseChoice = 'mongodb',
    multisitesMode = 'disabled',
    bunyaanVersion,
  } = options

  // 1. Copy template files recursively
  copyDirectoryRecursive(templateDir, targetDir)

  // 2. Generate cryptographically strong secrets
  const secrets = generateCryptoSecrets()

  // 3. Configure .env from .env.example
  const envExamplePath = path.join(targetDir, '.env.example')
  const envDestPath = path.join(targetDir, '.env')

  let envContent = ''
  if (fs.existsSync(envExamplePath)) {
    envContent = fs.readFileSync(envExamplePath, 'utf8')
  } else {
    envContent = [
      '# Database connection string',
      databaseChoice === 'postgres'
        ? 'DATABASE_URL=postgresql://127.0.0.1:5432/foundation-database'
        : '# Leave DATABASE_URL empty or commented out in dev to auto-start in-memory MongoDB.\n#DATABASE_URL=mongodb://127.0.0.1/foundation-database',
      '',
      'PAYLOAD_SECRET=__PAYLOAD_SECRET__',
      'BETTER_AUTH_SECRET=__BETTER_AUTH_SECRET__',
      'NEXT_PUBLIC_SERVER_URL=http://localhost:3030',
      'CRON_SECRET=__CRON_SECRET__',
      'PREVIEW_SECRET=__PREVIEW_SECRET__',
      'MAX_UPLOAD_FILESIZE_MB=64',
      'ASAAS_DEFAULT_CURRENCY=USD',
      '',
    ].join('\n')
  }

  // Configure DATABASE_URL according to the chosen database engine:
  // - mongodb (default): keep DATABASE_URL commented out so dev automatically falls back to in-memory MongoDB
  // - postgres: enable a PostgreSQL connection string (no in-memory fallback for Postgres)
  if (databaseChoice === 'postgres') {
    envContent = envContent.replace(/^(DATABASE_URL=mongodb:\/\/[^\r\n]*)/m, '#$1')
    if (/^#DATABASE_URL=postgresql:\/\/[^\r\n]*/m.test(envContent)) {
      envContent = envContent.replace(
        /^#DATABASE_URL=postgresql:\/\/[^\r\n]*/m,
        'DATABASE_URL=postgresql://127.0.0.1:5432/foundation-database',
      )
    } else if (!/^DATABASE_URL=postgresql:\/\/[^\r\n]*/m.test(envContent)) {
      envContent = `DATABASE_URL=postgresql://127.0.0.1:5432/foundation-database\n${envContent}`
    }
  } else {
    envContent = envContent.replace(/^(DATABASE_URL=[^\r\n]*)/gm, '#$1')
  }

  // Keep Stripe Express enabled by default in generated .env by omitting all Stripe keys
  // (users can consult .env.example to opt into Direct or self-hosted Connect mode).
  envContent = envContent.replace(
    /# ── Stripe[\s\S]*?(?=# ── Mollie)/,
    '# ── Stripe Express (enabled by default — no Stripe keys required; see .env.example for Direct/Connect mode)\n\n',
  )
  envContent = envContent.replace(
    /^[ \t]*#?[ \t]*(?:NEXT_PUBLIC_)?STRIPE_[A-Z0-9_]*=.*(?:\r?\n)?/gm,
    '',
  )

  // Replace secret placeholders with real crypto keys
  envContent = envContent
    .replace(/PAYLOAD_SECRET=[^\r\n]*/, `PAYLOAD_SECRET=${secrets.payloadSecret}`)
    .replace(/BETTER_AUTH_SECRET=[^\r\n]*/, `BETTER_AUTH_SECRET=${secrets.betterAuthSecret}`)
    .replace(/CRON_SECRET=[^\r\n]*/, `CRON_SECRET=${secrets.cronSecret}`)
    .replace(/PREVIEW_SECRET=[^\r\n]*/, `PREVIEW_SECRET=${secrets.previewSecret}`)

  if (!envContent.includes('PAYLOAD_SECRET=')) {
    envContent += `\nPAYLOAD_SECRET=${secrets.payloadSecret}\n`
  }
  if (!envContent.includes('BETTER_AUTH_SECRET=')) {
    envContent += `BETTER_AUTH_SECRET=${secrets.betterAuthSecret}\n`
  }
  if (!envContent.includes('CRON_SECRET=')) {
    envContent += `CRON_SECRET=${secrets.cronSecret}\n`
  }
  if (!envContent.includes('PREVIEW_SECRET=')) {
    envContent += `PREVIEW_SECRET=${secrets.previewSecret}\n`
  }

  fs.writeFileSync(envDestPath, envContent, 'utf8')

  // 4. Update package.json name and dependencies
  const pkgJsonPath = path.join(targetDir, 'package.json')
  if (fs.existsSync(pkgJsonPath)) {
    const raw = fs.readFileSync(pkgJsonPath, 'utf8')
    const pkg = JSON.parse(raw)

    pkg.name = projectName
    pkg.version = '0.1.0'
    delete pkg.publishConfig

    const resolvedBunyaanVersion = bunyaanVersion ?? resolveCliPackageVersion(templateDir)
    const targetBunyaanRange = resolvedBunyaanVersion ? `^${resolvedBunyaanVersion}` : null

    // Sync @bunyaan/* dependencies with the published create-asaas-app release version
    // (all @bunyaan/* packages are fixed-versioned together via Changesets).
    for (const section of ['dependencies', 'devDependencies'] as const) {
      const deps = pkg[section]
      if (!deps) continue
      for (const [dep, ver] of Object.entries(deps)) {
        if (dep.startsWith('@bunyaan/') && targetBunyaanRange) {
          deps[dep] = targetBunyaanRange
        } else if (typeof ver === 'string' && ver.startsWith('workspace:')) {
          deps[dep] = targetBunyaanRange ?? '^1.0.0'
        }
      }
    }

    // Switch database adapter dependency when PostgreSQL is selected
    if (databaseChoice === 'postgres' && pkg.dependencies) {
      const payloadDbVersion =
        pkg.dependencies['@payloadcms/db-mongodb'] ?? pkg.dependencies.payload ?? '^3.97.0'
      delete pkg.dependencies['@payloadcms/db-mongodb']
      pkg.dependencies['@payloadcms/db-postgres'] = payloadDbVersion
      if (pkg.devDependencies) {
        delete pkg.devDependencies['mongodb-memory-server']
      }
      if (Array.isArray(pkg.pnpm?.onlyBuiltDependencies)) {
        pkg.pnpm.onlyBuiltDependencies = pkg.pnpm.onlyBuiltDependencies.filter(
          (dep: string) => dep !== 'mongodb-memory-server',
        )
      }
    }

    fs.writeFileSync(pkgJsonPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8')
  }

  // 4b. Switch Payload config and Next config when PostgreSQL is selected
  if (databaseChoice === 'postgres') {
    const payloadConfigPath = path.join(targetDir, 'src', 'payload.config.ts')
    if (fs.existsSync(payloadConfigPath)) {
      let payloadConfigContent = fs.readFileSync(payloadConfigPath, 'utf8')
      payloadConfigContent = payloadConfigContent
        .replace(
          "import { mongooseAdapter } from '@payloadcms/db-mongodb'",
          "import { postgresAdapter } from '@payloadcms/db-postgres'",
        )
        .replace(
          /if \(!databaseURL\) \{[\s\S]*?throw new Error\('DATABASE_URL is required in production'\)\s*\}\s*\}/,
          [
            'if (!databaseURL) {',
            '    throw new Error(',
            "      'DATABASE_URL is required for PostgreSQL. Set it in .env (e.g. postgresql://127.0.0.1:5432/foundation-database).',",
            '    )',
            '  }',
          ].join('\n'),
        )
        .replace(
          /db:\s*mongooseAdapter\(\{\s*url:\s*databaseURL,\s*\}\),/,
          [
            'db: postgresAdapter({',
            '      pool: {',
            '        connectionString: databaseURL,',
            '      },',
            '    }),',
          ].join('\n'),
        )
      fs.writeFileSync(payloadConfigPath, payloadConfigContent, 'utf8')
    }

    const nextConfigPath = path.join(targetDir, 'next.config.ts')
    if (fs.existsSync(nextConfigPath)) {
      const nextConfigContent = fs.readFileSync(nextConfigPath, 'utf8')
      const updatedNextConfig = nextConfigContent.replace(
        /,\s*'mongodb-memory-server'/,
        '',
      )
      fs.writeFileSync(nextConfigPath, updatedNextConfig, 'utf8')
    }
  }

  // 5. Configure Multisites mode when explicitly requested (disabled by default)
  if (multisitesMode === 'agent' || multisitesMode === 'hub') {
    const payloadConfigPath = path.join(targetDir, 'src', 'payload.config.ts')
    if (fs.existsSync(payloadConfigPath)) {
      const payloadConfigContent = fs.readFileSync(payloadConfigPath, 'utf8')
      const agentBlock = [
        '          multisites: {',
        "            role: 'agent',",
        '            useDbConfig: true,',
        '            heartbeatIntervalMinutes: 5,',
        '            sso: {',
        '              enabled: true,',
        '            },',
        '          },',
      ].join('\n')

      const hubBlock = [
        '          realtime: true,',
        '          multisites: {',
        "            role: 'hub',",
        '            pollIntervalMinutes: 5,',
        "            allowPrivateNetworks: process.env.NODE_ENV !== 'production',",
        '            realtime: {',
        '              coalesceWindowMs: 1000,',
        '              enablePresence: true,',
        '            },',
        '          },',
      ].join('\n')

      const nextPayloadConfig = payloadConfigContent.replace(
        /^[ \t]*multisites:\s*false,/m,
        multisitesMode === 'hub' ? hubBlock : agentBlock,
      )
      fs.writeFileSync(payloadConfigPath, nextPayloadConfig, 'utf8')
    }

    if (multisitesMode === 'hub') {
      const customScssPath = path.join(targetDir, 'src', 'app', '(payload)', 'custom.scss')
      if (fs.existsSync(customScssPath)) {
        const scssContent = fs.readFileSync(customScssPath, 'utf8')
        const nextScss = scssContent.replace(
          /^\/\/\s*(@use\s+['"]@bunyaan\/asaas\/multisites\.scss['"];)/m,
          '$1',
        )
        fs.writeFileSync(customScssPath, nextScss, 'utf8')
      }
    }
  }
}

