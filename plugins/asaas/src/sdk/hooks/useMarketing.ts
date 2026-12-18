'use client'

import { useCallback, useEffect, useState } from 'react'
import type {
  NewsletterCategoryOption,
  SubscribeResult,
  SubscribeToNewsletterInput,
  UnsubscribeActionResult,
  UnsubscribeFromNewsletterInput,
} from '@bunyaan/payload-marketing'
import { asaasClient, type ContactSubmissionMessages } from '../client/createAsaasClient'

export interface ContactSubmissionResult {
  success: boolean
  message: string
}

/**
 * Headless hook for custom Contact Us / Lead Capture blocks writing into the
 * Asaas `contacts` collection with built-in Zod sanitization and attachment support.
 */
export function useContactForm(defaultMessages?: ContactSubmissionMessages) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<ContactSubmissionResult | null>(null)

  const submit = useCallback(
    async (
      data: Parameters<typeof asaasClient.marketing.submitContact>[0],
      overrideMessages?: ContactSubmissionMessages,
    ): Promise<ContactSubmissionResult> => {
      setIsSubmitting(true)
      setError(null)
      try {
        const res = await asaasClient.marketing.submitContact(
          data,
          overrideMessages || defaultMessages,
        )
        setResult(res)
        if (!res.success) setError(res.message)
        return res
      } catch (err: any) {
        const message = err?.message || 'Failed to submit contact form.'
        const failure: ContactSubmissionResult = { success: false, message }
        setResult(failure)
        setError(message)
        return failure
      } finally {
        setIsSubmitting(false)
      }
    },
    [defaultMessages],
  )

  const reset = useCallback(() => {
    setError(null)
    setResult(null)
  }, [])

  return {
    submit,
    isSubmitting,
    error,
    result,
    reset,
  }
}

/**
 * Headless hook for custom Newsletter subscription & preference management UIs.
 */
export function useNewsletterSubscription(options?: { loadCategories?: boolean }) {
  const { loadCategories = false } = options ?? {}

  const [categories, setCategories] = useState<NewsletterCategoryOption[]>([])
  const [loadingCategories, setLoadingCategories] = useState(Boolean(loadCategories))
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<SubscribeResult | UnsubscribeActionResult | null>(null)

  useEffect(() => {
    if (!loadCategories) return
    let active = true
    setLoadingCategories(true)
    asaasClient.marketing
      .getNewsletterCategories()
      .then((cats) => {
        if (active) setCategories(cats || [])
      })
      .catch(() => {
        if (active) setCategories([])
      })
      .finally(() => {
        if (active) setLoadingCategories(false)
      })
    return () => {
      active = false
    }
  }, [loadCategories])

  const subscribe = useCallback(
    async (
      input: string | SubscribeToNewsletterInput,
      subscribeOptions?: { name?: string; categories?: string[] },
    ): Promise<SubscribeResult> => {
      setIsSubmitting(true)
      setError(null)
      try {
        const res = await asaasClient.marketing.subscribeNewsletter(input, subscribeOptions)
        setResult(res)
        if (!res.success) setError(res.message)
        return res
      } catch (err: any) {
        const message = err?.message || 'Subscription failed.'
        const failure: SubscribeResult = { success: false, status: 'error', message }
        setResult(failure)
        setError(message)
        return failure
      } finally {
        setIsSubmitting(false)
      }
    },
    [],
  )

  const unsubscribe = useCallback(
    async (input: UnsubscribeFromNewsletterInput): Promise<UnsubscribeActionResult> => {
      setIsSubmitting(true)
      setError(null)
      try {
        const res = await asaasClient.marketing.unsubscribeNewsletter(input)
        setResult(res)
        if (!res.success) setError(res.message)
        return res
      } catch (err: any) {
        const message = err?.message || 'Unsubscribe failed.'
        const failure: UnsubscribeActionResult = { success: false, status: 'error', message }
        setResult(failure)
        setError(message)
        return failure
      } finally {
        setIsSubmitting(false)
      }
    },
    [],
  )

  const reset = useCallback(() => {
    setError(null)
    setResult(null)
  }, [])

  return {
    categories,
    loadingCategories,
    subscribe,
    unsubscribe,
    isSubmitting,
    error,
    result,
    reset,
  }
}
