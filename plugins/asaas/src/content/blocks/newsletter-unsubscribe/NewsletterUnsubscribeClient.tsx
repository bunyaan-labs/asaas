'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Bell, Home, MailMinus, ShieldCheck } from 'lucide-react'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { useLocale } from '@/essentials/providers/Locale.provider'

export interface NewsletterUnsubscribeClientProps {
  id?: string
  pageId?: string
  title?: string | null
  subtitle?: string | null
  manageNotificationsLabel?: string | null
  contactSupportLabel?: string | null
  /** Pre-resolved URLs from server */
  accountNotificationsUrl: string
  contactUrl: string
  homeUrl: string
}

export const NewsletterUnsubscribeClient: React.FC<NewsletterUnsubscribeClientProps> = ({
  id,
  pageId,
  title,
  subtitle,
  manageNotificationsLabel,
  contactSupportLabel,
  accountNotificationsUrl,
  contactUrl,
  homeUrl,
}) => {
  const { dir, locale } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()
  const isAr = locale?.startsWith('ar')

  const blockId = id || ''
  const resolvedPageId = pageId || ''

  // Fallback labels for display when no value is set
  const headingFallback = isAr
    ? 'إلغاء الاشتراك وتفضيلات النشرة البريدية'
    : 'Newsletter Unsubscribe & Preferences'
  const guidanceFallback = isAr
    ? 'لإلغاء الاشتراك من قائمة بريدية محددة أو تعديل الفئات المشترك بها، يرجى استخدام رابط إلغاء الاشتراك المرفق أسفل أي رسالة بريد إلكتروني تصلك من النشرة.'
    : 'To unsubscribe from a specific newsletter list or update your categories, open the unsubscribe link included at the bottom of any newsletter email you received.'
  const manageFallback = isAr ? 'إدارة تفضيلات الإشعارات' : 'Manage Notification Preferences'
  const supportFallback = isAr ? 'التواصل مع الدعم' : 'Contact Support'
  const homeFallback = isAr ? 'العودة إلى الرئيسية' : 'Back to Home'

  return (
    <section
      dir={dir}
      className="min-h-[60vh] flex items-center justify-center bg-background px-4 py-12 sm:py-16"
    >
      <div className="w-full max-w-xl rounded-3xl border border-border/80 bg-card p-6 sm:p-10 shadow-sm space-y-6 text-center">
        <div
          className="mx-auto flex size-16 items-center justify-center rounded-2xl shadow-sm"
          style={{ backgroundColor: 'color-mix(in oklch, var(--primary) 14%, transparent)' }}
        >
          <MailMinus className="size-8 text-primary" />
        </div>

        <div className="space-y-2.5">
          <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-foreground tracking-tight">
            <EditableText
              value={title || ''}
              pageId={resolvedPageId}
              blockId={blockId}
              field="title"
              locale={locale}
              placeholder={headingFallback}
            />
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            <EditableText
              value={subtitle || ''}
              pageId={resolvedPageId}
              blockId={blockId}
              field="subtitle"
              locale={locale}
              placeholder={guidanceFallback}
              multiline
            />
          </p>
        </div>

        <div className="rounded-2xl border border-border/60 bg-muted/30 p-4 text-xs sm:text-sm text-muted-foreground flex items-start gap-3 text-start">
          <ShieldCheck className="size-5 text-primary shrink-0 mt-0.5" />
          <span>
            {isAr
              ? 'حماية لخصوصيتك، تتطلب روابط إلغاء الاشتراك رمز تحقق موقّعاً يتم تضمينه تلقائياً في كل رسالة بريدية مرسلة إليك.'
              : 'For your privacy and account security, one-click unsubscribe requests require the signed verification token included automatically in each email.'}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href={accountNotificationsUrl}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <Bell className="size-4" />
            <span>
              <EditableText
                value={manageNotificationsLabel || ''}
                pageId={resolvedPageId}
                blockId={blockId}
                field="manageNotificationsLabel"
                locale={locale}
                placeholder={manageFallback}
                as="span"
              />
            </span>
          </Link>

          <Link
            href={contactUrl}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-background px-5 py-2.5 text-sm font-semibold text-foreground hover:bg-muted/50 transition-colors"
          >
            <span>
              <EditableText
                value={contactSupportLabel || ''}
                pageId={resolvedPageId}
                blockId={blockId}
                field="contactSupportLabel"
                locale={locale}
                placeholder={supportFallback}
                as="span"
              />
            </span>
            {isAr ? <ArrowLeft className="size-4" /> : <ArrowRight className="size-4" />}
          </Link>
        </div>

        <div className="pt-2">
          <Link
            href={homeUrl}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
          >
            <Home className="size-3.5" />
            <span>{homeFallback}</span>
          </Link>
        </div>
      </div>
    </section>
  )
}
