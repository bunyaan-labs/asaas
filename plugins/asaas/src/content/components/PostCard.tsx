'use client'

import React from 'react'
import Link from 'next/link'
import {
  cn } from '@/core'
import { formatDateTime } from '@/core'
import { AsaasButton } from '@/ui'
import type { Post } from '@/payload-types'
import { MediaRenderer } from '@/ui'
import { Calendar as CalendarIcon,
  Clock as ClockIcon,
  ThumbsUp,
  ThumbsDown,
  Share2 as Share2Icon,
} from 'lucide-react'
import { UserAvatar } from '@/accounts/components/UserAvatar'
import { Favourite, Share } from '@bunyaan/payload-social/client'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useOptionalAppSettings } from '@/essentials/providers/AppSettings.provider'
import { useShareContentListener, dispatch } from '@bunyaan/payload-gamifications/client'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type PostCardData = Pick<
  Post,
  | 'id'
  | 'slug'
  | 'title'
  | 'heroImage'
  | 'publishedAt'
  | 'categories'
  | 'meta'
  | 'populatedAuthors'
  | 'readingTime'
> & {
  social?: {
    likesCount?: number | null
    dislikesCount?: number | null
  } | null
}

type Author = NonNullable<NonNullable<Post['populatedAuthors']>[number]>

// ---------------------------------------------------------------------------
// Shared author avatar + name row
// ---------------------------------------------------------------------------

export const AuthorRow: React.FC<{
  authors: Author[]
  className?: string
  textClassName?: string
}> = ({ authors, className, textClassName }) => {
  // Always render: fall back to a generic placeholder when no authors are set
  const items = authors.length ? authors.slice(0, 3) : [{ id: null, name: null }] // generic placeholder

  return (
    <div className={cn('flex flex-wrap items-center gap-3', className)}>
      {items.map((author, i) => (
        <UserAvatar
          key={author.id ?? i}
          userId={author.id ?? ''}
          displayName={author.name ?? 'Author'}
          size="sm"
          textClassName={cn('text-xs text-muted-foreground font-normal', textClassName)}
        />
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const PostCard: React.FC<{
  post: PostCardData
  className?: string
}> = ({ post, className }) => {
  const {
    slug,
    title,
    heroImage,
    publishedAt,
    categories,
    meta,
    populatedAuthors,
    readingTime,
    social,
  } = post

  const appSettings = useOptionalAppSettings()
  const customOnSlug =
    typeof (post as any)?.pageTemplate === 'object' && (post as any)?.pageTemplate?.onSlug
      ? (post as any)?.pageTemplate?.onSlug
      : null
  const postsBase = `/${String(appSettings?.postsSlug || 'posts').replace(/^\/+|\/+$/g, '')}`
  const targetField = customOnSlug || appSettings?.templateSlugFields?.posts || 'slug'
  const identifier = targetField === 'id' ? String(post.id) : String((post as any)[targetField] || slug || post.id)
  const href = `${postsBase}/${identifier}`

  const { t } = useLocale()

  // Use meta description as the excerpt if available
  const excerpt = meta?.description?.trim()
  const hasCategories = Array.isArray(categories) && categories.length > 0
  const authors: Author[] = (populatedAuthors ?? []).filter(
    (a): a is Author => a !== null && a !== undefined,
  )

  useShareContentListener()

  const postUrl = `${process.env.NEXT_PUBLIC_SERVER_URL}${postsBase}/${post.slug}`

  return (
    <article
      className={cn(
        'group flex flex-col rounded-2xl border border-border/80 bg-card text-card-foreground shadow-sm overflow-hidden',
        'transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-primary/40 hover:z-10',
        className,
      )}
    >
      {/* ── Hero media ─────────────────────────────────────────────── */}
      <Link href={href} className="relative block aspect-[16/9] w-full overflow-hidden bg-muted">
        {heroImage && typeof heroImage !== 'string' ? (
          <MediaRenderer
            src={heroImage as any}
            fit="cover"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          // Elegant placeholder when no image
          <div className="flex h-full items-center justify-center bg-muted text-muted-foreground text-sm select-none">
            No image
          </div>
        )}
      </Link>

      {/* ── Body ───────────────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col gap-3 p-5">
        {/* Categories */}
        {hasCategories && (
          <div className="flex flex-wrap gap-2">
            {categories!.map((cat, i) => {
              if (typeof cat !== 'object') return null
              return (
                <span
                  key={i}
                  className="rounded-full px-2.5 py-0.5 text-xs font-medium"
                  style={{
                    backgroundColor: 'color-mix(in oklch, var(--primary) 12%, transparent)',
                    color: 'var(--primary)',
                  }}
                >
                  {cat.title ?? 'Untitled'}
                </span>
              )
            })}
          </div>
        )}

        {/* Title */}
        <Link href={href} className="group/title">
          <h2 className="line-clamp-2 text-lg font-bold leading-snug text-foreground transition-colors group-hover/title:text-primary">
            {title}
          </h2>
        </Link>

        {/* Author + date + reading time row */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <AuthorRow authors={authors} />
          {publishedAt && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarIcon className="size-3.5 shrink-0" aria-hidden />
              <time dateTime={publishedAt}>{formatDateTime(publishedAt)}</time>
            </div>
          )}
          {readingTime && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ClockIcon className="size-3.5 shrink-0" aria-hidden />
              <span>{readingTime}</span>
            </div>
          )}
        </div>

        {/* Excerpt */}
        {excerpt && (
          <p className="line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground">
            {excerpt}
          </p>
        )}

        {/* ── Engagement footer: counts + Save + Share ──────────────── */}
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3">
          <SocialCounts likes={social?.likesCount ?? 0} dislikes={social?.dislikesCount ?? 0} />

          <div className="flex items-center gap-1">
            <Share
              targetCollection="posts"
              targetDoc={post.id}
              url={postUrl}
              className="text-muted-foreground hover:text-foreground"
              onShared={() =>
                dispatch(['share_content'], {
                  url: postUrl,
                  contentType: 'posts',
                })
              }
            />
            <FavouriteButton post={post} />
          </div>
        </div>

        {/* Read More */}
        <AsaasButton href={href} variant="primary" size="small" label="Read More" dir="ltr" />
      </div>
    </article>
  )
}

// ---------------------------------------------------------------------------
// SocialCounts — passive display of likes / dislikes aggregates on a Post.
// Reads from the `social` aggregate field injected by the payload-social plugin.
// Interactive like/dislike buttons live on the post detail page.
// ---------------------------------------------------------------------------

export const SocialCounts: React.FC<{
  likes: number
  dislikes: number
  className?: string
}> = ({ likes, dislikes, className }) => {
  const { t } = useLocale()
  return (
    <div
      className={cn('flex items-center gap-3 text-xs text-muted-foreground select-none', className)}
      aria-label={t('posts.likes') + ' / ' + t('posts.dislikes')}
    >
      <span className="flex items-center gap-1" title={t('posts.likes')}>
        <ThumbsUp className="size-3.5 shrink-0" aria-hidden />
        <span className="tabular-nums">{likes}</span>
      </span>
      <span className="flex items-center gap-1" title={t('posts.dislikes')}>
        <ThumbsDown className="size-3.5 shrink-0" aria-hidden />
        <span className="tabular-nums">{dislikes}</span>
      </span>
    </div>
  )
}

// ---------------------------------------------------------------------------
// FavouriteButton — branded wrapper around Favourite that renders the
// plugin's built-in bookmark icon + label. We use the CSS variables defined
// by the plugin (--social-*) and override the active state to use Asaas theme
// tokens so the button reads "Save" in idle and "Saved" in active state
// (via the i18n keys).
// ---------------------------------------------------------------------------

export const FavouriteButton: React.FC<{
  post: PostCardData
  className?: string
}> = ({ post, className }) => {
  return (
    <Favourite
      targetCollection="posts"
      targetDoc={post.id}
      // The plugin renders a <button> with its own SVG icon + <span> label.
      // We theme it via the Social CSS variables which the component already
      // respects, plus an extra className for layout.
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium',
        'border border-border bg-card text-muted-foreground',
        'transition-colors hover:bg-muted hover:text-foreground',
        'dark:border-white/30 dark:bg-card/90 dark:text-white dark:hover:border-white/60 dark:hover:bg-white/10 dark:hover:text-white',
        // Map plugin CSS variables to the Asaas theme tokens.
        // The plugin uses --social-favourite-active for the active colour.
        className,
      )}
      style={
        {
          '--social-favourite-active': 'var(--primary)',
          '--social-favourite-inactive': 'currentColor',
          '--social-radius': '0.375rem',
        } as any
      }
    />
  )
}

// Re-export the Share2 icon to keep the icon-family consistent across cards
// (used by any consumer that wants to render an isolated share button).
export { Share2Icon }
