import { PayloadRedirects } from '@/payload-config/PayloadRedirects'
import { RenderBlocks } from '@/essentials/RenderBlocks'
import PageClient from './page.client'
import { LivePreviewListener } from '@/payload-config/LivePreviewListener'
import { type RequiredDataFromCollectionSlug } from 'payload'

export const SinglePage = ({
  page,
  url,
  draft,
  components,
  fallback,
  locale,
  document,
  searchParams,
}: {
  page: RequiredDataFromCollectionSlug<'pages'> | any
  url: string
  draft: boolean
  components?: Record<string, React.ComponentType<any>>
  fallback?: React.ComponentType<{ block: any; index: number; pageId: string }>
  locale?: string
  document?: any
  searchParams?: Record<string, string | string[] | undefined>
}) => {
  const { layout, id: pageId } = page

  return (
    <main className="w-full flex-1">
      <PageClient />
      {/* Allows redirects for valid pages too */}
      <PayloadRedirects disableNotFound url={url} />

      {draft && <LivePreviewListener />}

      <RenderBlocks
        blocks={layout || []}
        pageId={String(pageId)}
        components={components}
        fallback={fallback}
        locale={locale}
        draft={draft}
        document={document}
        searchParams={searchParams}
      />
    </main>
  )
}

export default SinglePage
