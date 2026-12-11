'use server'

export const isSmtpActivated = async () => {
  return !!process.env.SMTP_HOST
}
