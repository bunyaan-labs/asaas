import React from 'react'
import { getRoleChecks } from '../roleChecks'
import { evaluateUserTwoFactorPolicy } from '../twoFactorPolicy'
import { TwoFactorUserFieldClient } from './TwoFactorUserField.client'

export const TwoFactorUserField: React.FC<any> = async (props) => {
  const req = props?.req ?? props?.initPageResult?.req
  const payload = props?.payload ?? req?.payload
  const currentUser = props?.user ?? req?.user
  const rawDocId = props?.id ?? props?.data?.id ?? null
  const targetUserId =
    rawDocId !== undefined && rawDocId !== null && String(rawDocId).trim() !== ''
      ? String(rawDocId)
      : null

  const checks = getRoleChecks()
  const viewerIsAdmin = Boolean(currentUser && checks.isAdmin(currentUser))
  const isSelf = Boolean(
    currentUser?.id && (!targetUserId || String(currentUser.id) === targetUserId),
  )

  let initialStatus = null
  if (payload && targetUserId) {
    try {
      const [targetUser, authSettings] = await Promise.all([
        payload
          .findByID({
            collection: 'users' as any,
            id: targetUserId,
            depth: 0,
            overrideAccess: true,
          })
          .catch(() => null),
        payload
          .findGlobal({
            slug: 'auth-settings' as any,
            overrideAccess: true,
          })
          .catch(() => null),
      ])

      if (targetUser) {
        const policy = evaluateUserTwoFactorPolicy({
          user: targetUser as any,
          authSettings: authSettings as any,
        })
        initialStatus = {
          isSelf,
          userId: String((targetUser as any).id),
          role: typeof (targetUser as any).role === 'string' ? (targetUser as any).role : null,
          ...policy,
        }
      }
    } catch {
      // client component will fetch on mount if initial load fails
    }
  }

  return (
    <TwoFactorUserFieldClient
      initialStatus={initialStatus}
      initialTargetUserId={targetUserId}
      initialIsSelf={isSelf}
      initialViewerIsAdmin={viewerIsAdmin}
    />
  )
}

export default TwoFactorUserField
