#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { execSync } from 'node:child_process'
import { Command } from 'commander'
import prompts from 'prompts'
import pc from 'picocolors'
import { scaffoldProject, updateDocsFiles, type MultisitesMode } from './scaffold.js'
import {
  detectPackageManager,
  getInstallCommand,
  getRunCommand,
  getSeedCommand,
  type PackageManager,
} from './utils/pkgManager.js'
import { initGitRepository } from './utils/git.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

function normalizeMultisitesMode(raw?: string): MultisitesMode | null {
  const val = (raw ?? 'disabled').trim().toLowerCase()
  if (val === 'disabled' || val === 'off' || val === 'false') return 'disabled'
  if (val === 'agent' || val === 'spoke') return 'agent'
  if (val === 'hub') return 'hub'
  return null
}

export type SeedMode = 'none' | 'pages' | 'all'

export function normalizeSeedMode(raw?: string): SeedMode | null {
  if (typeof raw !== 'string') return null
  const val = raw.trim().toLowerCase()
  if (val === 'none' || val === 'false' || val === 'off' || val === 'no') return 'none'
  if (val === 'pages') return 'pages'
  if (val === 'all' || val === 'mock' || val === 'full') return 'all'
  return null
}

export function buildSeedPromptQuestions(): prompts.PromptObject[] {
  return [
    {
      type: 'confirm',
      name: 'seedPages',
      message: 'Would you like to seed pages?',
      initial: true,
    },
    {
      type: (prev: boolean) => (prev ? 'confirm' : null),
      name: 'seedMockData',
      message:
        'Would you like to seed initial mock data (sample products, services, blog posts, and categories)?',
      initial: true,
    },
  ]
}

export function resolveSeedModeFromAnswers(answers: {
  seedPages?: boolean
  seedMockData?: boolean
}): SeedMode {
  if (!answers.seedPages) return 'none'
  if (answers.seedMockData) return 'all'
  return 'pages'
}

function hasConfiguredDatabaseUrl(projectDir: string): boolean {
  const envPath = path.join(projectDir, '.env')
  if (!fs.existsSync(envPath)) return false
  const content = fs.readFileSync(envPath, 'utf8')
  const match = content.match(/^DATABASE_URL=([^\r\n]*)/m)
  return Boolean(match && match[1].trim().length > 0)
}

async function main(): Promise<void> {
  const program = new Command()
    .name('create-asaas-app')
    .description('Scaffold a modern Next.js 16 + Payload CMS v3 app powered by Asaas Foundation')
    .argument('[dir]', 'Directory where the new project should be created')
    .option('--no-install', 'Skip dependency installation')
    .option('--no-git', 'Skip git repository initialization')
    .option('--pm <packageManager>', 'Package manager to use (pnpm, npm, yarn, bun)')
    .option('--db <database>', 'Database provider (mongodb, postgres)')
    .option('--multisites <mode>', 'Multisites mode: disabled (default), agent (spoke), or hub', 'disabled')
    .option('--seed <mode>', 'Seed database after install: none, pages, or all')
    .option('--skip-seed', 'Skip database seeding')
    .parse(process.argv)

  const cliOptions = program.opts()
  const cliDir = program.args[0]

  const multisitesMode = normalizeMultisitesMode(cliOptions.multisites)
  if (!multisitesMode) {
    console.error(
      pc.red(
        `Invalid --multisites value "${cliOptions.multisites}". Expected: disabled, agent, or hub.`,
      ),
    )
    process.exit(1)
  }

  let cliSeedMode: SeedMode | null = null
  if (cliOptions.skipSeed) {
    cliSeedMode = 'none'
  } else if (cliOptions.seed !== undefined) {
    cliSeedMode = normalizeSeedMode(cliOptions.seed)
    if (!cliSeedMode) {
      console.error(
        pc.red(
          `Invalid --seed value "${cliOptions.seed}". Expected: none, pages, or all.`,
        ),
      )
      process.exit(1)
    }
  }

  console.log()
  console.log(pc.bgCyan(pc.black(' create-asaas-app ')) + pc.cyan(' — Asaas Foundation Installer'))
  console.log(pc.dim('Modern Next.js 16 + Payload CMS v3 Starter\n'))

  // 1. Resolve target directory first
  let targetDir = cliDir
  if (!targetDir) {
    const dirAnswer = await prompts(
      {
        type: 'text',
        name: 'targetDir',
        message: 'Project directory:',
        initial: 'my-asaas-app',
        validate: (value: string) => {
          if (!value.trim()) return 'Project name cannot be empty.'
          return true
        },
      },
      {
        onCancel: () => {
          console.log(pc.yellow('\nOperation cancelled.'))
          process.exit(0)
        },
      },
    )

    if (!dirAnswer.targetDir) {
      console.log(pc.yellow('\nOperation cancelled.'))
      process.exit(0)
    }

    targetDir = dirAnswer.targetDir
  }

  const resolvedTarget = path.resolve(process.cwd(), targetDir)
  const templateDir = path.resolve(__dirname, '../template')

  // 2. Check if target directory already exists and is non-empty
  const isExistingNonEmpty =
    fs.existsSync(resolvedTarget) &&
    fs.readdirSync(resolvedTarget).filter((f) => f !== '.git').length > 0

  if (isExistingNonEmpty) {
    console.log(pc.yellow(`\nℹ Directory "${targetDir}" is an existing project and is not empty.`))
    console.log(
      pc.dim(
        '  To protect your existing code and configuration, create-asaas-app will not override or replace any existing files.\n' +
          '  The command will not do anything except updating the docs files with the latest ones.\n',
      ),
    )

    const { confirmUpdateDocs } = await prompts(
      {
        type: 'confirm',
        name: 'confirmUpdateDocs',
        message: 'Would you like to replace the existing docs files with the new updated ones?',
        initial: true,
      },
      {
        onCancel: () => {
          console.log(pc.yellow('\nOperation cancelled. Exiting.'))
          process.exit(0)
        },
      },
    )

    if (!confirmUpdateDocs) {
      console.log(pc.yellow('\nNo changes made. Exiting.'))
      process.exit(0)
    }

    try {
      const displayDocsPath = path.relative(process.cwd(), path.join(resolvedTarget, 'docs')) || 'docs'
      console.log(pc.cyan(`\n📚 Updating documentation files in ${pc.bold(displayDocsPath)}...`))
      const { updatedCount } = updateDocsFiles({
        targetDir: resolvedTarget,
        templateDir,
      })
      console.log(pc.green(`✔ Successfully updated ${updatedCount} documentation files with the latest ones.`))
      console.log(pc.green('\n🎉 Documentation update complete. Exiting.'))
      process.exit(0)
    } catch (err) {
      console.error(pc.red('✖ Failed to update docs files:'), err instanceof Error ? err.message : String(err))
      process.exit(1)
    }
  }

  // 3. New project setup: prompt for database and package manager if not specified
  const detectedPm = detectPackageManager()
  const questions: prompts.PromptObject[] = []

  // Database choice prompt
  if (!cliOptions.db) {
    questions.push({
      type: 'select',
      name: 'database',
      message: 'Select database engine:',
      choices: [
        { title: 'MongoDB (Recommended for Asaas)', value: 'mongodb' },
        { title: 'PostgreSQL', value: 'postgres' },
      ],
      initial: 0,
    })
  }

  // Package manager prompt
  if (!cliOptions.pm) {
    const pmInitialIndex = ['pnpm', 'npm', 'bun', 'yarn'].indexOf(detectedPm)
    questions.push({
      type: 'select',
      name: 'pm',
      message: 'Select package manager:',
      choices: [
        { title: 'pnpm (Recommended)', value: 'pnpm' },
        { title: 'npm', value: 'npm' },
        { title: 'bun', value: 'bun' },
        { title: 'yarn', value: 'yarn' },
      ],
      initial: pmInitialIndex >= 0 ? pmInitialIndex : 0,
    })
  }

  let dbAnswer = cliOptions.db
  let pmAnswer = cliOptions.pm

  if (questions.length > 0) {
    const answers = await prompts(questions, {
      onCancel: () => {
        console.log(pc.yellow('\nOperation cancelled.'))
        process.exit(0)
      },
    })
    if (!dbAnswer && answers.database) dbAnswer = answers.database
    if (!pmAnswer && answers.pm) pmAnswer = answers.pm
  }

  const database = (dbAnswer || 'mongodb') as 'mongodb' | 'postgres'
  const pm = (pmAnswer || detectedPm) as PackageManager
  const projectName = path.basename(resolvedTarget)

  let seedMode: SeedMode = cliSeedMode ?? 'none'
  if (cliSeedMode === null) {
    console.log(
      pc.dim(
        '\nℹ Tip: You can seed or re-seed anytime later by running `pnpm seed` (or `npm run seed`) in your terminal.',
      ),
    )
    const seedAnswers = await prompts(buildSeedPromptQuestions(), {
      onCancel: () => {
        console.log(pc.yellow('\nOperation cancelled.'))
        process.exit(0)
      },
    })
    seedMode = resolveSeedModeFromAnswers(seedAnswers)
  }

  console.log(pc.cyan(`\n📦 Scaffolding Asaas Foundation application in ${pc.bold(resolvedTarget)}...`))

  try {
    scaffoldProject({
      projectName,
      targetDir: resolvedTarget,
      templateDir,
      databaseChoice: database,
      multisitesMode,
    })
    console.log(pc.green('✔ Template files created.'))
    console.log(pc.green('✔ Generated secure 256-bit cryptographic secrets in .env.'))
    console.log(pc.green('✔ Installed .agents/ and .cursor/rules/ AI knowledge base.'))
    if (multisitesMode === 'agent') {
      console.log(pc.green('✔ Configured Multisites in Spoke (agent) mode.'))
    } else if (multisitesMode === 'hub') {
      console.log(pc.green('✔ Configured Multisites in Hub Control Plane mode (with Hub admin styles).'))
    } else {
      console.log(
        pc.dim(
          'ℹ Multisites plugin is disabled by default (enable anytime in src/payload.config.ts — see docs/6.4-multisites-network-control-plane.md).',
        ),
      )
    }
  } catch (err) {
    console.error(pc.red('✖ Failed to scaffold template:'), err instanceof Error ? err.message : String(err))
    process.exit(1)
  }

  // Install dependencies
  const shouldInstall = cliOptions.install !== false
  let installSucceeded = false
  if (shouldInstall) {
    const installCmd = getInstallCommand(pm)
    console.log(pc.cyan(`\n⏳ Installing dependencies with ${pm}... (this may take a minute)`))
    try {
      execSync(installCmd, {
        cwd: resolvedTarget,
        stdio: 'inherit',
      })
      installSucceeded = true
      console.log(pc.green(`✔ Dependencies installed successfully with ${pm}.`))
    } catch {
      console.log(pc.yellow(`⚠ Could not complete "${installCmd}". You can run it manually.`))
    }
  }

  // Initialize Git repository
  if (cliOptions.git !== false) {
    const gitSuccess = initGitRepository(resolvedTarget)
    if (gitSuccess) {
      console.log(pc.green('✔ Initialized Git repository with initial commit.'))
    }
  }

  // Seed database if requested
  let seedSucceeded = false
  const seedFlag = seedMode === 'all' ? '--all' : seedMode === 'pages' ? '--pages' : undefined
  const hasDatabaseUrl = hasConfiguredDatabaseUrl(resolvedTarget)
  if (seedFlag && shouldInstall && installSucceeded) {
    if (database === 'mongodb' && !hasDatabaseUrl) {
      console.log(
        pc.yellow(
          `\n⚠ Skipping initial seed because DATABASE_URL is not set in .env (in-memory MongoDB is ephemeral and discards seeded data when the seed process exits).\n` +
            `  Set DATABASE_URL in .env to a persistent MongoDB instance, then run \`${getSeedCommand(pm, seedFlag)}\`.`,
        ),
      )
    } else {
      const seedCmd = getSeedCommand(pm, seedFlag)
      console.log(
        pc.cyan(
          `\n🌱 Seeding ${seedMode === 'all' ? 'pages and initial mock data' : 'pages'} with ${pc.bold(seedCmd)}...`,
        ),
      )
      try {
        execSync(seedCmd, {
          cwd: resolvedTarget,
          stdio: 'inherit',
        })
        seedSucceeded = true
        console.log(
          pc.green(
            `✔ Seeded ${seedMode === 'all' ? 'pages and initial mock data' : 'pages'} successfully.`,
          ),
        )
      } catch {
        console.log(
          pc.yellow(
            `⚠ Could not complete "${seedCmd}" (ensure your database in .env is running). You can run it anytime later.`,
          ),
        )
      }
    }
  }

  // Outro & Next Steps
  console.log(pc.bold(pc.green('\n🎉 Your Asaas Foundation application is ready!\n')))

  const nextSteps: string[] = [`cd ${targetDir}`]
  if (!shouldInstall || !installSucceeded) {
    nextSteps.push(getInstallCommand(pm))
  }
  if (seedFlag && !seedSucceeded) {
    nextSteps.push(getSeedCommand(pm, seedFlag))
  }
  nextSteps.push(getRunCommand(pm, 'dev'))

  console.log(pc.bold('Next steps:'))
  nextSteps.forEach((stepCmd, idx) => {
    console.log(`  ${idx + 1}. ${pc.cyan(stepCmd)}`)
  })

  console.log()
  console.log(pc.bold('Database:'))
  if (database === 'postgres') {
    console.log(
      pc.dim(
        '  PostgreSQL adapter configured. Make sure PostgreSQL is running and update `DATABASE_URL` in `.env` if needed.',
      ),
    )
  } else {
    console.log(
      pc.dim(
        '  In-memory MongoDB starts automatically in dev when `DATABASE_URL` is unset/commented out in `.env`.\n' +
          '  Uncomment and set `DATABASE_URL` in `.env` for persistent storage (required in production).',
      ),
    )
  }

  console.log()
  console.log(pc.bold('Database Seeding:'))
  console.log(
    pc.dim(
      `  You can seed or re-seed data anytime by running \`${getRunCommand(pm, 'seed')}\` (e.g. \`pnpm seed\` or \`npm run seed\`) in your terminal.`,
    ),
  )

  console.log()
  console.log(pc.bold('Docker Deployment:'))
  console.log(
    pc.dim(
      '  Production `Dockerfile` and `docker-compose.yml` are included — run `docker compose up --build` to deploy.',
    ),
  )

  console.log()
  console.log(pc.bold('AI Assistant Ready:'))
  console.log(
    pc.dim(
      '  Your project includes pre-configured AI Agent rules in `.agents/`, `.cursor/rules/`, and `CLAUDE.md`.\n' +
        '  Open the project in Cursor, Antigravity, or VS Code to start developing with full AI context.\n',
    ),
  )
}

export { scaffoldProject, updateDocsFiles, type MultisitesMode } from './scaffold.js'
export { getSeedCommand, type SeedFlag } from './utils/pkgManager.js'

const isDirectExecution = Boolean(
  process.argv[1] &&
    (import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href ||
      process.argv[1].endsWith('create-asaas-app') ||
      process.argv[1].endsWith('create-asaas-app.js')),
)

if (isDirectExecution) {
  main().catch((err) => {
    console.error(pc.red('Unexpected error:'), err)
    process.exit(1)
  })
}
