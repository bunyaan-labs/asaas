'use client'

import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { PaginatedCollection, MediaRenderer, SearchBar, ActiveSearchIndicator, CategoryFilter, SelectFilter, MyFavouritesFilter, type FilterOption } from '@/ui'
import { PostCard, type PostCardData } from '@/content/components/PostCard'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { getPostFiltersAction, type PostFiltersData } from '@/content/actions/getPostFilters.action'

export interface PostsListBlockProps {
  id?: string
  pageId?: string
  title?: string | null
  subtitle?: string | null
  heroImage?: any
  postsPerPage?: number | null
  layout?: 'grid' | 'list' | 'masonry' | null
  defaultSort?: 'newest' | 'oldest' | 'popular' | null
  showSearch?: boolean | null
  showCategories?: boolean | null
  showFeaturedImage?: boolean | null
  showAuthor?: boolean | null
  showReadingTime?: boolean | null
  pinnedPosts?: any[] | null
  filterByCategory?: any[] | null
  disableInnerContainer?: boolean
}

export const PostsListBlock: React.FC<PostsListBlockProps> = (props) => {
  const {
    id: blockId = '',
    pageId = '',
    title,
    subtitle,
    heroImage,
    postsPerPage = 9,
    layout = 'grid',
    defaultSort = 'newest',
    showSearch = true,
    showCategories = true,
    showAuthor = true,
    filterByCategory,
  } = props

  const searchParams = useSearchParams()
  const { dir, locale, t } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()

  const [filterData, setFilterData] = useState<PostFiltersData>({
    categories: [],
    authors: [],
    isAuthenticated: false,
    favouriteIds: [],
  })

  const searchQuery = searchParams?.get('q') || ''
  const categoryId = searchParams?.get('category') || ''
  const authorId = searchParams?.get('author') || ''
  const sortParam = searchParams?.get('sort') || ''
  const favouritesActive = searchParams?.get('favourites') === '1' && filterData.isAuthenticated

  const resolvedSort =
    sortParam ||
    (defaultSort === 'oldest'
      ? 'publishedAt'
      : defaultSort === 'popular'
        ? '-social.likesCount'
        : '-publishedAt')

  useEffect(() => {
    getPostFiltersAction(searchParams?.get('favourites') === '1').then((res) => {
      setFilterData(res)
    })
  }, [searchParams])

  // If the block specifies explicit categories in filterByCategory, prioritize them
  const availableCategories: FilterOption[] =
    Array.isArray(filterByCategory) && filterByCategory.length > 0
      ? filterByCategory
          .filter((cat: any) => Boolean(cat))
          .map((cat: any) => ({
            id: String(cat.id || cat),
            title: typeof cat === 'object' ? cat.title || cat.name || String(cat.id) : String(cat),
          }))
      : filterData.categories

  const andClauses: Record<string, unknown>[] = []

  if (favouritesActive && filterData.favouriteIds.length > 0) {
    andClauses.push({ id: { in: filterData.favouriteIds } })
  } else if (favouritesActive && filterData.favouriteIds.length === 0) {
    andClauses.push({ id: { equals: '__no_favourites__' } })
  }

  if (searchQuery) {
    andClauses.push({ title: { like: searchQuery } })
  }
  if (categoryId && categoryId !== 'all') {
    andClauses.push({ categories: { equals: categoryId } })
  }
  if (authorId && authorId !== 'all') {
    andClauses.push({ authors: { equals: authorId } })
  }

  const whereQuery = andClauses.length > 0 ? { and: andClauses } : undefined

  const sortOptions: FilterOption[] = [
    { id: '-publishedAt', title: t('posts.newestFirst') || 'Newest First' },
    { id: 'publishedAt', title: t('posts.oldestFirst') || 'Oldest First' },
    { id: 'title', title: t('posts.titleAsc') || 'Title (A-Z)' },
    { id: '-title', title: t('posts.titleDesc') || 'Title (Z-A)' },
  ]

  const gridClass =
    layout === 'list'
      ? 'grid grid-cols-1 gap-6'
      : layout === 'masonry'
        ? 'columns-1 gap-6 sm:columns-2 lg:columns-3'
        : 'grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3'

  const hasHeroImage = Boolean(heroImage?.imageGroup?.image || heroImage?.image || heroImage)

  return (
    <div className="w-full pb-24" dir={dir}>
      {/* Hero / Header Section */}
      <div className="container mx-auto px-4 pt-10 sm:pt-14 mb-10">
        {((canEdit && editModeActive) || hasHeroImage) && (
          <div className="relative mb-8 overflow-hidden rounded-3xl max-h-[360px]">
            <MediaRenderer
              src={heroImage}
              className="w-full aspect-[21/9] object-cover"
              editable={{
                pageId,
                blockId,
                field: 'heroImage',
                locale,
              }}
            />
          </div>
        )}

        <div className="text-center max-w-3xl mx-auto space-y-3">
          {(canEdit && editModeActive) || title ? (
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              <EditableText value={title} pageId={pageId} blockId={blockId} field="title" locale={locale} />
            </h1>
          ) : null}

          {(canEdit && editModeActive) || subtitle ? (
            <p className="text-muted-foreground text-base sm:text-lg leading-relaxed">
              <EditableText
                value={subtitle}
                pageId={pageId}
                blockId={blockId}
                field="subtitle"
                locale={locale}
                multiline
              />
            </p>
          ) : null}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="container mx-auto px-4 mb-8">
        <div className="flex min-h-12 flex-col flex-wrap items-stretch gap-3 lg:flex-row lg:items-center">
          {showSearch && <SearchBar placeholder={t('posts.searchPlaceholder') || 'Search posts...'} />}
          {showCategories && (
            <CategoryFilter
              categories={availableCategories}
              placeholder={t('posts.allCategories') || 'All Categories'}
            />
          )}
          {showAuthor && filterData.authors.length > 0 && (
            <SelectFilter
              paramKey="author"
              options={filterData.authors}
              placeholder={t('posts.allAuthors') || 'All Authors'}
            />
          )}
          <MyFavouritesFilter enabled={filterData.isAuthenticated} />
          <div className="lg:ms-auto">
            <SelectFilter
              paramKey="sort"
              options={sortOptions}
              placeholder={t('posts.sortBy') || 'Sort by'}
              defaultValue={resolvedSort}
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ActiveSearchIndicator />
          {favouritesActive && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs text-primary border border-primary/20">
              {t('posts.myFavourites') || 'My Favourites'}
            </span>
          )}
        </div>
      </div>

      {/* Posts Collection */}
      <PaginatedCollection<PostCardData>
        className="container mx-auto px-4"
        itemsClassName={gridClass}
        collection="posts"
        limit={postsPerPage || 9}
        sort={resolvedSort}
        where={whereQuery}
        syncUrl={true}
        mode="infinite"
        select={{
          title: true,
          slug: true,
          categories: true,
          meta: true,
          heroImage: true,
          publishedAt: true,
          populatedAuthors: true,
          readingTime: true,
          social: true,
        }}
        renderItem={(post: any, index: number) => (
          <PostCard key={post.slug || String(index)} post={post} />
        )}
        renderEmpty={() => (
          <div className="py-24 text-center text-muted-foreground">
            {favouritesActive
              ? t('posts.noFavourites') || 'No favourites yet.'
              : t('posts.noPosts') || 'No posts found matching your criteria.'}
          </div>
        )}
      />
    </div>
  )
}

export default PostsListBlock
