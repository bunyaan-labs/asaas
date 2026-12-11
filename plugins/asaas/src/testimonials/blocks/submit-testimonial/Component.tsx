'use client'

import React, { useEffect, useState, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { SubmitTestimonialView } from '../../components/SubmitTestimonialView'

interface InvitationState {
  loading: boolean
  isCodeInvalid: boolean
  isAlreadySubmitted: boolean
  initialFirstName: string
  invitationMessage: string
}

function SubmitTestimonialContent() {
  const searchParams = useSearchParams()
  const code = searchParams.get('code')?.trim() || ''

  const [state, setState] = useState<InvitationState>({
    loading: Boolean(code),
    isCodeInvalid: false,
    isAlreadySubmitted: false,
    initialFirstName: '',
    invitationMessage: '',
  })

  useEffect(() => {
    if (!code) {
      setState((prev) => ({ ...prev, loading: false }))
      return
    }

    let isMounted = true

    async function verifyCode() {
      try {
        const res = await fetch(`/api/testimonials/verify?code=${encodeURIComponent(code)}`)
        if (!res.ok) {
          if (isMounted) setState((prev) => ({ ...prev, loading: false, isCodeInvalid: true }))
          return
        }
        const data = await res.json()
        if (isMounted) {
          if (!data.valid) {
            setState({
              loading: false,
              isCodeInvalid: true,
              isAlreadySubmitted: false,
              initialFirstName: '',
              invitationMessage: '',
            })
          } else {
            setState({
              loading: false,
              isCodeInvalid: false,
              isAlreadySubmitted: Boolean(data.alreadySubmitted),
              initialFirstName: data.firstName || '',
              invitationMessage: data.invitationMessage || '',
            })
          }
        }
      } catch {
        if (isMounted) {
          setState((prev) => ({ ...prev, loading: false, isCodeInvalid: true }))
        }
      }
    }

    verifyCode()

    return () => {
      isMounted = false
    }
  }, [code])

  if (state.loading) {
    return (
      <div className="py-24 flex items-center justify-center">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <SubmitTestimonialView
      code={code}
      initialFirstName={state.initialFirstName}
      invitationMessage={state.invitationMessage}
      isCodeInvalid={state.isCodeInvalid}
      isAlreadySubmitted={state.isAlreadySubmitted}
    />
  )
}

export const SubmitTestimonialBlock: React.FC = () => {
  return (
    <Suspense
      fallback={
        <div className="py-24 flex items-center justify-center">
          <Loader2 className="size-8 animate-spin text-primary" />
        </div>
      }
    >
      <SubmitTestimonialContent />
    </Suspense>
  )
}

export default SubmitTestimonialBlock

