import type { AccessArgs } from 'payload'
import { canAccessAdmin as checkCanAccessAdmin, type AsaasRoleUser } from '../../auth/roleChecks'

export function canAccessAdmin(args: AccessArgs<any>): boolean
export function canAccessAdmin(user: AsaasRoleUser | null | undefined): boolean
export function canAccessAdmin(
  userOrArgs: AsaasRoleUser | AccessArgs<any> | { req?: { user?: any } } | null | undefined,
): boolean {
  if (userOrArgs && typeof userOrArgs === 'object' && 'req' in userOrArgs) {
    return checkCanAccessAdmin((userOrArgs as { req?: { user?: any } }).req?.user)
  }
  return checkCanAccessAdmin(userOrArgs as AsaasRoleUser | null | undefined)
}
