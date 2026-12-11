import type { SecurityCheckDefinition } from '../types'

const securityCheckRegistry = new Map<string, SecurityCheckDefinition>()

export function registerSecurityCheck(check: SecurityCheckDefinition): void {
  securityCheckRegistry.set(check.code, check)
}

export function unregisterSecurityCheck(code: string): void {
  securityCheckRegistry.delete(code)
}

export function getRegisteredSecurityChecks(): SecurityCheckDefinition[] {
  return Array.from(securityCheckRegistry.values())
}

export function clearSecurityChecks(): void {
  securityCheckRegistry.clear()
}
