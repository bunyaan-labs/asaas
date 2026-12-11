import { execSync } from 'node:child_process'

export function isGitAvailable(): boolean {
  try {
    execSync('git --version', { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

export function initGitRepository(targetDir: string): boolean {
  if (!isGitAvailable()) return false

  try {
    execSync('git init', { cwd: targetDir, stdio: 'ignore' })
    execSync('git add -A', { cwd: targetDir, stdio: 'ignore' })
    execSync('git commit -m "feat: initial commit from create-asaas-app"', {
      cwd: targetDir,
      stdio: 'ignore',
    })
    return true
  } catch {
    return false
  }
}

