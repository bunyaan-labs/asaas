export type PackageManager = 'pnpm' | 'npm' | 'yarn' | 'bun'

export function detectPackageManager(): PackageManager {
  const userAgent = process.env.npm_config_user_agent || ''
  if (userAgent.startsWith('pnpm')) return 'pnpm'
  if (userAgent.startsWith('bun')) return 'bun'
  if (userAgent.startsWith('yarn')) return 'yarn'
  return 'npm'
}

export function getInstallCommand(pm: PackageManager): string {
  switch (pm) {
    case 'pnpm':
      return 'pnpm install'
    case 'bun':
      return 'bun install'
    case 'yarn':
      return 'yarn install'
    case 'npm':
    default:
      return 'npm install'
  }
}

export function getRunCommand(pm: PackageManager, script: string): string {
  switch (pm) {
    case 'pnpm':
      return `pnpm ${script}`
    case 'bun':
      return `bun run ${script}`
    case 'yarn':
      return `yarn ${script}`
    case 'npm':
    default:
      return `npm run ${script}`
  }
}

export type SeedFlag = '--pages' | '--all'

export function getSeedCommand(pm: PackageManager, flag?: SeedFlag): string {
  const base = getRunCommand(pm, 'seed')
  if (!flag) return base
  if (pm === 'npm') return `${base} -- ${flag}`
  return `${base} ${flag}`
}

