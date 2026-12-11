'use client'

import type { PayloadAdminBarProps, PayloadMeUser } from '@payloadcms/admin-bar'

import LogoutAction from '@/essentials/admin/header/LogoutAction'
import { cn } from '@/core'
import { useSelectedLayoutSegments } from 'next/navigation'
import { PayloadAdminBar } from '@payloadcms/admin-bar'
import React, { useState } from 'react'
import { useRouter } from 'next/navigation'

import './index.scss'

import { getClientSideURL } from '@/core'

const baseClass = 'admin-bar'

const collectionLabels = {
  pages: {
    plural: 'Pages',
    singular: 'Page',
  },
  posts: {
    plural: 'Posts',
    singular: 'Post',
  },
  projects: {
    plural: 'Projects',
    singular: 'Project',
  },
}

const Title: React.FC = () => <span>Dashboard</span>

export const AdminBar: React.FC<{
  adminBarProps?: PayloadAdminBarProps
}> = (props) => {
  const { adminBarProps } = props || {}
  const { divProps, logoutProps, style, ...restAdminBarProps } = adminBarProps || {}
  const segments = useSelectedLayoutSegments()
  const [show, setShow] = useState(false)
  const collection = (
    collectionLabels[segments?.[1] as keyof typeof collectionLabels] ? segments[1] : 'pages'
  ) as keyof typeof collectionLabels
  const router = useRouter()

  const onAuthChange = React.useCallback((user: PayloadMeUser) => {
    setShow(Boolean(user?.id))
  }, [])

  return (
    <div
      className={cn(baseClass, 'py-2 bg-black text-white', {
        block: show,
        hidden: !show,
      })}
    >
      <div className="container relative">
        <PayloadAdminBar
          {...restAdminBarProps}
          className="py-2 pr-10 text-white"
          classNames={{
            controls: 'font-medium text-white',
            logout: 'hidden',
            logo: 'text-white',
            user: 'text-white',
          }}
          cmsURL={getClientSideURL()}
          collectionSlug={collection}
          collectionLabels={{
            plural: collectionLabels[collection]?.plural || 'Pages',
            singular: collectionLabels[collection]?.singular || 'Page',
          }}
          logo={<Title />}
          onAuthChange={onAuthChange}
          onPreviewExit={() => {
            fetch('/api/exit-preview').then(() => {
              router.push('/')
              router.refresh()
            })
          }}
          divProps={{
            ...divProps,
            style: {
              ...(divProps?.style as React.CSSProperties | undefined),
              marginRight: '2.5rem',
            },
          }}
          logoutProps={{
            ...logoutProps,
            style: {
              ...(logoutProps?.style as React.CSSProperties | undefined),
              display: 'none',
            },
          }}
          style={{
            ...style,
            backgroundColor: 'transparent',
            padding: 0,
            position: 'relative',
            zIndex: 'unset',
          }}
        />
        {show && (
          <LogoutAction
            className="absolute top-1/2 right-0 -translate-y-1/2 text-white"
            style={{
              minHeight: '20px',
            }}
          />
        )}
      </div>
    </div>
  )
}
