import type { Access } from 'payload'
import { getRoleChecks } from '../../auth/roleChecks'

export const ownerOrAdmin: Access = ({ req: { user } }) => {
  if (!user) return false
  if (getRoleChecks().isAdmin(user)) return true
  return {
    user: {
      equals: user.id,
    },
  }
}
