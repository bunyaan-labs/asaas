'use client'

import { Fragment } from 'react'
import { cn } from '@/core'
import { useClickableCard } from '../hooks/useClickableCard'
import Link from 'next/link'
import { MediaRenderer } from '../components/media/MediaRenderer'

export type CardPostData = {
  slug?: string | null
  categories?: any[] | null
  meta?: {
    image?: any
    description?: string | null
    title?: string | null
  } | null
  title?: string | null
}

export const Card: React.FC<{
  alignItems?: 'center'
  className?: string
  doc?: CardPostData
  relationTo?: 'posts'
  showCategories?: boolean
  title?: string
}> = (props) => {
  const {
    card: { ref: cardRef },
    link: { ref: linkRef },
  } = useClickableCard({})
  const { className, doc, relationTo, showCategories, title: titleFromProps } = props

  const { slug, categories, meta, title } = doc || {}
  const { description, image: metaImage } = meta || {}

  const hasCategories = categories && Array.isArray(categories) && categories.length > 0
  const titleToUse = titleFromProps || title
  const sanitizedDescription = description?.replace(/\u00A0/g, ' ') // preserve newlines and spaces while normalizing non-breaking space
  const href = `/${relationTo}/${slug}`

  return (
    <article
      className={cn(
        'border border-border/80 rounded-2xl overflow-hidden bg-card text-card-foreground shadow-sm hover:cursor-pointer transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-primary/40',
        className,
      )}
      ref={cardRef}
    >
      <div className="relative w-full aspect-video overflow-hidden bg-muted">
        {!metaImage && (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            No image
          </div>
        )}
        {metaImage && typeof metaImage !== 'string' && (
          <MediaRenderer
            src={metaImage}
            className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
            fit="cover"
          />
        )}
      </div>
      <div className="p-4">
        {showCategories && hasCategories && (
          <div className="uppercase text-sm mb-4">
            {showCategories && hasCategories && (
              <div>
                {categories?.map((category, index) => {
                  if (typeof category === 'object') {
                    const { title: titleFromCategory } = category

                    const categoryTitle = titleFromCategory || 'Untitled category'

                    const isLast = index === categories.length - 1

                    return (
                      <Fragment key={index}>
                        {categoryTitle}
                        {!isLast && <Fragment>, &nbsp;</Fragment>}
                      </Fragment>
                    )
                  }

                  return null
                })}
              </div>
            )}
          </div>
        )}
        {titleToUse && (
          <div className="prose">
            <h3>
              <Link className="not-prose" href={href} ref={linkRef}>
                {titleToUse}
              </Link>
            </h3>
          </div>
        )}
        {description && (
          <div className="mt-2">
            {description && <p className="whitespace-pre-wrap">{sanitizedDescription}</p>}
          </div>
        )}
      </div>
    </article>
  )
}
