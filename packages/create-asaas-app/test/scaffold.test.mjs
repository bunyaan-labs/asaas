import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import {
  scaffoldProject,
  updateDocsFiles,
} from '../dist/index.js'
import { syncTemplateVersions } from '../../../scripts/sync-template-versions.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const templateDir = path.resolve(__dirname, '../template')

test('updateDocsFiles updates docs without modifying other project files', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'create-asaas-app-test-'))

  try {
    // 1. Simulate an existing project with existing code and an outdated doc file
    const srcDir = path.join(tmpDir, 'src')
    fs.mkdirSync(srcDir, { recursive: true })
    const codeFile = path.join(srcDir, 'index.ts')
    fs.writeFileSync(codeFile, 'export const secretCode = 42', 'utf8')

    const docsDir = path.join(tmpDir, 'docs')
    const outdatedDocDir = path.join(docsDir, 'getting-started')
    fs.mkdirSync(outdatedDocDir, { recursive: true })
    const outdatedDoc = path.join(outdatedDocDir, '02-project-structure.md')
    fs.writeFileSync(outdatedDoc, '# Old Project Structure Draft', 'utf8')

    const customUserDoc = path.join(docsDir, 'custom-internal-notes.md')
    fs.writeFileSync(customUserDoc, '# Internal Developer Notes', 'utf8')

    // 2. Run updateDocsFiles
    const result = updateDocsFiles({
      targetDir: tmpDir,
      templateDir,
    })

    // 3. Assertions
    assert.ok(result.updatedCount > 0, 'Should update docs files')
    assert.equal(result.targetDocsDir, docsDir)

    // Code file must remain completely untouched
    assert.equal(fs.readFileSync(codeFile, 'utf8'), 'export const secretCode = 42')

    // Outdated doc must be replaced with the latest template version
    const updatedDocContent = fs.readFileSync(outdatedDoc, 'utf8')
    assert.notEqual(updatedDocContent, '# Old Project Structure Draft')
    assert.ok(updatedDocContent.includes('Project Structure') || updatedDocContent.length > 50)

    // Custom user doc should not be deleted
    assert.equal(fs.readFileSync(customUserDoc, 'utf8'), '# Internal Developer Notes')

    // Other template docs should be present
    assert.ok(fs.existsSync(path.join(docsDir, 'guides', 'ecommerce.md')))
    assert.ok(fs.existsSync(path.join(docsDir, 'guides', 'multi-currency.md')))
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('CLI: non-empty existing project informs user and exits without changes when answered "no"', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'create-asaas-app-cli-no-'))
  try {
    fs.writeFileSync(path.join(tmpDir, 'package.json'), '{"name":"existing-app"}', 'utf8')
    const cliPath = path.resolve(__dirname, '../dist/index.js')

    const result = spawnSync(process.execPath, [cliPath, tmpDir], {
      input: 'n\n',
      encoding: 'utf8',
    })

    assert.equal(result.status, 0)
    assert.ok(
      result.stdout.includes('is an existing project and is not empty'),
      'Must inform user that project is not empty',
    )
    assert.ok(
      result.stdout.includes('will not override or replace any existing files'),
      'Must inform user it will not override',
    )
    assert.ok(
      result.stdout.includes('No changes made. Exiting.'),
      'Must exit cleanly when declined',
    )
    assert.ok(!fs.existsSync(path.join(tmpDir, 'docs')), 'Docs should not be created when declined')
    assert.equal(
      fs.readFileSync(path.join(tmpDir, 'package.json'), 'utf8'),
      '{"name":"existing-app"}',
    )
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('CLI: non-empty existing project informs user and replaces docs files when answered "yes"', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'create-asaas-app-cli-yes-'))
  try {
    fs.writeFileSync(path.join(tmpDir, 'package.json'), '{"name":"existing-app"}', 'utf8')
    const cliPath = path.resolve(__dirname, '../dist/index.js')

    const result = spawnSync(process.execPath, [cliPath, tmpDir], {
      input: 'y\n',
      encoding: 'utf8',
    })

    assert.equal(result.status, 0)
    assert.ok(
      result.stdout.includes('is an existing project and is not empty'),
      'Must inform user that project is not empty',
    )
    assert.ok(result.stdout.includes('Successfully updated'), 'Must report updated docs count')
    assert.ok(
      fs.existsSync(path.join(tmpDir, 'docs', 'getting-started', '02-project-structure.md')),
      'Must write updated docs',
    )
    // Existing code/config must NOT be touched
    assert.equal(
      fs.readFileSync(path.join(tmpDir, 'package.json'), 'utf8'),
      '{"name":"existing-app"}',
    )
    assert.ok(
      !fs.existsSync(path.join(tmpDir, '.env')),
      'Must not overwrite or create .env in existing project',
    )
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('throws if template docs directory does not exist', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'create-asaas-app-fail-'))
  try {
    assert.throws(() => {
      updateDocsFiles({
        targetDir: tmpDir,
        templateDir: path.join(tmpDir, 'non-existent-template'),
      })
    }, /Template docs directory not found/)
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('scaffoldProject leaves multisites disabled by default', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'create-asaas-app-default-ms-'))
  try {
    scaffoldProject({
      projectName: 'default-site',
      targetDir: tmpDir,
      templateDir,
    })

    const payloadConfig = fs.readFileSync(path.join(tmpDir, 'src', 'payload.config.ts'), 'utf8')
    assert.ok(
      payloadConfig.includes('multisites: false,'),
      'Default scaffold must set multisites: false',
    )

    const customScss = fs.readFileSync(
      path.join(tmpDir, 'src', 'app', '(payload)', 'custom.scss'),
      'utf8',
    )
    assert.ok(customScss.includes("// @use '@bunyaan/asaas/multisites.scss';"))
    assert.ok(!/^@use\s+['"]@bunyaan\/asaas\/multisites\.scss['"];/m.test(customScss))

    const envExample = fs.readFileSync(path.join(tmpDir, '.env.example'), 'utf8')
    assert.ok(envExample.includes('#MULTISITES_HUB_URL='))

    const msDoc = fs.readFileSync(
      path.join(tmpDir, 'docs', 'guides', 'multisites.md'),
      'utf8',
    )
    assert.ok(msDoc.includes('plugins.multisites: false'))
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('scaffoldProject configures Spoke (agent) and Hub modes when explicitly requested', () => {
  const agentDir = fs.mkdtempSync(path.join(os.tmpdir(), 'create-asaas-app-agent-'))
  const hubDir = fs.mkdtempSync(path.join(os.tmpdir(), 'create-asaas-app-hub-'))
  try {
    scaffoldProject({
      projectName: 'spoke-site',
      targetDir: agentDir,
      templateDir,
      multisitesMode: 'agent',
    })

    const agentConfig = fs.readFileSync(path.join(agentDir, 'src', 'payload.config.ts'), 'utf8')
    assert.ok(agentConfig.includes("role: 'agent'"))
    assert.ok(!agentConfig.includes('multisites: false,'))

    const agentScss = fs.readFileSync(
      path.join(agentDir, 'src', 'app', '(payload)', 'custom.scss'),
      'utf8',
    )
    assert.ok(!/^@use\s+['"]@bunyaan\/asaas\/multisites\.scss['"];/m.test(agentScss))

    scaffoldProject({
      projectName: 'hub-site',
      targetDir: hubDir,
      templateDir,
      multisitesMode: 'hub',
    })

    const hubConfig = fs.readFileSync(path.join(hubDir, 'src', 'payload.config.ts'), 'utf8')
    assert.ok(hubConfig.includes("role: 'hub'"))
    assert.ok(hubConfig.includes('realtime: true'))
    assert.ok(!hubConfig.includes('multisites: false,'))

    const hubScss = fs.readFileSync(
      path.join(hubDir, 'src', 'app', '(payload)', 'custom.scss'),
      'utf8',
    )
    assert.ok(/^@use\s+['"]@bunyaan\/asaas\/multisites\.scss['"];/m.test(hubScss))
  } finally {
    fs.rmSync(agentDir, { recursive: true, force: true })
    fs.rmSync(hubDir, { recursive: true, force: true })
  }
})

test('scaffoldProject produces a standalone app with required dependencies and no monorepo paths', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'create-asaas-app-standalone-'))
  try {
    scaffoldProject({
      projectName: 'standalone-site',
      targetDir: tmpDir,
      templateDir,
    })

    const pkg = JSON.parse(fs.readFileSync(path.join(tmpDir, 'package.json'), 'utf8'))
    for (const reqDep of [
      '@bunyaan/asaas',
      '@bunyaan/payload-ai',
      '@bunyaan/payload-categorization',
      '@bunyaan/payload-frontend-editor',
      '@bunyaan/payload-gamifications',
      '@bunyaan/payload-marketing',
      '@bunyaan/payload-multisites',
      '@bunyaan/payload-realtime',
      '@bunyaan/payload-social',
      '@payloadcms/plugin-import-export',
    ]) {
      assert.ok(pkg.dependencies?.[reqDep], `Standalone template must declare dependency ${reqDep}`)
    }
    for (const reqDevDep of [
      '@tailwindcss/postcss',
      '@tailwindcss/typography',
      '@types/nodemailer',
      'tw-animate-css',
      'sass',
      'mongodb-memory-server',
    ]) {
      assert.ok(
        pkg.devDependencies?.[reqDevDep],
        `Standalone template must declare devDependency ${reqDevDep}`,
      )
    }

    assert.ok(
      !fs.existsSync(path.join(tmpDir, 'tsconfig.tsbuildinfo')),
      'Stale tsconfig.tsbuildinfo must not be copied into scaffolded projects',
    )

    const nextConfig = fs.readFileSync(path.join(tmpDir, 'next.config.ts'), 'utf8')
    assert.ok(
      !nextConfig.includes("path.resolve(dirname, '../../')"),
      'next.config.ts must not point turbopack.root outside the app directory',
    )
    assert.ok(
      !nextConfig.includes('../../node_modules'),
      'next.config.ts must not reference monorepo ../../node_modules',
    )

    for (const relFile of [
      'tsconfig.json',
      'vitest.config.mts',
      path.join('src', 'app', '(frontend)', 'globals.css'),
    ]) {
      const content = fs.readFileSync(path.join(tmpDir, relFile), 'utf8')
      assert.ok(
        !content.includes('plugins/'),
        `${relFile} must not reference monorepo plugins/ paths`,
      )
    }

    const importMap = fs.readFileSync(
      path.join(tmpDir, 'src', 'app', '(payload)', 'admin', 'importMap.js'),
      'utf8',
    )
    assert.ok(
      !importMap.includes("'@/") && !importMap.includes('"@/'),
      'importMap.js must not contain monorepo @/ plugin imports',
    )

    const cliPkg = JSON.parse(
      fs.readFileSync(path.resolve(templateDir, '..', 'package.json'), 'utf8'),
    )
    for (const [dep, ver] of Object.entries(pkg.dependencies)) {
      if (dep.startsWith('@bunyaan/')) {
        assert.equal(
          ver,
          `^${cliPkg.version}`,
          `${dep} must automatically track @bunyaan/create-asaas-app version (^${cliPkg.version})`,
        )
      }
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('scaffoldProject syncs @bunyaan/* dependencies to an explicit release version', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'create-asaas-app-version-sync-'))
  try {
    scaffoldProject({
      projectName: 'version-sync-site',
      targetDir: tmpDir,
      templateDir,
      bunyaanVersion: '1.0.4',
    })

    const pkg = JSON.parse(fs.readFileSync(path.join(tmpDir, 'package.json'), 'utf8'))
    assert.equal(pkg.dependencies['@bunyaan/asaas'], '^1.0.4')
    assert.equal(pkg.dependencies['@bunyaan/payload-ai'], '^1.0.4')
    assert.equal(pkg.dependencies['@bunyaan/payload-social'], '^1.0.4')
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('scaffoldProject enables Stripe Express by default, sets 64M upload, removes asaas.bunyaan.io, and centers View Site header link', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'create-asaas-app-defaults-'))
  try {
    scaffoldProject({
      projectName: 'defaults-site',
      targetDir: tmpDir,
      templateDir,
    })

    const envContent = fs.readFileSync(path.join(tmpDir, '.env'), 'utf8')
    assert.ok(
      !/^\s*#?\s*(?:NEXT_PUBLIC_)?STRIPE_[A-Z0-9_]*=/m.test(envContent),
      'Generated .env must omit all Stripe key variables so Stripe Express is enabled by default',
    )
    assert.ok(
      !envContent.includes('asaas.bunyaan.io'),
      'Generated .env must not contain asaas.bunyaan.io',
    )
    assert.ok(
      envContent.includes('MAX_UPLOAD_FILESIZE_MB=64'),
      'Generated .env must set MAX_UPLOAD_FILESIZE_MB=64',
    )

    const envExample = fs.readFileSync(path.join(tmpDir, '.env.example'), 'utf8')
    assert.ok(
      !envExample.includes('asaas.bunyaan.io'),
      '.env.example must not contain asaas.bunyaan.io',
    )
    assert.ok(
      envExample.includes('MAX_UPLOAD_FILESIZE_MB=64'),
      '.env.example must set MAX_UPLOAD_FILESIZE_MB=64',
    )
    assert.ok(
      !/^\s*(?:NEXT_PUBLIC_)?STRIPE_[A-Z0-9_]*=/m.test(envExample),
      '.env.example must keep all Stripe keys commented out by default',
    )
    assert.match(
      envExample,
      /Stripe Express/i,
      '.env.example must document that deleting all Stripe keys enables Stripe Express with no keys needed',
    )

    const customScss = fs.readFileSync(
      path.join(tmpDir, 'src', 'app', '(payload)', 'custom.scss'),
      'utf8',
    )
    const homeActionMatch = customScss.match(/\.admin-home-action\s*\{[\s\S]*?\n  \}/)
    assert.ok(homeActionMatch, 'custom.scss must define .admin-home-action')
    assert.ok(
      homeActionMatch[0].includes('margin-inline: auto !important;'),
      '.admin-home-action must be horizontally centered with margin-inline: auto',
    )
    assert.ok(
      !homeActionMatch[0].includes('margin-inline-start:') &&
        !homeActionMatch[0].includes('margin-inline-end:'),
      '.admin-home-action must not override centering with asymmetric inline margins',
    )
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('CLI: skips interactive seed prompts and prints terminal seed hint after scaffolding', async () => {
  const cliPath = path.resolve(__dirname, '../dist/index.js')
  const parentDir = fs.mkdtempSync(path.join(os.tmpdir(), 'create-asaas-app-cli-no-seed-'))
  const targetDir = path.join(parentDir, 'app-no-seed')

  try {
    const res = await new Promise((resolve, reject) => {
      const child = spawn(
        process.execPath,
        [cliPath, targetDir, '--no-install', '--no-git', '--db', 'mongodb', '--pm', 'pnpm'],
        { stdio: ['pipe', 'pipe', 'pipe'] },
      )
      let stdout = ''
      let stderr = ''

      child.stdout.on('data', (chunk) => {
        stdout += String(chunk)
      })
      child.stderr.on('data', (chunk) => {
        stderr += String(chunk)
      })
      child.on('error', reject)
      child.on('exit', (status) => {
        resolve({ status, stdout, stderr })
      })
      child.stdin.end()
    })

    assert.equal(res.status, 0, res.stderr)
    assert.ok(res.stdout.includes('Your Asaas Foundation application is ready!'))
    assert.ok(!res.stdout.includes('Would you like to seed pages?'))
    assert.ok(!res.stdout.includes('Would you like to seed initial mock data'))
    assert.ok(res.stdout.includes('Database Seeding:'))
    assert.ok(res.stdout.includes('DATABASE_URL'))
    assert.ok(res.stdout.includes('pnpm seed'))
    assert.ok(res.stdout.includes('npm run seed'))
    assert.ok(!res.stdout.includes('pnpm seed --pages'))
    assert.ok(!res.stdout.includes('pnpm seed --all'))
  } finally {
    fs.rmSync(parentDir, { recursive: true, force: true })
  }
})

test('scaffoldProject includes standalone Docker deployment files with no monorepo references', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'create-asaas-app-docker-'))
  try {
    scaffoldProject({
      projectName: 'docker-site',
      targetDir: tmpDir,
      templateDir,
    })

    const dockerfilePath = path.join(tmpDir, 'Dockerfile')
    const composePath = path.join(tmpDir, 'docker-compose.yml')
    const dockerignorePath = path.join(tmpDir, '.dockerignore')

    assert.ok(fs.existsSync(dockerfilePath), 'Dockerfile must exist in scaffolded app')
    assert.ok(fs.existsSync(composePath), 'docker-compose.yml must exist in scaffolded app')
    assert.ok(fs.existsSync(dockerignorePath), '.dockerignore must exist in scaffolded app')
    assert.ok(
      !fs.existsSync(path.join(tmpDir, '_dockerignore')),
      '_dockerignore must be renamed to .dockerignore',
    )

    const dockerfile = fs.readFileSync(dockerfilePath, 'utf8')
    assert.ok(dockerfile.includes('FROM node:24-alpine AS base'))
    assert.ok(dockerfile.includes('MONGOMS_DISABLE_POSTINSTALL=1'))
    assert.ok(dockerfile.includes('USER nextjs'))
    assert.ok(dockerfile.includes('next start'))
    for (const forbidden of ['dev/asaas-demo', 'pnpm-workspace.yaml', 'turbo.json', 'plugins/']) {
      assert.ok(!dockerfile.includes(forbidden), `Dockerfile must not reference ${forbidden}`)
    }

    const compose = fs.readFileSync(composePath, 'utf8')
    assert.ok(compose.includes('image: mongo:7.0'))
    assert.ok(compose.includes('DOCKER_DATABASE_URL:-mongodb://mongo:27017/asaas-database'))
    assert.ok(compose.includes('MAX_UPLOAD_FILESIZE_MB:-64'))
    assert.ok(!compose.includes('asaas-demo'))
    assert.ok(!compose.includes('asaas.bunyaan.io'))
    assert.ok(!compose.includes('STRIPE_SECRET_KEY='))
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('scaffoldProject generates resilient layout.tsx and [...slug]/page.tsx for DB-less builds', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'create-asaas-app-resilience-'))
  try {
    scaffoldProject({
      projectName: 'resilient-site',
      targetDir: tmpDir,
      templateDir,
    })

    const layoutSrc = fs.readFileSync(
      path.join(tmpDir, 'src', 'app', '(frontend)', 'layout.tsx'),
      'utf8',
    )
    assert.ok(layoutSrc.includes("import { connection } from 'next/server'"))
    assert.ok(layoutSrc.includes('await connection()'))
    assert.ok(layoutSrc.includes('return await asaasGenerateMetadata()'))
    assert.ok(layoutSrc.includes('catch {'))

    const catchAllSrc = fs.readFileSync(
      path.join(tmpDir, 'src', 'app', '(frontend)', '[...slug]', 'page.tsx'),
      'utf8',
    )
    assert.ok(catchAllSrc.includes('return await asaasCatchAllGenerateStaticParams()'))
    assert.ok(catchAllSrc.includes('catch (error)'))
    assert.ok(catchAllSrc.includes('return []'))
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('syncTemplateVersions syncs @bunyaan/* per workspace package and React/Next/Payload from @bunyaan/asaas', () => {
  const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-template-versions-'))
  try {
    const writeJson = (relPath, data) => {
      const fullPath = path.join(fixtureRoot, relPath)
      fs.mkdirSync(path.dirname(fullPath), { recursive: true })
      fs.writeFileSync(fullPath, JSON.stringify(data, null, 2) + '\n', 'utf8')
    }

    writeJson('plugins/asaas/package.json', {
      name: '@bunyaan/asaas',
      version: '1.2.0',
      dependencies: {
        '@payloadcms/plugin-ecommerce': '^4.1.0',
        'payload-plugin-related-items': '^2.0.1',
        'payload-reserve': '^5.1.0',
      },
      peerDependencies: {
        next: '^17.0.2',
        react: '^19.4.0',
        'react-dom': '^19.4.0',
      },
      devDependencies: {
        payload: '4.1.0',
        '@types/react': '19.4.1',
        '@types/react-dom': '19.4.1',
      },
    })
    writeJson('plugins/ai/package.json', { name: '@bunyaan/payload-ai', version: '1.2.1' })
    writeJson('plugins/social/package.json', { name: '@bunyaan/payload-social', version: '1.3.0' })
    writeJson('packages/create-asaas-app/template/package.json', {
      name: 'my-asaas-app',
      dependencies: {
        '@bunyaan/asaas': '^1.0.0',
        '@bunyaan/payload-ai': '^1.0.0',
        '@bunyaan/payload-social': '^1.0.0',
        '@payloadcms/db-mongodb': '3.97.0',
        '@payloadcms/plugin-ecommerce': '3.97.0',
        next: '16.5.3',
        payload: '3.97.0',
        'payload-plugin-related-items': '^1.0.5',
        'payload-reserve': '3',
        react: '19.3.1',
        'react-dom': '19.3.1',
        sharp: '0.35.5',
      },
      devDependencies: {
        '@types/react': '19.3.0',
        '@types/react-dom': '19.3.0',
        tailwindcss: '^4.3.3',
      },
    })

    const templatePkgPath = path.join(
      fixtureRoot,
      'packages/create-asaas-app/template/package.json',
    )

    // 1. Dry-run reports changes without modifying the file
    const dryRes = syncTemplateVersions({ repoRoot: fixtureRoot, dryRun: true, silent: true })
    assert.equal(dryRes.written, false)
    assert.ok(dryRes.changes.length >= 10)
    const beforeWrite = JSON.parse(fs.readFileSync(templatePkgPath, 'utf8'))
    assert.equal(beforeWrite.dependencies['@bunyaan/asaas'], '^1.0.0')

    // 2. Real run writes synced versions cleanly
    const res = syncTemplateVersions({ repoRoot: fixtureRoot, silent: true })
    assert.equal(res.written, true)
    const updated = JSON.parse(fs.readFileSync(templatePkgPath, 'utf8'))

    assert.equal(updated.dependencies['@bunyaan/asaas'], '^1.2.0')
    assert.equal(updated.dependencies['@bunyaan/payload-ai'], '^1.2.1')
    assert.equal(updated.dependencies['@bunyaan/payload-social'], '^1.3.0')
    assert.equal(updated.dependencies['@payloadcms/db-mongodb'], '4.1.0')
    assert.equal(updated.dependencies['@payloadcms/plugin-ecommerce'], '4.1.0')
    assert.equal(updated.dependencies.payload, '4.1.0')
    assert.equal(updated.dependencies['payload-plugin-related-items'], '^2.0.1')
    assert.equal(updated.dependencies['payload-reserve'], '^5.1.0')
    assert.equal(updated.dependencies.next, '17.0.2')
    assert.equal(updated.dependencies.react, '19.4.0')
    assert.equal(updated.dependencies['react-dom'], '19.4.0')
    assert.equal(updated.dependencies.sharp, '0.35.5')
    assert.equal(updated.devDependencies['@types/react'], '19.4.1')
    assert.equal(updated.devDependencies['@types/react-dom'], '19.4.1')
    assert.equal(updated.devDependencies.tailwindcss, '^4.3.3')

    // 3. Running again is a no-op
    const noopRes = syncTemplateVersions({ repoRoot: fixtureRoot, silent: true })
    assert.equal(noopRes.written, false)
    assert.equal(noopRes.changes.length, 0)
  } finally {
    fs.rmSync(fixtureRoot, { recursive: true, force: true })
  }
})

test('scaffoldProject defaults MongoDB apps to in-memory fallback when DATABASE_URL is unset and configures PostgreSQL cleanly', () => {
  const mongoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'create-asaas-app-mongo-mem-'))
  const pgDir = fs.mkdtempSync(path.join(os.tmpdir(), 'create-asaas-app-pg-'))
  try {
    // 1. Default MongoDB scaffold: DATABASE_URL commented out -> in-memory MongoDB starts out of the box
    scaffoldProject({
      projectName: 'mongo-mem-site',
      targetDir: mongoDir,
      templateDir,
      databaseChoice: 'mongodb',
    })

    const mongoEnv = fs.readFileSync(path.join(mongoDir, '.env'), 'utf8')
    assert.ok(
      !/^DATABASE_URL=/m.test(mongoEnv),
      'Generated MongoDB .env must leave DATABASE_URL commented out so in-memory MongoDB starts automatically',
    )
    assert.ok(
      mongoEnv.includes('#DATABASE_URL=mongodb://127.0.0.1/foundation-database'),
      'Generated MongoDB .env must include a commented MongoDB connection string example',
    )

    const mongoEnvExample = fs.readFileSync(path.join(mongoDir, '.env.example'), 'utf8')
    assert.ok(!/^DATABASE_URL=/m.test(mongoEnvExample))
    assert.match(mongoEnvExample, /in-memory MongoDB/i)

    const mongoPkg = JSON.parse(fs.readFileSync(path.join(mongoDir, 'package.json'), 'utf8'))
    assert.ok(mongoPkg.dependencies['@payloadcms/db-mongodb'])
    assert.ok(mongoPkg.devDependencies['mongodb-memory-server'])
    assert.ok(
      mongoPkg.pnpm?.onlyBuiltDependencies?.includes('mongodb-memory-server'),
      'Standalone package.json must approve mongodb-memory-server build script for pnpm v10',
    )

    const mongoNextConfig = fs.readFileSync(path.join(mongoDir, 'next.config.ts'), 'utf8')
    assert.ok(
      mongoNextConfig.includes("'mongodb-memory-server'"),
      'next.config.ts must list mongodb-memory-server in serverExternalPackages',
    )

    const mongoPayloadConfig = fs.readFileSync(
      path.join(mongoDir, 'src', 'payload.config.ts'),
      'utf8',
    )
    assert.ok(mongoPayloadConfig.includes("const globalForMongo = globalThis"))
    assert.ok(mongoPayloadConfig.includes("(process.env.DATABASE_URL || '').trim()"))
    assert.ok(mongoPayloadConfig.includes('delete globalForMongo._mongoMemoryServerPromise'))
    assert.ok(mongoPayloadConfig.includes("import('mongodb-memory-server')"))
    assert.ok(mongoPayloadConfig.includes('mongooseAdapter'))

    // 2. PostgreSQL scaffold: switches adapter, env URL, package.json, and next.config.ts
    scaffoldProject({
      projectName: 'pg-site',
      targetDir: pgDir,
      templateDir,
      databaseChoice: 'postgres',
    })

    const pgEnv = fs.readFileSync(path.join(pgDir, '.env'), 'utf8')
    assert.ok(
      /^DATABASE_URL=postgresql:\/\/127\.0\.0\.1:5432\/foundation-database$/m.test(pgEnv),
      'Generated PostgreSQL .env must set DATABASE_URL to a PostgreSQL connection string',
    )
    assert.ok(
      !/^DATABASE_URL=mongodb:/m.test(pgEnv),
      'Generated PostgreSQL .env must not set an active MongoDB DATABASE_URL',
    )

    const pgPkg = JSON.parse(fs.readFileSync(path.join(pgDir, 'package.json'), 'utf8'))
    assert.equal(pgPkg.dependencies['@payloadcms/db-mongodb'], undefined)
    assert.equal(pgPkg.dependencies['@payloadcms/db-postgres'], mongoPkg.dependencies.payload)
    assert.equal(pgPkg.devDependencies['mongodb-memory-server'], undefined)
    assert.ok(!pgPkg.pnpm?.onlyBuiltDependencies?.includes('mongodb-memory-server'))

    const pgNextConfig = fs.readFileSync(path.join(pgDir, 'next.config.ts'), 'utf8')
    assert.ok(!pgNextConfig.includes('mongodb-memory-server'))

    const pgPayloadConfig = fs.readFileSync(
      path.join(pgDir, 'src', 'payload.config.ts'),
      'utf8',
    )
    assert.ok(pgPayloadConfig.includes("import { postgresAdapter } from '@payloadcms/db-postgres'"))
    assert.ok(pgPayloadConfig.includes('postgresAdapter({'))
    assert.ok(!pgPayloadConfig.includes('mongooseAdapter'))
    assert.ok(!pgPayloadConfig.includes('mongodb-memory-server'))
  } finally {
    fs.rmSync(mongoDir, { recursive: true, force: true })
    fs.rmSync(pgDir, { recursive: true, force: true })
  }
})
