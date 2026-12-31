import { HeaderClient } from './HeaderClient'
import { getHeaderData } from '@/content/helpers/getHeaderData'
import type { Header as HeaderType } from '@/payload-types'

export async function AsaasHeader() {
  const { header, logoURL, darkLogoURL, siteName, isLoggedIn } = await getHeaderData()

  if ((header as any)?.hideHeader === true) {
    return null
  }

  return (
    <HeaderClient
      data={header || ({} as HeaderType)}
      logoURL={logoURL}
      darkLogoURL={darkLogoURL}
      siteName={siteName}
      isLoggedIn={isLoggedIn}
    />
  )
}

export async function Header() {
  return <AsaasHeader />
}
