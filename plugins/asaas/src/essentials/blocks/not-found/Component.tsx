import React from 'react'
import { Home } from 'lucide-react'
import { EditableText } from '@bunyaan/payload-frontend-editor/client'
import { MediaRenderer } from '@/ui'
import { AsaasButton } from '@/ui'
import { getRequestLocale } from '@/core'
import { NotFoundEmptyImageSlot } from './NotFoundEmptyImageSlot'

export interface NotFoundBlockComponentProps {
  id?: string | null
  blockType?: 'notFound'
  title?: string | null
  subtitle?: string | null
  image?: any | null
  buttonLabel?: string | null
  buttonLink?: string | null
  pageId?: string
  locale?: string
  document?: any
}

export const NotFoundBlock = async (props: NotFoundBlockComponentProps) => {
  const { title, subtitle, image, buttonLabel, buttonLink, id } = props

  const pageId = (props as any).pageId ?? ''
  const blockId = id ?? ''
  const locale = props.locale || (await getRequestLocale().catch(() => 'en'))
  const href = buttonLink || '/'
  const displayTitle = title || 'Page Not Found'
  const displaySubtitle =
    subtitle || 'The page you are looking for might have been moved, renamed, or removed.'
  const displayButtonLabel = buttonLabel || 'Go Home'

  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center relative overflow-hidden px-4 bg-background">
      {/* Background decoration */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[60vw] h-[60vw] max-w-[800px] max-h-[800px] rounded-full bg-primary/5 blur-[120px] pointer-events-none" />

      <div className="relative z-10 flex flex-col items-center text-center max-w-2xl">
        {image ? (
          <div className="mb-6 overflow-hidden rounded-2xl max-h-[300px]">
            <MediaRenderer
              src={image}
              alt="Not Found"
              className="w-full h-full object-cover"
              editable={{
                pageId,
                blockId,
                field: 'image',
                locale,
                collection: 'page-media',
              }}
            />
          </div>
        ) : (
          <>
            <NotFoundEmptyImageSlot pageId={pageId} blockId={blockId} locale={locale} />
            <div className="text-[10rem] sm:text-[12rem] md:text-[16rem] font-black leading-none tracking-tighter text-transparent bg-clip-text bg-gradient-to-br from-primary/80 to-accent opacity-90 select-none drop-shadow-sm">
              404
            </div>
          </>
        )}

        <div className="mt-[-2rem] mb-6 px-4 sm:px-6 py-3 bg-card/80 backdrop-blur-md rounded-2xl border border-border/50 shadow-xl inline-flex">
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-foreground m-0">
            <EditableText
              value={displayTitle}
              pageId={pageId}
              blockId={blockId}
              field="title"
              locale={locale}
            />
          </h2>
        </div>

        <p className="text-base sm:text-lg text-muted-foreground mb-10 max-w-md px-4">
          <EditableText
            value={displaySubtitle}
            pageId={pageId}
            blockId={blockId}
            field="subtitle"
            locale={locale}
            multiline
          />
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto px-4 sm:px-0">
          <AsaasButton
            href={href}
            variant="primary"
            size="large"
            icon={<Home className="w-5 h-5" />}
            className="w-full sm:w-auto"
            label={
              pageId && blockId ? (
                <EditableText
                  value={buttonLabel ?? ''}
                  pageId={pageId}
                  blockId={blockId}
                  field="buttonLabel"
                  locale={locale}
                  placeholder={displayButtonLabel}
                  as="span"
                />
              ) : (
                displayButtonLabel
              )
            }
          />
        </div>
      </div>
    </div>
  )
}

export default NotFoundBlock
