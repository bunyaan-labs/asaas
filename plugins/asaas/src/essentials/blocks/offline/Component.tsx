'use client'
import React from 'react'
import { RefreshCcw } from 'lucide-react'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { MediaRenderer, AsaasButton } from '@/ui'

export interface OfflineBlockComponentProps {
  id?: string | null
  blockType?: 'offline'
  title?: string | null
  subtitle?: string | null
  image?: any | null
  buttonLabel?: string | null
  pageId?: string
  locale?: string
  document?: any
}

const offlineLocales = {
  systemStatus: { en: 'System Status: Offline', ar: 'حالة النظام: غير متصل' },
}

export const OfflineBlock: React.FC<OfflineBlockComponentProps> = (props) => {
  const { title, subtitle, image, buttonLabel, id } = props

  const pageId = (props as any).pageId ?? ''
  const blockId = id ?? ''
  const { canEdit, editModeActive } = useFrontendEdit()
  const { locale } = useLocale()
  const loc = (locale === 'ar' ? 'ar' : 'en') as 'en' | 'ar'

  const displayTitle = title || (loc === 'ar' ? 'أنت غير متصل بالإنترنت' : 'You Are Offline')
  const displaySubtitle =
    subtitle ||
    (loc === 'ar'
      ? 'تحقق من اتصالك بالإنترنت وحاول مجدداً.'
      : 'Check your internet connection and try again.')
  const displayButtonLabel = buttonLabel || (loc === 'ar' ? 'حاول مجدداً' : 'Try Again')

  const handleReload = () => {
    window.location.reload()
  }

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center overflow-hidden bg-background text-foreground transition-colors duration-300">
      {/* Background layers */}
      <div className="absolute inset-0 z-0">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/10 via-background to-background" />
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-primary/5 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-secondary/5 blur-[120px]" />
      </div>

      <div className="relative z-10 container max-w-2xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col items-center text-center">
          {/* Image or WiFi-slash icon */}
          {image ? (
            <div className="mb-8 overflow-hidden rounded-3xl max-h-[200px]">
              <MediaRenderer
                src={image}
                alt="Offline"
                className="w-full h-full object-cover"
                editable={{
                  pageId,
                  blockId,
                  field: 'image',
                  locale: loc,
                  collection: 'page-media',
                }}
              />
            </div>
          ) : (
            <div className="mb-8 flex flex-col items-center gap-3 p-6 rounded-3xl bg-primary/10 backdrop-blur-xl border border-primary/20 shadow-2xl shadow-primary/10">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="64"
                height="64"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-primary w-12 h-12 sm:w-16 sm:h-16"
              >
                <path d="M2 2l20 20" />
                <path d="M5.782 5.782A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.307-.193" />
                <path d="M21.532 16.5A4.5 4.5 0 0 0 17.5 10h-1.79A7.008 7.008 0 0 0 10 5.07" />
              </svg>
              {canEdit && editModeActive && pageId && blockId && (
                <MediaRenderer
                  src={null}
                  alt="Offline"
                  editable={{
                    pageId,
                    blockId,
                    field: 'image',
                    locale: loc,
                    collection: 'page-media',
                  }}
                />
              )}
            </div>
          )}

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-foreground mb-4 sm:mb-6">
            {(canEdit && editModeActive) || title ? (
              <EditableText
                value={displayTitle}
                pageId={pageId}
                blockId={blockId}
                field="title"
                locale={loc}
              />
            ) : (
              displayTitle
            )}
          </h1>

          <p className="text-base sm:text-lg md:text-xl font-medium text-muted-foreground mb-8 sm:mb-10 leading-relaxed max-w-lg">
            {(canEdit && editModeActive) || subtitle ? (
              <EditableText
                value={displaySubtitle}
                pageId={pageId}
                blockId={blockId}
                field="subtitle"
                locale={loc}
                multiline
              />
            ) : (
              displaySubtitle
            )}
          </p>

          <div className="flex flex-col items-center justify-center gap-3 w-full sm:w-auto">
            <AsaasButton
              variant="primary"
              size="large"
              onClick={handleReload}
              icon={<RefreshCcw className="w-4 h-4 sm:w-5 sm:h-5" />}
              label={displayButtonLabel}
              className="w-full sm:w-auto"
            />
            {canEdit && editModeActive && pageId && blockId && (
              <div className="text-xs text-muted-foreground">
                <EditableText
                  value={buttonLabel ?? ''}
                  pageId={pageId}
                  blockId={blockId}
                  field="buttonLabel"
                  locale={loc}
                  placeholder={displayButtonLabel}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="absolute bottom-6 sm:bottom-10 left-0 right-0 flex justify-center">
        <div className="px-4 py-1.5 rounded-full bg-accent/10 backdrop-blur-md border border-accent/20 text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-bold">
          {offlineLocales.systemStatus[loc]}
        </div>
      </div>
    </div>
  )
}

export default OfflineBlock
