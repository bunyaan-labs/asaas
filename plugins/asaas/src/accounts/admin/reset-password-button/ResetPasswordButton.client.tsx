'use client'

import React, { useState } from 'react'
import { Button, toast } from '@payloadcms/ui'
import { adminResetPasswordAction } from '@/accounts/actions/adminResetPassword.action'

export interface ResetPasswordButtonClientProps {
  userId?: string
  email?: string
  phoneNumber?: string
  name?: string
  mustResetPassword?: boolean
}

export const ResetPasswordButtonClient: React.FC<ResetPasswordButtonClientProps> = ({
  userId,
  email,
  phoneNumber,
  name,
  mustResetPassword,
}) => {
  const [loading, setLoading] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  if (!userId) {
    return (
      <div className="rounded border border-dashed border-gray-300 p-3 text-xs text-gray-500">
        <p className="font-semibold mb-1">Password Setup & Reset</p>
        <p>Save the user first to enable sending a temporary login magic link.</p>
      </div>
    )
  }

  const isPhonePrimary = Boolean(phoneNumber) && (!email || email.endsWith('@temp-phone-auth.com'))
  const channel = isPhonePrimary ? 'SMS' : 'Email'
  const recipient = isPhonePrimary ? phoneNumber : email

  const handleSend = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    setLoading(true)
    setConfirmOpen(false)

    try {
      const res = await adminResetPasswordAction({ userId })

      if (res.success) {
        toast.success(res.message || `Password reset link sent successfully via ${channel} to ${recipient}`)
      } else {
        toast.error(res.error || 'Failed to send reset link.')
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error occurred while sending reset link.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="rounded-lg border border-border bg-card p-3 text-card-foreground shadow-sm">
      <div className="mb-2">
        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Password Reset & Login Link
        </h4>
        <p className="mt-1 text-xs text-muted-foreground">
          Send a temporary login magic link to direct the user to set their password.
        </p>
        <div className="mt-2 flex items-center gap-1.5 text-xs">
          <span className="font-medium text-foreground">Delivery Channel:</span>
          <span className="rounded bg-primary/10 px-1.5 py-0.5 font-semibold text-primary">
            {channel}
          </span>
          <span
            className="text-muted-foreground truncate max-w-[160px] font-mono text-[11px]"
            title={recipient || ''}
          >
            ({recipient || 'None provided'})
          </span>
        </div>
        {mustResetPassword && (
          <div className="mt-2 inline-flex items-center gap-1 rounded bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-600">
            ⚠️ Must Reset Password Pending
          </div>
        )}
      </div>

      {!confirmOpen ? (
        <Button
          buttonStyle="secondary"
          size="small"
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setConfirmOpen(true)
          }}
          disabled={loading || (!email && !phoneNumber)}
          className="w-full mt-1"
        >
          {loading ? 'Sending…' : `Send Magic Link via ${channel}`}
        </Button>
      ) : (
        <div className="mt-2 rounded border border-primary/20 bg-primary/5 p-2 text-xs">
          <p className="font-medium text-foreground mb-2">
            Send password reset magic link to <strong>{recipient}</strong> via {channel}?
          </p>
          <div className="flex gap-2">
            <Button
              buttonStyle="primary"
              size="small"
              onClick={handleSend}
              disabled={loading}
            >
              {loading ? 'Sending…' : 'Confirm & Send'}
            </Button>
            <Button
              buttonStyle="secondary"
              size="small"
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                setConfirmOpen(false)
              }}
              disabled={loading}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

export default ResetPasswordButtonClient
