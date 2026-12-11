import type { PayloadRequest } from 'payload'
import { renderEmailTemplate } from '@bunyaan/payload-realtime'
import { getEmailContent } from './emailContent'

export interface ForgotPasswordEmailArgs {
  req?: PayloadRequest
  token?: string
  user?: any
}

export const generateForgotPasswordEmail = async (
  args?: ForgotPasswordEmailArgs,
): Promise<string> => {
  const locale = (args?.req?.locale as string) || 'en'
  const emailContent = getEmailContent(locale)
  const forgotPasswordEmailContent = emailContent['FORGOT-PASSWORD']

  const expireNotice = locale.startsWith('ar')
    ? 'ملاحظة: سينتهي رابط إعادة تعيين كلمة المرور خلال ساعة واحدة.'
    : 'Note: This password reset link will expire in 1 hour.'

  const resetUrl = args?.token
    ? `${forgotPasswordEmailContent.cta.url}?token=${args.token}`
    : forgotPasswordEmailContent.cta.url

  return renderEmailTemplate(
    {
      headline: forgotPasswordEmailContent.title,
      content: `<p>${forgotPasswordEmailContent.content}</p><p style="margin-top: 16px; font-size: 14px; color: #666666;">${expireNotice}</p>`,
      cta: {
        buttonLabel: forgotPasswordEmailContent.cta.buttonLabel,
        url: resetUrl,
      },
      locale,
    },
    { payload: args?.req?.payload },
  )
}
