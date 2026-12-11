'use client'

import React, { Suspense } from 'react'
import { OrderConfirmationClient } from './OrderConfirmationClient'
import {
  EditableText,
  EditableImage,
  useFrontendEdit,
} from '@bunyaan/payload-frontend-editor/client'
import { MediaRenderer } from '@/ui'

export interface OrderConfirmationBlockProps {
  id?: string
  blockType?: 'orderConfirmation'
  title?: string | null
  subtitle?: string | null
  failTitle?: string | null
  failMessage?: string | null
  bannerImage?: any
  alternateBgColor?: boolean
  homeSlug?: string | null
  ordersSlug?: string | null
  bookingsSlug?: string | null
  servicesSlug?: string | null
  pageId?: string | number
  blockId?: string
  locale?: string
}

export const OrderConfirmationBlock: React.FC<OrderConfirmationBlockProps> = (props) => {
  const {
    title,
    subtitle,
    failTitle,
    failMessage,
    bannerImage,
    alternateBgColor = false,
    homeSlug = '/',
    ordersSlug = undefined,
    bookingsSlug = undefined,
    servicesSlug = undefined,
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
        alt="Banner Image"
        className="w-full h-48 md:h-64 object-cover rounded-2xl mb-8 shadow-sm"
      />
    ) : bannerImage ? (
      <div className="w-full h-48 md:h-64 relative mb-8 rounded-2xl overflow-hidden shadow-sm">
        <MediaRenderer src={bannerImage} fit="cover" className="w-full h-full object-cover" />
      </div>
    ) : null

  const renderedTitle =
    pageId && blockId ? (
      <EditableText
        value={title || ''}
        pageId={pageId}
        blockId={blockId}
        field="title"
        locale={locale}
        as="h1"
        className="text-2xl font-bold tracking-tight text-foreground md:text-3xl"
      />
    ) : null

  const renderedSubtitle =
    pageId && blockId ? (
      <EditableText
        value={subtitle || ''}
        pageId={pageId}
        blockId={blockId}
        field="subtitle"
        locale={locale}
        as="p"
        className="mt-3 text-[15px] text-muted-foreground leading-relaxed max-w-[90%] mx-auto"
      />
    ) : null

  const renderedFailTitle =
    pageId && blockId ? (
      <EditableText
        value={failTitle || ''}
        pageId={pageId}
        blockId={blockId}
        field="failTitle"
        locale={locale}
        as="h1"
        className="text-2xl font-bold tracking-tight text-foreground md:text-3xl"
      />
    ) : null

  const renderedFailMessage =
    pageId && blockId ? (
      <EditableText
        value={failMessage || ''}
        pageId={pageId}
        blockId={blockId}
        field="failMessage"
        locale={locale}
        as="p"
        className="mt-3 text-[15px] text-muted-foreground leading-relaxed max-w-[90%] mx-auto"
      />
    ) : null

  return (
    <Suspense>
      <OrderConfirmationClient
        bannerNode={bannerImage || editModeActive ? renderedBanner : undefined}
        titleNode={renderedTitle}
        subtitleNode={renderedSubtitle}
        failTitleNode={renderedFailTitle}
        failMessageNode={renderedFailMessage}
        alternateBgColor={alternateBgColor}
        homeSlug={homeSlug}
        ordersSlug={ordersSlug}
        bookingsSlug={bookingsSlug}
        servicesSlug={servicesSlug}
        isEditModeActive={editModeActive}
      />
    </Suspense>
  )
}

export default OrderConfirmationBlock
