import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { scaffoldProject, updateDocsFiles } from '../dist/index.js'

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
    fs.mkdirSync(docsDir, { recursive: true })
    const outdatedDoc = path.join(docsDir, '1.1-architecture.md')
    fs.writeFileSync(outdatedDoc, '# Old Architecture Draft', 'utf8')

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
    const updatedArchContent = fs.readFileSync(outdatedDoc, 'utf8')
    assert.notEqual(updatedArchContent, '# Old Architecture Draft')
    assert.ok(updatedArchContent.includes('Architecture') || updatedArchContent.length > 50)

    // Custom user doc should not be deleted
    assert.equal(fs.readFileSync(customUserDoc, 'utf8'), '# Internal Developer Notes')

    // Other template docs should be present
    assert.ok(fs.existsSync(path.join(docsDir, '4.2-ecommerce-system.md')))
    assert.ok(fs.existsSync(path.join(docsDir, '4.0-money-contract.md')))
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
    assert.ok(result.stdout.includes('is an existing project and is not empty'), 'Must inform user that project is not empty')
    assert.ok(result.stdout.includes('will not override or replace any existing files'), 'Must inform user it will not override')
    assert.ok(result.stdout.includes('No changes made. Exiting.'), 'Must exit cleanly when declined')
    assert.ok(!fs.existsSync(path.join(tmpDir, 'docs')), 'Docs should not be created when declined')
    assert.equal(fs.readFileSync(path.join(tmpDir, 'package.json'), 'utf8'), '{"name":"existing-app"}')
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
    assert.ok(result.stdout.includes('is an existing project and is not empty'), 'Must inform user that project is not empty')
    assert.ok(result.stdout.includes('Successfully updated'), 'Must report updated docs count')
    assert.ok(fs.existsSync(path.join(tmpDir, 'docs', '1.1-architecture.md')), 'Must write updated docs')
    // Existing code/config must NOT be touched
    assert.equal(fs.readFileSync(path.join(tmpDir, 'package.json'), 'utf8'), '{"name":"existing-app"}')
    assert.ok(!fs.existsSync(path.join(tmpDir, '.env')), 'Must not overwrite or create .env in existing project')
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('throws if template docs directory does not exist', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'create-asaas-app-fail-'))
  try {
    assert.throws(
      () => {
        updateDocsFiles({
          targetDir: tmpDir,
          templateDir: path.join(tmpDir, 'non-existent-template'),
        })
      },
      /Template docs directory not found/,
    )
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
    assert.ok(payloadConfig.includes('multisites: false,'), 'Default scaffold must set multisites: false')

    const customScss = fs.readFileSync(
      path.join(tmpDir, 'src', 'app', '(payload)', 'custom.scss'),
      'utf8',
    )
    assert.ok(customScss.includes("// @use '@bunyaan/asaas/multisites.scss';"))
    assert.ok(!/^@use\s+['"]@bunyaan\/asaas\/multisites\.scss['"];/m.test(customScss))

    const envExample = fs.readFileSync(path.join(tmpDir, '.env.example'), 'utf8')
    assert.ok(envExample.includes('#MULTISITES_HUB_URL='))

    const msDoc = fs.readFileSync(
      path.join(tmpDir, 'docs', '6.4-multisites-network-control-plane.md'),
      'utf8',
    )
    assert.ok(msDoc.includes('Disabled by Default'))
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
      assert.ok(!content.includes('plugins/'), `${relFile} must not reference monorepo plugins/ paths`)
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
