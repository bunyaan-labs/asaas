'use client'

import React from 'react'
import { EditableText, EditableImage, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { MediaRenderer } from '@/ui'
import { BookingHistoryClient } from './BookingHistory.client'

export interface BookingHistoryBlockProps {
  bannerImage?: any
  title?: string
  subtitle?: string
  defaultTab?: 'upcoming' | 'past' | 'all'
  allowReschedule?: boolean
  allowCancel?: boolean
  itemsPerPage?: number
  alternateBgColor?: boolean
  pageId?: string | number
  blockId?: string
  locale?: string
  id?: string
}

export const BookingHistoryBlock: React.FC<BookingHistoryBlockProps> = (props) => {
  const {
    bannerImage,
    title,
    subtitle,
    defaultTab = 'upcoming',
    allowReschedule = true,
    allowCancel = true,
    itemsPerPage = 5,
    alternateBgColor = false,
    pageId,
    blockId: rawBlockId,
    locale,
    id,
  } = props

  const blockId = rawBlockId || id
  const { canEdit, isEditModeActive } = useFrontendEdit()
  const editModeActive = canEdit && isEditModeActive

  const renderedBanner =
    pageId && blockId ? (
      <EditableImage
        value={bannerImage}
        pageId={pageId}
        blockId={blockId}
        field="bannerImage"
        locale={locale}
        alt={title || 'Appointments Banner'}
        className="w-full h-40 sm:h-52 object-cover rounded-3xl mb-8 border border-border"
      />
    ) : bannerImage ? (
      <div className="w-full h-40 sm:h-52 overflow-hidden rounded-3xl mb-8 border border-border">
        <MediaRenderer src={bannerImage} className="size-full object-cover" />
      </div>
    ) : null

  const renderedTitle =
    pageId && blockId ? (
      <EditableText
        value={title ?? ''}
        pageId={pageId}
        blockId={blockId}
        field="title"
        locale={locale}
        placeholder="My Appointments"
        as="h2"
        className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground"
      />
    ) : title ? (
      <h2 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
        {title}
      </h2>
    ) : null

  const renderedSubtitle =
    pageId && blockId ? (
      <EditableText
        value={subtitle ?? ''}
        pageId={pageId}
        blockId={blockId}
        field="subtitle"
        locale={locale}
        multiline
        placeholder="View upcoming appointments, reschedule or cancel with ease, and review your booking history."
        as="p"
        className="mt-2 text-sm sm:text-base text-muted-foreground whitespace-pre-wrap"
      />
    ) : subtitle ? (
      <p className="mt-2 text-sm sm:text-base text-muted-foreground whitespace-pre-wrap">
        {subtitle}
      </p>
    ) : null

  return (
    <BookingHistoryClient
      bannerNode={bannerImage || editModeActive ? renderedBanner : undefined}
      titleNode={title || editModeActive ? renderedTitle : undefined}
      subtitleNode={subtitle || editModeActive ? renderedSubtitle : undefined}
      defaultTab={defaultTab}
      allowReschedule={allowReschedule}
      allowCancel={allowCancel}
      itemsPerPage={itemsPerPage}
      alternateBgColor={alternateBgColor}
    />
  )
}

export default BookingHistoryBlock
