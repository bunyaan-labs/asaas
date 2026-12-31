import { FooterClient } from './FooterClient'
import { getFooterData } from '@/content/helpers/getFooterData'
import type { Footer as FooterType } from '@/payload-types'

export async function AsaasFooter() {
  const { footer, logoURL, darkLogoURL, siteName, socialLinks, contactInfo } = await getFooterData()

  if ((footer as any)?.hideFooter === true) {
    return null
  }

  return (
    <FooterClient
      footerData={footer || ({} as FooterType)}
      logoURL={logoURL}
      darkLogoURL={darkLogoURL}
      siteName={siteName}
      settingsSocialLinks={socialLinks}
      contactInfo={contactInfo}
    />
  )
}

export async function Footer() {
  return <AsaasFooter />
}
