'use client'

import React, { useState, useEffect } from 'react'
import {
  Button,
  toast,
  useDocumentInfo,
  useFormModified,
  useFormFields } from '@payloadcms/ui'
import { sendNewsletterToSubscribers } from '../../actions/newsletters/sendNewsletterToSubscribers.action'
import { sendTestNewsletter } from '../../actions/newsletters/sendTestNewsletter.action'
import { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import { updateNewsletter } from '../../actions/newsletters/updateNewsletter.action'
import { Info,
} from 'lucide-react'

interface NewsletterSenderClientProps {
  subject?: string
  newsletterMessage: SerializedEditorState
  id: string
  disabled?: boolean
  isSent?: boolean
  labels: {
    testEmails: string
    sendTest: string
    sendingTest: string
    confirmReady: string
    send: string
    sending: string
    sent: string
    error: string
    success: string
    contentRequired: string
    noTestEmails: string
    alreadySentMessage: string
    saveBeforeSendingTip?: string
  }
}

export const NewsletterSenderClient: React.FC<NewsletterSenderClientProps> = ({
  subject,
  id,
  newsletterMessage,
  disabled,
  isSent,
  labels,
}) => {
  const { id: docId } = useDocumentInfo()
  const isModified = useFormModified()
  const formTitle = useFormFields(([fields]) => fields?.title?.value as string | undefined)
  const formMessage = useFormFields(
    ([fields]) => fields?.message?.value as SerializedEditorState | undefined,
  )

  const effectiveId = docId ? String(docId) : id ? String(id) : ''
  const isSaved = Boolean(effectiveId) && !isModified
  const currentSubject = formTitle || subject || ''
  const currentMessage = formMessage || newsletterMessage

  const [testEmailsStr, setTestEmailsStr] = useState('')
  const [isSendingTest, setIsSendingTest] = useState(false)

  const [isReady, setIsReady] = useState(false)
  const [isSending, setIsSending] = useState(false)

  // Reset confirmation if the newsletter becomes unsaved / modified
  useEffect(() => {
    if (!isSaved) {
      //eslint-disable-next-line
      setIsReady(false)
    }
  }, [isSaved])

  const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  const hasValidEmails = testEmailsStr
    .split('\n')
    .map((e) => e.trim())
    .some(isValidEmail)

  const tipText = labels.saveBeforeSendingTip || 'Newsletter should be saved before it can be sent.'

  const handleSendTestNewsletter = async (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()

    if (!isSaved) {
      toast.error(tipText)
      return
    }

    if (!currentMessage) {
      toast.error(labels.contentRequired)
      return
    }

    const emails = testEmailsStr
      .split('\n')
      .map((e) => e.trim())
      .filter(Boolean)
    if (emails.length === 0) {
      toast.error(labels.noTestEmails)
      return
    }

    setIsSendingTest(true)

    try {
      const result = await sendTestNewsletter(currentMessage, currentSubject, emails)

      if (!result?.success) {
        toast.error(result?.message || labels.error)
        return
      }

      toast.success(result.message || labels.success)
    } catch (error) {
      console.error('Error sending test newsletter:', error)
      toast.error(labels.error)
    } finally {
      setIsSendingTest(false)
    }
  }

  const handleSendNewsletter = async (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()

    if (!isSaved || !effectiveId) {
      toast.error(tipText)
      return
    }

    if (!currentMessage) {
      toast.error(labels.contentRequired)
      return
    }

    setIsSending(true)

    try {
      const result = await sendNewsletterToSubscribers(effectiveId, currentMessage, currentSubject)

      if (!result?.success) {
        toast.error(result?.message || labels.error)
        return
      }

      await updateNewsletter(effectiveId)
      toast.success(result.message || labels.success)
    } catch (error) {
      console.error('Error sending newsletter:', error)
      toast.error(labels.error)
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
      {/* Test Newsletter Section */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <label style={{ fontSize: '0.875rem', fontWeight: 600 }}>{labels.testEmails}</label>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
            width: '100%',
            alignItems: 'flex-start',
          }}
        >
          <textarea
            value={testEmailsStr}
            onChange={(e) => setTestEmailsStr(e.target.value)}
            style={{
              width: '100%',
              minHeight: '120px',
              padding: '0.75rem',
              borderRadius: '0.375rem',
              border: '1px solid var(--theme-elevation-200)',
              background: 'var(--theme-elevation-50)',
              fontSize: '0.875rem',
              resize: 'vertical',
            }}
            placeholder={'email1@example.com\nemail2@example.com'}
            disabled={isSendingTest}
          />
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.375rem',
              width: '100%',
              alignItems: 'flex-start',
            }}
          >
            <Button
              onClick={handleSendTestNewsletter}
              disabled={isSendingTest || !hasValidEmails || !isSaved}
            >
              {isSendingTest ? labels.sendingTest : labels.sendTest}
            </Button>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.375rem',
                fontSize: '0.8125rem',
                color: !isSaved
                  ? 'var(--theme-warning-700, #b45309)'
                  : 'var(--theme-elevation-500, #71717a)',
                lineHeight: 1.4,
              }}
            >
              <Info style={{ width: '0.875rem', height: '0.875rem', flexShrink: 0 }} />
              <span>{tipText}</span>
            </div>
          </div>
        </div>
      </div>

      <hr className="border-t border-gray-200 dark:border-gray-700" />

      {/* Actual Newsletter Section */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.5rem' }}>
        {!isSent && (
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              cursor: isSaved ? 'pointer' : 'not-allowed',
              userSelect: 'none',
              opacity: isSaved ? 1 : 0.6,
            }}
          >
            <input
              type="checkbox"
              checked={isReady}
              onChange={(e) => setIsReady(e.target.checked)}
              style={{
                width: '1.25rem',
                height: '1.25rem',
                cursor: isSaved ? 'pointer' : 'not-allowed',
                accentColor: 'var(--theme-success-500)',
              }}
              disabled={isSending || !isSaved}
            />
            <span style={{ fontSize: '0.875rem', fontWeight: 500 }}>{labels.confirmReady}</span>
          </label>
        )}
        {isSent && (
          <div
            style={{
              padding: '0.75rem',
              backgroundColor: 'var(--theme-success-100)',
              color: 'var(--theme-success-700)',
              border: '1px solid var(--theme-success-200)',
              borderRadius: '0.375rem',
              fontSize: '0.875rem',
              fontWeight: 500,
            }}
          >
            {labels.alreadySentMessage}
          </div>
        )}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.375rem',
            width: '100%',
            alignItems: 'flex-start',
          }}
        >
          <Button
            onClick={handleSendNewsletter}
            disabled={isSending || isSent || !isReady || !isSaved}
          >
            {isSending ? labels.sending : isSent ? labels.sent : labels.send}
          </Button>
          {!isSent && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.375rem',
                fontSize: '0.8125rem',
                color: !isSaved
                  ? 'var(--theme-warning-700, #b45309)'
                  : 'var(--theme-elevation-500, #71717a)',
                lineHeight: 1.4,
              }}
            >
              <Info style={{ width: '0.875rem', height: '0.875rem', flexShrink: 0 }} />
              <span>{tipText}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
