'use client'

import React from 'react'
import { useRouter } from 'next/navigation'
import { signOut } from '@/auth/client'
import { cn } from '@/core'

export default function LogoutAction({
  className,
  style,
}: {
  className?: string
  style?: React.CSSProperties
}) {
  const router = useRouter()

  const handleLogout = async () => {
    await signOut()
    router.push('/admin/login')
  }

  return (
    <button
      onClick={handleLogout}
      className={cn('admin-logout-action', className)}
      title="Log out"
      style={{
        background: 'none',
        border: 'none',
        cursor: 'pointer',
        padding: 0,
        display: 'flex',
        alignItems: 'center',
        ...style,
      }}
      type="button"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <polyline points="16 17 21 12 16 7" />
        <line x1="21" y1="12" x2="9" y2="12" />
      </svg>
    </button>
  )
}
