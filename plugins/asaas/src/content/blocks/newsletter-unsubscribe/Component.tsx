import React from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Bell, Home, MailMinus, ShieldCheck } from 'lucide-react'
import { AsaasUnsubscribePage } from '@bunyaan/payload-marketing'
import { getRequestLocale } from '@/core'
import { getPageUrls } from '@/core/services/pageUrls.service'
import { appSettingsCache } from '@/essentials/actions/getAppSettings'

export interface NewsletterUnsubscribeBlockProps {
  id?: string
  blockType?: 'newsletterUnsubscribe'
  title?: string | null
  subtitle?: string | null
  manageNotificationsLabel?: string | null
  contactSupportLabel?: string | null
  locale?: string
  searchParams?: Record<string, string | string[] | undefined>
}

function firstParam(val: string | string[] | undefined): string | undefined {
  if (typeof val === 'string') return val
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0]
  return undefined
}

export const NewsletterUnsubscribeBlock: React.FC<NewsletterUnsubscribeBlockProps> = async (
  props,
) => {
  const q = firstParam(props.searchParams?.q)
  const email = firstParam(props.searchParams?.email)
  const newsletterId = firstParam(props.searchParams?.newsletterId)

  // If query token/parameters are present in the URL (including partial links),
  // delegate to @bunyaan/payload-marketing for cryptographic token verification and category updates.
  if (q || email || newsletterId) {
    return (
      <AsaasUnsubscribePage
        searchParams={Promise.resolve({ q, email, newsletterId })}
      />
    )
  }

  const locale = props.locale || (await getRequestLocale())
  const isAr = locale?.startsWith('ar')
  const dir = isAr ? 'rtl' : 'ltr'
  const pageUrls = await getPageUrls()
  const settings = await appSettingsCache().catch(() => null)
  const contactHref = `/${settings?.contactSlug || 'contact'}`

  const heading =
    props.title ||
    (isAr ? 'إلغاء الاشتراك وتفضيلات النشرة البريدية' : 'Newsletter Unsubscribe & Preferences')
  const guidance =
    props.subtitle ||
    (isAr
      ? 'لإلغاء الاشتراك من قائمة بريدية محددة أو تعديل الفئات المشترك بها، يرجى استخدام رابط إلغاء الاشتراك المرفق أسفل أي رسالة بريد إلكتروني تصلك من النشرة.'
      : 'To unsubscribe from a specific newsletter list or update your categories, open the unsubscribe link included at the bottom of any newsletter email you received.')
  const manageLabel =
    props.manageNotificationsLabel ||
    (isAr ? 'إدارة تفضيلات الإشعارات' : 'Manage Notification Preferences')
  const supportLabel =
    props.contactSupportLabel || (isAr ? 'التواصل مع الدعم' : 'Contact Support')
  const homeLabel = isAr ? 'العودة إلى الرئيسية' : 'Back to Home'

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
            {heading}
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">{guidance}</p>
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
            href={pageUrls.accountNotifications}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <Bell className="size-4" />
            <span>{manageLabel}</span>
          </Link>

          <Link
            href={contactHref}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-background px-5 py-2.5 text-sm font-semibold text-foreground hover:bg-muted/50 transition-colors"
          >
            <span>{supportLabel}</span>
            {isAr ? <ArrowLeft className="size-4" /> : <ArrowRight className="size-4" />}
          </Link>
        </div>

        <div className="pt-2">
          <Link
            href={pageUrls.home}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
          >
            <Home className="size-3.5" />
            <span>{homeLabel}</span>
          </Link>
        </div>
      </div>
    </section>
  )
}

export default NewsletterUnsubscribeBlock
