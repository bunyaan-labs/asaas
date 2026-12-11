'use client'

import { formatDateTime } from '@/core'
import React from 'react'
import { usePathname } from 'next/navigation'
import { Clock as ClockIcon } from 'lucide-react'
import type { Post } from '@/payload-types'
import { AuthorRow } from '@/content/components/PostCard'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { Favourite, LikeDislike, Share } from '@bunyaan/payload-social/client'
import { useShareContentListener, dispatch } from '@bunyaan/payload-gamifications/client'

export const PostHero: React.FC<{
  post: Post
}> = ({ post }) => {
  const { categories, heroImage, populatedAuthors, publishedAt, title, readingTime } = post

  const { dir, t } = useLocale()

  const pathname = usePathname()
  const currentUrl = `${process.env.NEXT_PUBLIC_SERVER_URL}${pathname}`

  useShareContentListener()

  const authors = (populatedAuthors ?? []).filter(
    (a): a is NonNullable<typeof a> => a !== null && a !== undefined,
  )

  const bgImageUrl = heroImage && typeof heroImage !== 'string' ? heroImage.url : heroImage

  return (
    <div
      className="relative -mt-[10.4rem] pt-[10.4rem] flex items-end bg-cover bg-center bg-no-repeat min-h-[70vh] bg-muted z-0"
      style={bgImageUrl ? { backgroundImage: `url(${bgImageUrl})` } : undefined}
      dir={dir}
    >
      <div className="absolute inset-0 bg-black/40 pointer-events-none" />
      <div className="container relative z-10 lg:grid lg:grid-cols-[1fr_48rem_1fr] text-white pb-8">
        <div className="col-start-1 col-span-1 md:col-start-2 md:col-span-2">
          <div className="uppercase text-sm mb-6">
            {categories?.map((category, index) => {
              if (typeof category === 'object' && category !== null) {
                const { title: categoryTitle } = category

                const titleToUse = categoryTitle || 'Untitled category'

                const isLast = index === categories.length - 1

                return (
                  <React.Fragment key={index}>
                    {titleToUse}
                    {!isLast && <React.Fragment>, &nbsp;</React.Fragment>}
                  </React.Fragment>
                )
              }
              return null
            })}
          </div>

          <div className="">
            <h1 className="mb-6 text-3xl md:text-5xl lg:text-6xl">{title}</h1>
          </div>

          <div className="flex flex-col md:flex-row gap-4 md:gap-16">
            <div className="flex flex-col gap-2">
              <p className="text-sm opacity-75">{t('postHero.author')}</p>
              <AuthorRow authors={authors} textClassName="text-white hover:text-white/80" />
            </div>
            {publishedAt && (
              <div className="flex flex-col gap-1">
                <p className="text-sm">{t('postHero.datePublished')}</p>

                <time dateTime={publishedAt}>{formatDateTime(publishedAt)}</time>
              </div>
            )}

            <div className="flex flex-row items-center gap-4 md:ms-auto">
              <Share
                targetCollection="posts"
                targetDoc={post.id}
                url={currentUrl}
                onShared={() =>
                  dispatch(['share_content'], { url: currentUrl, contentType: 'posts' })
                }
                style={{
                  color: 'white',
                  backgroundColor: 'rgba(123, 123, 123, 0.4)',
                }}
              />
              <Favourite
                targetCollection="posts"
                targetDoc={post.id}
                style={{
                  color: 'white',
                  backgroundColor: 'rgba(123, 123, 123, 0.4)',
                }}
              />
              <div id="social-like-dislike">
                <LikeDislike
                  targetCollection="posts"
                  targetDoc={post.id}
                  style={{
                    color: 'white',
                    backgroundColor: 'rgba(123, 123, 123, 0.4)',
                  }}
                />
              </div>
            </div>
            {readingTime && (
              <div className="flex flex-col gap-1">
                <p className="text-sm opacity-75">{t('postHero.readingTime')}</p>
                <div className="flex items-center gap-1.5">
                  <ClockIcon className="size-4 shrink-0" aria-hidden />
                  <span>{readingTime}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
