'use client'

import React from 'react'
import { EditableText, EditableImage, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { MediaRenderer } from '@/ui'
import { BookingDetailClient } from './BookingDetail.client'

export interface BookingDetailBlockProps {
  bannerImage?: any
  bookingId?: string
  title?: string
  subtitle?: string
  allowReschedule?: boolean
  allowCancel?: boolean
  showAddToCalendar?: boolean
  alternateBgColor?: boolean
  pageId?: string | number
  blockId?: string
  locale?: string
  id?: string
}

export const BookingDetailBlock: React.FC<BookingDetailBlockProps> = (props) => {
  const {
    bannerImage,
    bookingId,
    title,
    subtitle,
    allowReschedule = true,
    allowCancel = true,
    showAddToCalendar = true,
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
        alt={title || 'Booking Detail Banner'}
        className="w-full h-36 sm:h-48 object-cover rounded-3xl mb-8 border border-border"
      />
    ) : bannerImage ? (
      <div className="w-full h-36 sm:h-48 overflow-hidden rounded-3xl mb-8 border border-border">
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
        placeholder="Appointment Details"
        as="h1"
        className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground"
      />
    ) : title ? (
      <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
        {title}
      </h1>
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
        placeholder="Review appointment schedule, specialist information, add to calendar, or manage your booking."
        as="p"
        className="mt-1 text-xs sm:text-sm text-muted-foreground whitespace-pre-wrap"
      />
    ) : subtitle ? (
      <p className="mt-1 text-xs sm:text-sm text-muted-foreground whitespace-pre-wrap">
        {subtitle}
      </p>
    ) : null

  return (
    <BookingDetailClient
      bookingId={bookingId}
      bannerNode={bannerImage || editModeActive ? renderedBanner : undefined}
      titleNode={title || editModeActive ? renderedTitle : undefined}
      subtitleNode={subtitle || editModeActive ? renderedSubtitle : undefined}
      allowReschedule={allowReschedule}
      allowCancel={allowCancel}
      showAddToCalendar={showAddToCalendar}
      alternateBgColor={alternateBgColor}
    />
  )
}

export default BookingDetailBlock
