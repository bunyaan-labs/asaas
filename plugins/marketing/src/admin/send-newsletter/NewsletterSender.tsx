import { NewsletterSenderClient } from './NewsletterSender.client'
import React from 'react'
import { i18n } from '../../i18n'
import { detectClientLocale } from '@bunyaan/locale-utils'

export const NewsletterSender: React.FC = async (props: any) => {
  const language = (props?.i18n?.language as string) ?? detectClientLocale()
  const dict = (i18n as any)[language] ?? (i18n as any).en
  const labels = dict?.newsletterSender ?? (i18n as any).en.newsletterSender

  return (
    <div
      style={{
        marginTop: '2rem',
        padding: '1.5rem',
        border: '1px solid var(--theme-elevation-150)',
        borderRadius: '0.5rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
        background: 'var(--theme-bg)',
      }}
    >
      <NewsletterSenderClient
        subject={props?.data?.title || ''}
        id={props?.data?.id}
        newsletterMessage={props?.data?.message || ''}
        disabled={!props?.data?.message || props?.data?.isSent}
        isSent={props?.data?.isSent}
        labels={labels}
      />
    </div>
  )
}

export default NewsletterSender
