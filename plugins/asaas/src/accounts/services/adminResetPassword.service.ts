import 'only-server'
import type { Payload } from 'payload'
import crypto from 'crypto'
import { getServerSideURL } from '@/core'
import { readEmailTemplate } from '@/notifications/emails/readEmailTemplate'
import { dispatchEmail, dispatchSMS } from '@bunyaan/payload-realtime'

export interface AdminResetPasswordServiceArgs {
  payload: Payload
  userId: string
}

export interface AdminResetPasswordResult {
  success: boolean
  channel?: 'SMS' | 'Email'
  recipient?: string
  message?: string
  error?: string
}

export async function adminResetPasswordService({
  payload,
  userId,
}: AdminResetPasswordServiceArgs): Promise<AdminResetPasswordResult> {
  try {
    const user = await payload.findByID({
      collection: 'users',
      id: userId,
      overrideAccess: true,
    })

    if (!user) {
      return { success: false, error: 'User not found.' }
    }

    const isPhonePrimary =
      Boolean((user as any).phoneNumber) &&
      (!user.email || user.email.endsWith('@temp-phone-auth.com'))

    if (isPhonePrimary && !(user as any).phoneNumber) {
      return { success: false, error: 'User does not have a valid mobile phone number for SMS.' }
    }

    if (!isPhonePrimary && !user.email) {
      return { success: false, error: 'User does not have an email address to receive the reset link.' }
    }

    // Generate secure 32-byte hex token
    const token = crypto.randomBytes(32).toString('hex')
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000) // 1 hour expiration

    // Store token and expiration on the user, and set mustResetPassword flag
    await payload.update({
      collection: 'users' as any,
      id: userId,
      data: {
        mustResetPassword: true,
        resetPasswordToken: token,
        resetPasswordTokenExpires: expiresAt.toISOString(),
      } as any,
      overrideAccess: true,
    })

    const baseUrl = getServerSideURL()
    const magicResetUrl = `${baseUrl}/api/auth/magic-reset?token=${token}`

    if (isPhonePrimary) {
      const recipientPhone = String((user as any).phoneNumber).trim()
      const smsBody = `You can log in and set your new password using this secure link: ${magicResetUrl}`

      payload.logger.info(
        `[adminResetPassword] Sending magic reset link via SMS to ${recipientPhone}: ${magicResetUrl}`,
      )

      const smsResult = await dispatchSMS({
        payload,
        to: recipientPhone,
        body: smsBody,
      })

      if (!smsResult.success) {
        payload.logger.warn(
          `[adminResetPassword] SMS dispatch failed for user ${userId}: ${smsResult.error}. Link: ${magicResetUrl}`,
        )
      }

      return {
        success: true,
        channel: 'SMS',
        recipient: recipientPhone,
        message: smsResult.success
          ? `Magic reset link sent via SMS to ${recipientPhone}`
          : `Reset link generated (SMS delivery status: ${smsResult.error || 'unconfigured provider'}): ${magicResetUrl}`,
      }
    } else {
      const recipientEmail = user.email.trim()
      const userName = user.name ? ` ${user.name}` : ''

      payload.logger.info(
        `[adminResetPassword] Sending magic reset link via Email to ${recipientEmail}: ${magicResetUrl}`,
      )

      const html = await readEmailTemplate(
        {
          headline: 'Set Your Account Password',
          content: `
          <p>Hello${userName},</p>
          <p>An administrator has generated a secure login link for your account. Click the button below to log in and set your new password:</p>
          <p style="margin-top: 16px; font-size: 14px; color: #666666;">Note: This link is temporary and will expire in 1 hour.</p>
        `,
          cta: {
            url: magicResetUrl,
            buttonLabel: 'Set New Password',
          },
        },
        payload,
      )

      const emailResult = await dispatchEmail({
        payload,
        to: recipientEmail,
        subject: 'Set Your Account Password',
        html,
      })

      if (!emailResult.success) {
        return {
          success: false,
          error: emailResult.error || 'Email notifications are currently disabled or unavailable.',
        }
      }

      return {
        success: true,
        channel: 'Email',
        recipient: recipientEmail,
        message: `Magic reset link sent via Email to ${recipientEmail}`,
      }
    }
  } catch (err: any) {
    payload.logger.error(`[adminResetPasswordService] Failed: ${err?.message || err}`)
    return { success: false, error: err?.message || 'Failed to send reset link.' }
  }
}
