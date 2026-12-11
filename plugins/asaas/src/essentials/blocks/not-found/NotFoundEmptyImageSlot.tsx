'use client'

import React from 'react'
import { useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { MediaRenderer } from '@/ui'

export interface NotFoundEmptyImageSlotProps {
  pageId?: string
  blockId?: string
  locale?: string
}

export const NotFoundEmptyImageSlot: React.FC<NotFoundEmptyImageSlotProps> = ({
  pageId,
  blockId,
  locale,
}) => {
  const { canEdit, editModeActive } = useFrontendEdit()

  if (!canEdit || !editModeActive || !pageId || !blockId) {
    return null
  }

  return (
    <div className="mb-6">
      <MediaRenderer
        src={null}
        alt="Not Found"
        className="w-full max-h-[240px] object-contain"
        editable={{
          pageId,
          blockId,
          field: 'image',
          locale,
          collection: 'page-media',
        }}
      />
    </div>
  )
}
