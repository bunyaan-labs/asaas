import { RelatedPosts } from '@/content/blocks/post/RelatedPosts'
import { PayloadRedirects } from '@/payload-config/PayloadRedirects'
import Link from 'next/link'
import type { Post } from '@/payload-types'
import { LivePreviewListener } from '@/payload-config/LivePreviewListener'
import RichTextRenderer from '@/content/blocks/richtext/RichTextRenderer'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/ui'
import { RatingSummary, ReviewsSection } from '@bunyaan/payload-social/client'
import { PostHero } from '@/content/blocks/post/PostHero'

export const SinglePost = ({
  post,
  url,
  draft,
  reviewsEnabled = true,
}: {
  post: Post
  url?: string
  draft?: boolean
  reviewsEnabled?: boolean
}) => {
  return (
    <article className="pb-16">
      {/* Allows redirects for valid pages too */}
      {url ? <PayloadRedirects disableNotFound url={url} /> : null}

      {draft && <LivePreviewListener />}

      <PostHero post={post} />

      {/* Breadcrumb strip */}
      <div className="container py-4">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href="/">Home</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href="/posts">Posts</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>
                {post.title && post.title.length > 50 ? post.title.slice(0, 50) + '…' : post.title}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="flex flex-col items-center gap-4 pt-8">
        <RichTextRenderer className="w-[90%] lg:w-[80%] xl:w-[65%]" data={post.content} />
        {post.relatedPosts && post.relatedPosts.length > 0 && (
          <RelatedPosts
            className="mt-12 max-w-[52rem] lg:grid lg:grid-cols-subgrid col-start-1 col-span-3 grid-rows-[2fr]"
            docs={post.relatedPosts.filter((post) => typeof post === 'object')}
          />
        )}
        {reviewsEnabled !== false && (
          <section
            className="w-[90%] lg:w-[80%] xl:w-[65%] mt-12 pt-8 border-t border-border flex flex-col gap-6"
            aria-label="Reader reviews and ratings"
          >
            <h2 className="text-xl font-bold text-foreground">
              Reviews & Ratings
            </h2>
            <RatingSummary targetCollection="posts" targetDoc={post.id} />
            <div id="social-reviews">
              <ReviewsSection targetCollection="posts" targetDoc={post.id} />
            </div>
          </section>
        )}
      </div>
    </article>
  )
}
export default SinglePost
