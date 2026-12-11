'use client'

import React from 'react'
import { AsaasButton, AsaasInput, Label, Textarea, MediaUploader } from '@/ui'
import { useContactForm } from './useContactForm'
import { SuccessMessage } from './SuccessMessage'
import { ErrorMessage } from './ErrorMessage'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { Loader2 } from 'lucide-react'

interface ContactFormProps {
  allowAttachments?: boolean
}

export const ContactForm: React.FC<ContactFormProps> = ({ allowAttachments = true }) => {
  const { t } = useLocale()
  const {
    loading,
    success,
    setSuccess,
    error,
    setError,
    mediaIds,
    handleMediaChange,
    user,
    isAuthLoading,
    register,
    handleSubmit,
    watch,
    errors,
    onSubmit,
  } = useContactForm()

  const message = watch('message', '')

  if (success) {
    return <SuccessMessage onReset={() => setSuccess(false)} />
  }

  if (error) {
    return <ErrorMessage message={error} onRetry={() => setError(null)} />
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 text-start">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Name Field */}
        <div className="space-y-2">
          <Label htmlFor="name" className="text-sm font-medium">
            {t('contactBlock.fullNameLabel')}
          </Label>
          <AsaasInput
            id="name"
            disabled={loading}
            placeholder={t('contactBlock.namePlaceholder')}
            aria-invalid={!!errors.name}
            {...register('name', {
              required: t('contactBlock.nameRequired'),
              minLength: { value: 3, message: t('contactBlock.nameMinLength') },
            })}
          />
          {errors.name && (
            <p className="text-xs text-destructive mt-1 font-medium">{errors.name.message}</p>
          )}
        </div>

        {/* Email Field */}
        <div className="space-y-2">
          <Label htmlFor="email" className="text-sm font-medium">
            {t('contactBlock.emailAddressLabel')}
          </Label>
          <AsaasInput
            id="email"
            type="email"
            disabled={loading}
            placeholder={t('contactBlock.emailPlaceholder')}
            aria-invalid={!!errors.email}
            {...register('email', {
              required: t('contactBlock.emailRequired'),
              pattern: {
                value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                message: t('contactBlock.emailInvalid'),
              },
            })}
          />
          {errors.email && (
            <p className="text-xs text-destructive mt-1 font-medium">{errors.email.message}</p>
          )}
        </div>
      </div>

      {/* Subject Field */}
      <div className="space-y-2">
        <Label htmlFor="subject" className="text-sm font-medium">
          {t('contactBlock.subjectLabel')}
        </Label>
        <AsaasInput
          id="subject"
          disabled={loading}
          placeholder={t('contactBlock.subjectPlaceholder')}
          aria-invalid={!!errors.subject}
          {...register('subject', {
            required: t('contactBlock.subjectRequired'),
            minLength: { value: 5, message: t('contactBlock.subjectMinLength') },
          })}
        />
        {errors.subject && (
          <p className="text-xs text-destructive mt-1 font-medium">{errors.subject.message}</p>
        )}
      </div>

      {/* Message Field */}
      <div className="space-y-2">
        <div className="flex justify-between items-center">
          <Label htmlFor="message" className="text-sm font-medium">
            {t('contactBlock.messageLabel')}
          </Label>
          <span
            className={`text-xs font-semibold px-2 py-0.5 rounded-md ${
              message.length > 1000 ? 'text-accent bg-accent/10' : 'text-primary bg-primary/5'
            }`}
          >
            {message.length} / 1000
          </span>
        </div>
        <Textarea
          id="message"
          rows={5}
          disabled={loading}
          placeholder={t('contactBlock.messagePlaceholder')}
          {...register('message', {
            required: t('contactBlock.messageRequired'),
            minLength: { value: 10, message: t('contactBlock.messageMinLength') },
            maxLength: { value: 1000, message: t('contactBlock.messageMaxLength') },
          })}
          className={`bg-background transition-all focus:ring-2 focus:ring-primary/20 min-h-[150px] ${errors.message ? 'border-accent' : ''} disabled:opacity-50`}
        />
        {errors.message && (
          <p className="text-xs text-accent mt-1 font-medium">{errors.message.message}</p>
        )}
      </div>

      {/* Attachments (Only for authenticated users and if allowed by admin) */}
      {!isAuthLoading && user && allowAttachments && (
        <MediaUploader
          collection="contact-media"
          value={mediaIds}
          onChange={handleMediaChange}
          multiple={true}
          maxFiles={1}
          accept="image/*,application/pdf,.doc,.docx"
          label={t('contactBlock.attachmentsLabel')}
          uploadLabel={t('contactBlock.uploadHint')}
          dragLabel={t('contactBlock.fileTypes')}
          errorLabel={t('contactBlock.uploadFailed')}
          className="mt-2"
        />
      )}

      {/* Submit Button */}
      <AsaasButton
        type="submit"
        disabled={loading}
        size="large"
        className="w-full md:w-auto transition-transform active:scale-95 disabled:opacity-70"
        label={loading ? t('common.sending') : t('contactBlock.submitLabel')}
        icon={loading ? <Loader2 className="animate-spin h-5 w-5" /> : undefined}
      />
    </form>
  )
}
