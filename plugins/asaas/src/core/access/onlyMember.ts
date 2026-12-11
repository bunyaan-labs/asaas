import type { AccessArgs } from 'payload'
import { getRoleChecks } from '../../auth/roleChecks'

type onlyMember = (args: AccessArgs<any>) => boolean

export const onlyMember: onlyMember = ({ req: { user } }) => {
  return getRoleChecks().isMember(user)
}
