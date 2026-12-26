'use client'

import Link from 'next/link'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { Button } from '@/ui'
import { useSession, signOut } from '@/auth/client'
import { GamificationProgress, useDailyLoginListener } from '@bunyaan/payload-gamifications/client'

const approveStatusLabel = (status: string | undefined | null, t: (key: string) => string) => {
  if (status === 'approved') return t('auth.statusApproved')
  if (status === 'rejected') return t('auth.statusRejected')
  return t('auth.statusPending')
}

const UserAccount = () => {
  const { data: session, isPending } = useSession()
  const { t } = useLocale()
  useDailyLoginListener()

  if (isPending) {
    return (
      <div className="flex items-center justify-center bg-background px-4 py-12 m-auto">
        <div className="w-full max-w-md rounded-lg border border-border bg-card p-8 shadow-sm text-center">
          <div className="text-muted-foreground">{t('common.loading')}</div>
        </div>
      </div>
    )
  }

  if (!session?.user) {
    return (
      <div className="flex items-center justify-center bg-background px-4 py-12 m-auto">
        <div className="w-full max-w-md rounded-lg border border-border bg-card p-8 shadow-sm text-center">
          <div className="mb-4 text-xl font-semibold text-card-foreground">
            {t('auth.notLoggedIn')}
          </div>
        </div>
      </div>
    )
  }

  const user = session.user as typeof session.user & {
    id?: string
    role?: string
    approveStatus?: string
  }

  return (
    <div className="flex items-center justify-center bg-background px-4 py-12 m-auto">
      <div className="w-full max-w-lg rounded-lg border border-border bg-card p-8 shadow-sm text-center">
        <div className="mb-4 text-2xl font-semibold text-card-foreground">
          {t('auth.welcome')}, {user.name}!
        </div>
        <div className="mb-6 space-y-2 text-sm text-muted-foreground">
          <div>
            <span className="font-medium text-card-foreground">{t('auth.role')}: </span>
            {user.role ?? '—'}
          </div>
          <div>
            <span className="font-medium text-card-foreground">{t('auth.approveStatus')}: </span>
            {approveStatusLabel(user.approveStatus, t)}
          </div>
        </div>
        {user.id && (
          <Link
            href={`/my-profile?userId=${user.id}`}
            className="mb-3 block text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            {t('profile.viewMyProfile')}
          </Link>
        )}
        <Button onClick={() => signOut()} className="w-full">
          {t('auth.signOut')}
        </Button>
        {user.id && <GamificationProgress userId={user.id} />}
      </div>
    </div>
  )
}

export default UserAccount
