import { useState, useEffect, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { useReCaptcha } from '@/essentials/providers/Recaptcha.provider'
import { FormData as ContactFormData } from './types'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useSession } from '@/auth/client'

export const useContactForm = () => {
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mediaIds, setMediaIds] = useState<string[]>([])

  const { data: session, isPending } = useSession()
  const { executeRecaptcha } = useReCaptcha()
  const { locale, t } = useLocale()

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    trigger,
    formState: { errors },
  } = useForm<ContactFormData>()

  // Re-validate form when language changes to update error messages, avoiding infinite render loops
  const hasErrors = Object.keys(errors).length > 0
  const hasErrorsRef = useRef(hasErrors)
  hasErrorsRef.current = hasErrors

  const prevLocaleRef = useRef(locale)

  useEffect(() => {
    // Only re-validate if the locale actually changed AND there are already errors displayed
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale
      if (hasErrorsRef.current) {
        void trigger()
      }
    }
  }, [locale, trigger])

  const handleMediaChange = (value: string | string[]) => {
    setMediaIds(Array.isArray(value) ? value : value ? [value] : [])
  }

  const onSubmit = async (data: ContactFormData) => {
    setLoading(true)
    setError(null)

    try {
      const recaptchaToken = await executeRecaptcha('submit')

      const attachments =
        mediaIds.length > 0 ? mediaIds.map((id) => ({ attachment: id })) : undefined

      const response = await fetch(`/api/contacts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(recaptchaToken ? { 'X-Recaptcha-Token': recaptchaToken } : {}),
        },
        body: JSON.stringify({
          ...data,
          ...(attachments ? { attachments } : {}),
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        console.error('Server response error:', errorData)
        const serverMessage = errorData?.errors?.[0]?.message

        if (serverMessage === 'reCAPTCHA verification failed') {
          throw new Error(t('contactBlock.recaptchaFailed'))
        }

        throw new Error(serverMessage || t('contactBlock.errorMessage'))
      }

      setSuccess(true)
      reset()
      setMediaIds([])
    } catch (err: any) {
      console.error('Error submitting form:', err)
      setError(err.message || t('contactBlock.errorMessage'))
    } finally {
      setLoading(false)
    }
  }

  return {
    loading,
    success,
    setSuccess,
    error,
    setError,
    mediaIds,
    handleMediaChange,
    user: session?.user,
    isAuthLoading: isPending,
    register,
    handleSubmit,
    watch,
    setValue,
    errors,
    onSubmit,
  }
}
