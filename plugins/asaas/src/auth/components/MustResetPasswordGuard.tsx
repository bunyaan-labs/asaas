'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useSession } from '@/auth/client'

export function MustResetPasswordGuard() {
  const { data: session } = useSession()
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    if (!session?.user) return
    const mustReset = Boolean((session.user as any)?.mustResetPassword)

    if (mustReset && pathname !== '/password-reset') {
      router.replace('/password-reset')
    }
  }, [session, pathname, router])

  return null
}

export default MustResetPasswordGuard
