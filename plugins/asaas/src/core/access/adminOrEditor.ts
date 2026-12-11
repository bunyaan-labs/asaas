import type { AccessArgs } from 'payload'
import { getRoleChecks } from '../../auth/roleChecks'

type adminOrEditor = (args: AccessArgs<any>) => boolean

export const adminOrEditor: adminOrEditor = ({ req: { user } }) => {
  return getRoleChecks().isAdmin(user) || getRoleChecks().isEditor(user)
}
