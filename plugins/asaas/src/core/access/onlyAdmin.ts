import type { AccessArgs } from 'payload'
import { getRoleChecks } from '../../auth/roleChecks'

type onlyAdmin = (args: AccessArgs<any>) => boolean

export const onlyAdmin: onlyAdmin = ({ req: { user } }) => {
  return getRoleChecks().isAdmin(user)
}
