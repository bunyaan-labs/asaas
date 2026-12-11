export type EmailType = string

export interface EmailCta {
  url: string
  buttonLabel: string
}

export interface RenderEmailTemplateOptions {
  headline: string
  content: string
  cta?: EmailCta
  siteName?: string
  siteTitle?: string
  logoUrl?: string
  logo?: string
  locale?: string
  contactEmail?: string
  unsubscribeUrlPlaceholder?: string
  [key: string]: any
}
