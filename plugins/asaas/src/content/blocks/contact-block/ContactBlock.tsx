'use client'

import React from 'react'
import {
  ContactForm } from './contact-form'
import { Phone,
  Mail,
  MapPin,
  MessageCircle,
} from 'lucide-react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { ContactBlockProps } from '@/payload-types'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'

export const ContactBlock: React.FC<ContactBlockProps> = (props) => {
  const { title, message, allowAttachments = true, showContactInfo, alternateBgColor } = props
  const { dir, t, locale } = useLocale()

  const { settings } = useAppSettings()

  const { canEdit, editModeActive } = useFrontendEdit()

  return (
    <section
      className={`w-full px-6 py-12 md:py-20 transition-colors duration-300 ${
        alternateBgColor ? 'bg-surface' : 'bg-background'
      }`}
      dir={dir}
    >
      <div className={`mx-auto w-full max-w-7xl`}>
        {/* Header Section */}
        {(title || message) && (
          <div className="mb-12 text-start">
            {(canEdit && editModeActive) || title ? (
              <h2 className="text-3xl font-bold tracking-tight text-primary md:text-5xl">
                <EditableText
                  value={title}
                  pageId={(props as any).pageId ?? ''}
                  blockId={props.id ?? ''}
                  field="title"
                  locale={locale}
                />
              </h2>
            ) : null}
            {(canEdit && editModeActive) || message ? (
              <p className="mt-4 text-lg text-foreground/80 max-w-2xl leading-relaxed">
                <EditableText
                  value={message}
                  pageId={(props as any).pageId ?? ''}
                  blockId={props.id ?? ''}
                  field="message"
                  locale={locale}
                  multiline
                />
              </p>
            ) : null}
          </div>
        )}

        <div className="flex flex-col gap-10 lg:flex-row">
          {/* Form Side */}
          <div className="flex-1 rounded-3xl bg-card p-6 md:p-10 text-start">
            <h3 className="mb-8 text-2xl font-bold text-foreground">
              {t('contactBlock.sendUsAMessage')}
            </h3>
            <ContactForm allowAttachments={allowAttachments ?? false} />
          </div>

          {/* Contact Info Sidebar Side */}
          {showContactInfo && (
            <div className="w-full h-auto lg:w-1/3 flex flex-col gap-6 text-start">
              <div className="rounded-3xl bg-card p-6 md:p-10 h-full border border-border/50">
                <h3 className="mb-8 text-xl font-bold text-primary">
                  {t('contactBlock.contactInfo')}
                </h3>

                <div className="space-y-8 ">
                  {settings?.phone && (
                    <div className="group flex items-start gap-4">
                      <div className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Phone className="h-5 w-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1">
                          {t('contactBlock.phone')}
                        </h4>
                        <p className="text-base md:text-lg text-primary font-semibold transition-colors break-all">
                          {settings.phone}
                        </p>
                      </div>
                    </div>
                  )}

                  {settings?.whatsapp && (
                    <div className="group flex items-start gap-4">
                      <div className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <MessageCircle className="h-5 w-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1">
                          {t('contactBlock.whatsapp')}
                        </h4>
                        <p className="text-base md:text-lg text-primary font-semibold transition-colors break-all">
                          <a
                            href={`https://wa.me/${settings.whatsapp.replace(/\+/g, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="transition-colors"
                          >
                            {settings.whatsapp}
                          </a>
                        </p>
                      </div>
                    </div>
                  )}

                  {settings?.email && (
                    <div className="group flex items-start gap-4">
                      <div className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Mail className="h-5 w-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1">
                          {t('contactBlock.email')}
                        </h4>
                        <p className="text-base md:text-lg text-primary font-semibold transition-colors break-all">
                          <a href={`mailto:${settings.email}`} className="transition-colors">
                            {settings.email}
                          </a>
                        </p>
                      </div>
                    </div>
                  )}

                  {settings?.address && (
                    <div className="group flex items-start gap-4">
                      <div className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <MapPin className="h-5 w-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1">
                          {t('contactBlock.address')}
                        </h4>
                        <p className="text-base md:text-lg text-primary font-semibold leading-relaxed whitespace-pre-wrap break-words">
                          {settings.address}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
