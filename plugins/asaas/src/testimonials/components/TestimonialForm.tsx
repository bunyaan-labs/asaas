'use client'

import React, { useState, useRef, useCallback, useEffect } from 'react'
import {
  Star,
  Upload,
  Image as ImageIcon,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  User,
  MessageSquare,
  Sparkles,
} from 'lucide-react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { submitTestimonialAction } from '../actions/submitTestimonial.action'

export interface TestimonialFormProps {
  uniqueCode: string
  initialFirstName?: string
  invitationMessage?: string
  className?: string
  onSuccess?: () => void
}

export const TestimonialForm: React.FC<TestimonialFormProps> = ({
  uniqueCode,
  initialFirstName = '',
  invitationMessage,
  className = '',
  onSuccess,
}) => {
  const { dir, t } = useLocale()

  const [firstName, setFirstName] = useState(initialFirstName)
  const [rating, setRating] = useState<number>(5)
  const [hoverRating, setHoverRating] = useState<number | null>(null)
  const [testimonial, setTestimonial] = useState('')

  // Image upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSuccess, setIsSuccess] = useState(false)

  // Cleanup object URL on unmount or file change
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setFileError(null)
      const file = e.target.files?.[0]
      if (!file) return

      const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg', 'image/gif']
      if (!allowedMimes.includes(file.type)) {
        setFileError(t('testimonials.photoHint'))
        return
      }

      if (file.size > 10 * 1024 * 1024) {
        setFileError(t('testimonials.photoHint'))
        return
      }

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }

      setSelectedFile(file)
      setPreviewUrl(URL.createObjectURL(file))
    },
    [previewUrl, t],
  )

  const handleRemoveImage = useCallback(() => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
    }
    setSelectedFile(null)
    setPreviewUrl(null)
    setFileError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [previewUrl])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitError(null)

    if (!firstName.trim()) {
      setSubmitError(t('testimonials.firstNameRequired'))
      return
    }

    if (!testimonial.trim()) {
      setSubmitError(t('testimonials.testimonialRequired'))
      return
    }

    setIsSubmitting(true)

    try {
      const formData = new FormData()
      formData.append('uniqueCode', uniqueCode)
      formData.append('firstName', firstName.trim())
      formData.append('rating', String(rating))
      formData.append('testimonial', testimonial.trim())
      if (selectedFile) {
        formData.append('photo', selectedFile)
      }

      const res = await submitTestimonialAction(formData)

      if (res.success) {
        setIsSuccess(true)
        onSuccess?.()
      } else {
        setSubmitError(res.message || 'Submission failed. Please try again.')
      }
    } catch (err: any) {
      setSubmitError(err?.message || 'An unexpected error occurred. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const ratingLabels: Record<number, string> = {
    1: t('testimonials.rating1'),
    2: t('testimonials.rating2'),
    3: t('testimonials.rating3'),
    4: t('testimonials.rating4'),
    5: t('testimonials.rating5'),
  }

  const activeRating = hoverRating ?? rating

  if (isSuccess) {
    return (
      <div className="flex flex-col items-center justify-center text-center p-8 sm:p-10 rounded-2xl bg-card border border-border shadow-sm">
        <div className="size-16 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-5 border border-emerald-500/20">
          <CheckCircle2 className="size-8" />
        </div>
        <h3 className="text-2xl font-bold text-foreground mb-2">
          {t('testimonials.successTitle')}
        </h3>
        <p className="text-muted-foreground text-sm sm:text-base max-w-md mx-auto leading-relaxed">
          {t('testimonials.successMessage')}
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className={`space-y-6 ${className}`} dir={dir}>
      {/* Admin Invitation Note Banner (if present) */}
      {invitationMessage && invitationMessage.trim() && (
        <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 text-foreground">
          <div className="flex items-center gap-2 mb-1.5 text-xs font-bold text-primary uppercase tracking-wider">
            <Sparkles className="size-3.5" />
            <span>{t('testimonials.invitationNoteTitle')}</span>
          </div>
          <p className="text-sm text-foreground/90 italic leading-relaxed">
            &ldquo;{invitationMessage.trim()}&rdquo;
          </p>
        </div>
      )}

      {/* Error Alert */}
      {submitError && (
        <div className="flex items-start gap-3 p-4 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive text-sm">
          <AlertCircle className="size-5 shrink-0 mt-0.5" />
          <p className="leading-snug">{submitError}</p>
        </div>
      )}

      {/* Rating Field */}
      <div className="space-y-2">
        <label className="block text-sm font-semibold text-foreground">
          {t('testimonials.ratingLabel')} <span className="text-destructive">*</span>
        </label>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1" role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((star) => {
              const isFilled = star <= activeRating
              return (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(null)}
                  className="p-1 rounded-md text-amber-400 hover:text-amber-500 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                  aria-label={`${star} star`}
                >
                  <Star
                    className={`size-7 ${
                      isFilled
                        ? 'fill-amber-400 text-amber-400'
                        : 'fill-transparent text-muted-foreground/30'
                    }`}
                  />
                </button>
              )
            })}
          </div>
          <span className="text-xs font-medium text-muted-foreground ms-2">
            {ratingLabels[activeRating] || ''}
          </span>
        </div>
      </div>

      {/* Author Name */}
      <div className="space-y-2">
        <label htmlFor="firstName" className="block text-sm font-semibold text-foreground">
          {t('testimonials.firstNameLabel')} <span className="text-destructive">*</span>
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none text-muted-foreground">
            <User className="size-4" />
          </div>
          <input
            id="firstName"
            type="text"
            required
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder={t('testimonials.firstNamePlaceholder')}
            className="w-full h-11 ps-10 pe-4 rounded-xl border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
        </div>
      </div>

      {/* Testimonial Text */}
      <div className="space-y-2">
        <label htmlFor="testimonial" className="block text-sm font-semibold text-foreground">
          {t('testimonials.testimonialLabel')} <span className="text-destructive">*</span>
        </label>
        <div className="relative">
          <textarea
            id="testimonial"
            required
            rows={5}
            value={testimonial}
            onChange={(e) => setTestimonial(e.target.value)}
            placeholder={t('testimonials.testimonialPlaceholder')}
            className="w-full p-3.5 rounded-xl border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all leading-relaxed resize-y"
          />
        </div>
      </div>

      {/* Photo Upload (Optional) */}
      <div className="space-y-2">
        <label className="block text-sm font-semibold text-foreground">
          {t('testimonials.photoLabel')}
        </label>

        {previewUrl ? (
          <div className="flex items-center gap-4 p-3 rounded-xl border border-border bg-muted/30">
            <div className="relative size-16 rounded-xl overflow-hidden bg-muted border border-border shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewUrl} alt="Preview" className="h-full w-full object-cover" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-foreground truncate">
                {selectedFile?.name}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {selectedFile ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={handleRemoveImage}
              className="p-2 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
              title={t('testimonials.photoRemove')}
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        ) : (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleFileChange}
              className="hidden"
              id="testimonial-photo-input"
            />
            <label
              htmlFor="testimonial-photo-input"
              className="flex flex-col items-center justify-center p-6 rounded-xl border-2 border-dashed border-border hover:border-primary/50 bg-background hover:bg-muted/30 transition-all cursor-pointer text-center group"
            >
              <div className="size-10 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                <Upload className="size-5" />
              </div>
              <span className="text-xs font-semibold text-foreground mb-1">
                {t('testimonials.photoUploadButton')}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {t('testimonials.photoHint')}
              </span>
            </label>
          </div>
        )}

        {fileError && <p className="text-xs text-destructive mt-1">{fileError}</p>}
      </div>

      {/* Submit Button */}
      <button
        type="submit"
        disabled={isSubmitting || !firstName.trim() || !testimonial.trim()}
        className="w-full h-11 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 transition-all flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            <span>{t('testimonials.submitting')}</span>
          </>
        ) : (
          <span>{t('testimonials.submitButton')}</span>
        )}
      </button>
    </form>
  )
}

export default TestimonialForm

