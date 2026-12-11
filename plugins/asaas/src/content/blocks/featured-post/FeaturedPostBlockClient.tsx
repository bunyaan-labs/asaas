'use client'

import React from 'react'
import Link from 'next/link'
import { Calendar, Clock, Sparkles, ArrowRight } from 'lucide-react'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useAppSettings } from '@/essentials/providers/AppSettings.provider'
import { cn, formatDateTime } from '@/core'
import { AsaasButton, MediaRenderer } from '@/ui'

export interface FeaturedPostSummary {
  id: string
  slug: string
  title: string
  excerpt?: string | null
  heroImage?: any
  publishedAt?: string | null
  readingTime?: string | null
  categories?: Array<{ id?: string; title?: string | null }> | null
  authors?: Array<{ name?: string | null }> | null
}

export interface FeaturedPostBlockClientProps {
  id?: string
  blockId?: string
  pageId?: string | number
  alternateBgColor?: boolean | null
  badge?: string | null
  sectionTitle?: string | null
  image?: any
  ctaLabel?: string | null
  post: FeaturedPostSummary | null
  locale?: string
}

function unwrapMediaValue(val: any): {
  media: any
  fit?: 'cover' | 'contain' | 'fill'
} {
  if (!val) return { media: null }
  const isGroup =
    typeof val === 'object' && 'image' in val && !('url' in val || 'filename' in val || 'id' in val)

  if (isGroup) {
    const validFit =
      val.fit === 'contain' || val.fit === 'fill' || val.fit === 'cover' ? val.fit : undefined
    return {
      media: val.image ?? null,
      fit: validFit,
    }
  }

  const validFit =
    typeof val === 'object' && (val.fit === 'contain' || val.fit === 'fill' || val.fit === 'cover')
      ? val.fit
      : undefined
  return { media: val, fit: validFit }
}

function hasValidMediaSource(media: any): boolean {
  if (!media) return false
  if (typeof media === 'string') {
    const trimmed = media.trim()
    return (
      trimmed.startsWith('/') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('data:image/')
    )
  }
  if (typeof media === 'object') {
    return Boolean(media.url || media.filename || media.thumbnailURL)
  }
  return false
}

export const FeaturedPostBlockClient: React.FC<FeaturedPostBlockClientProps> = (props) => {
  const {
    id,
    blockId: propBlockId,
    pageId = '',
    alternateBgColor = false,
    badge,
    sectionTitle,
    image,
    ctaLabel,
    post,
    locale: propLocale,
  } = props

  const blockId = propBlockId || id || ''
  const { dir, locale: ctxLocale } = useLocale()
  const locale = propLocale || ctxLocale
  const { canEdit, editModeActive } = useFrontendEdit()
  const { settings } = useAppSettings()

  const postsSlug = settings?.postsSlug || 'posts'

  if (!post && !(canEdit && editModeActive)) {
    return null
  }

  const postHref = post ? `/${postsSlug}/${post.slug}` : `/${postsSlug}`
  const blockMedia = unwrapMediaValue(image)
  const postHeroMedia = unwrapMediaValue(post?.heroImage)
  const hasBlockImage = hasValidMediaSource(blockMedia.media)
  const hasPostImage = hasValidMediaSource(postHeroMedia.media)
  const hasImage = hasBlockImage || hasPostImage

  const resolvedFit = blockMedia.fit || postHeroMedia.fit || 'cover'
  const displayMediaSrc = hasBlockImage
    ? image
    : hasPostImage
      ? blockMedia.fit
        ? { image: postHeroMedia.media, fit: resolvedFit }
        : post?.heroImage
      : null
  const fitClass =
    resolvedFit === 'contain'
      ? 'object-contain'
      : resolvedFit === 'fill'
        ? 'object-fill'
        : 'object-cover'
  const mediaAlt =
    (typeof blockMedia.media === 'object' && blockMedia.media?.alt) ||
    (typeof postHeroMedia.media === 'object' && postHeroMedia.media?.alt) ||
    post?.title ||
    'Featured Article'
  const editableConfig =
    pageId && blockId
      ? {
          pageId: String(pageId),
          blockId,
          field: 'image.image',
          fitField: 'image.fit',
          locale,
          collection: 'page-media',
        }
      : undefined
  const isEditingLayout = Boolean(canEdit && editModeActive)

  const mediaColumnContent = hasImage ? (
    <MediaRenderer
      src={displayMediaSrc}
      fit={resolvedFit}
      alt={mediaAlt}
      className={cn(
        'h-full w-full transition-transform duration-500',
        fitClass,
        !isEditingLayout && 'group-hover:scale-105',
      )}
      editable={editableConfig}
    />
  ) : (
    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-primary/15 via-surface to-accent/15 p-8">
      <Sparkles className="h-12 w-12 text-primary/60" />
      {isEditingLayout && editableConfig && (
        <div className="mt-4">
          <MediaRenderer src={null} alt={mediaAlt} editable={editableConfig} />
        </div>
      )}
    </div>
  )

  const mediaFrameContent = (
    <div className="absolute inset-0 h-full w-full">{mediaColumnContent}</div>
  )

  return (
    <section
      dir={dir}
      className={cn(
        'py-12 md:py-16 transition-colors duration-300',
        alternateBgColor ? 'bg-surface' : 'bg-background',
      )}
    >
      <div className="container mx-auto px-4 md:px-6 max-w-7xl">
        {((canEdit && editModeActive) || sectionTitle) && (
          <div className="mb-8 flex items-center justify-between gap-4">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              <EditableText
                value={sectionTitle ?? ''}
                pageId={pageId}
                blockId={blockId}
                field="sectionTitle"
                locale={locale}
                placeholder="Featured Article"
              />
            </h2>
          </div>
        )}

        {post ? (
          <article className="group grid grid-cols-1 overflow-hidden rounded-3xl border border-border bg-card text-card-foreground shadow-lg transition-all duration-300 hover:border-primary/40 hover:shadow-xl lg:grid-cols-12">
            {/* Image Column */}
            {isEditingLayout ? (
              <div className="relative block aspect-[16/10] w-full overflow-hidden bg-muted lg:col-span-6 lg:aspect-[16/10] lg:min-h-[340px] lg:h-full">
                {mediaFrameContent}
              </div>
            ) : (
              <Link
                href={postHref}
                className="relative block aspect-[16/10] w-full overflow-hidden bg-muted lg:col-span-6 lg:aspect-[16/10] lg:min-h-[340px] lg:h-full"
              >
                {mediaFrameContent}
              </Link>
            )}

            {/* Content Column */}
            <div className="flex flex-col justify-between gap-6 p-6 sm:p-8 lg:col-span-6 lg:p-10 text-start">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  {((canEdit && editModeActive) || badge) && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                      <Sparkles className="h-3.5 w-3.5" />
                      <EditableText
                        value={badge ?? ''}
                        pageId={pageId}
                        blockId={blockId}
                        field="badge"
                        locale={locale}
                        placeholder="Featured"
                      />
                    </span>
                  )}

                  {Array.isArray(post.categories) &&
                    post.categories.map((cat, i) =>
                      cat?.title ? (
                        <span
                          key={cat.id || i}
                          className="rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-xs font-medium text-foreground/80"
                        >
                          {cat.title}
                        </span>
                      ) : null,
                    )}
                </div>

                <Link href={postHref} className="block group/title">
                  <h3 className="text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight text-foreground transition-colors group-hover/title:text-primary">
                    {post.title}
                  </h3>
                </Link>

                {post.excerpt && (
                  <p className="text-base text-muted-foreground leading-relaxed line-clamp-3 whitespace-pre-wrap">
                    {post.excerpt}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border/60 pt-5">
                <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                  {Array.isArray(post.authors) && post.authors.length > 0 && (
                    <span className="font-semibold text-foreground/90">
                      {post.authors
                        .map((a) => a.name)
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  )}
                  {post.publishedAt && (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 shrink-0" />
                      <time dateTime={post.publishedAt}>{formatDateTime(post.publishedAt)}</time>
                    </span>
                  )}
                  {post.readingTime && (
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      <span>{post.readingTime}</span>
                    </span>
                  )}
                </div>

                <AsaasButton
                  href={postHref}
                  variant="primary"
                  size="medium"
                  label={
                    pageId && blockId ? (
                      <EditableText
                        value={ctaLabel ?? ''}
                        pageId={pageId}
                        blockId={blockId}
                        field="ctaLabel"
                        locale={locale}
                        placeholder={locale === 'ar' ? 'اقرأ المقال' : 'Read Article'}
                        as="span"
                      />
                    ) : (
                      ctaLabel || (locale === 'ar' ? 'اقرأ المقال' : 'Read Article')
                    )
                  }
                  icon={<ArrowRight className="h-4 w-4 rtl:rotate-180" />}
                  iconPosition="right"
                />
              </div>
            </div>
          </article>
        ) : (
          <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center text-muted-foreground">
            No published article available yet. Select or publish a post in Admin to feature it
            here.
          </div>
        )}
      </div>
    </section>
  )
}

export default FeaturedPostBlockClient
