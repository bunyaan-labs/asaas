'use client'

import { useSearchParams } from 'next/navigation'
import { PaginatedCollection } from '@/ui'
import { PostCard, type PostCardData } from '@/content/components/PostCard'
import {
  SearchBar,
  ActiveSearchIndicator,
  CategoryFilter,
  SelectFilter,
  MyFavouritesFilter,
  type FilterOption,
} from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'

export interface PostsCollectionFilters {
  categories: FilterOption[]
  authors: FilterOption[]
  /**
   * Whether the current user is signed in. Used to enable / disable the
   * "My Favourites" filter and to gate the orchestrator on the favourites
   * query.
   */
  isAuthenticated: boolean
  /**
   * Pre-computed list of post IDs the current user has favourited. The
   * server component populates this when `?favourites=1` is in the URL.
   * When the list is non-empty, the orchestrator appends
   * `{ id: { in: [...] } }` to the pagination `where` query.
   */
  favouriteIds: string[]
}

export default function PostsCollectionClient({
  categories,
  authors,
  isAuthenticated,
  favouriteIds,
}: PostsCollectionFilters) {
  const searchParams = useSearchParams()
  const { t } = useLocale()

  const searchQuery = searchParams.get('q')
  const categoryId = searchParams.get('category')
  const authorId = searchParams.get('author')
  const sort = searchParams.get('sort') || '-publishedAt'
  const favouritesActive = searchParams.get('favourites') === '1' && isAuthenticated

  // Construct the dynamic Payload query based on URL state.
  // Order matters: when `favourites=1`, the ID list is the *most selective*
  // filter and goes first so the database can short-circuit on it.
  const andClauses: Record<string, unknown>[] = []

  if (favouritesActive && favouriteIds.length > 0) {
    andClauses.push({ id: { in: favouriteIds } })
  } else if (favouritesActive && favouriteIds.length === 0) {
    // User has zero favourites — short-circuit to a guaranteed-empty result
    // by filtering on an impossible id. This avoids an extra round-trip
    // and keeps the pagination UI responsive.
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
    { id: '-publishedAt', title: 'Newest First' },
    { id: 'publishedAt', title: 'Oldest First' },
    { id: 'title', title: 'Title (A-Z)' },
    { id: '-title', title: 'Title (Z-A)' },
  ]

  return (
    <>
      {/*
        Filter bar — uses a stable flex layout with a fixed minimum height so
        wrapping on narrow viewports does not shift the items grid below.
      */}
      <div className="container mb-8">
        <div className="prose dark:prose-invert max-w-none">
          <h1>Posts</h1>
        </div>
      </div>
      <div className="container mb-8">
        <div className="flex min-h-12 flex-col flex-wrap items-stretch gap-3 lg:flex-row lg:items-center">
          <SearchBar placeholder="Search posts..." />
          <CategoryFilter categories={categories} placeholder="All Categories" />
          <SelectFilter paramKey="author" options={authors} placeholder="All Authors" />
          <MyFavouritesFilter enabled={isAuthenticated} />
          <div className="lg:ms-auto">
            <SelectFilter
              paramKey="sort"
              options={sortOptions}
              placeholder="Sort by"
              defaultValue="-publishedAt"
            />
          </div>
        </div>

        {/* Visual indicator that a search query is active */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ActiveSearchIndicator />
          {favouritesActive && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs text-primary border border-primary/20">
              {t('posts.myFavourites')}
            </span>
          )}
        </div>
      </div>

      <PaginatedCollection<PostCardData>
        className="container"
        itemsClassName="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
        collection="posts"
        limit={12}
        sort={sort}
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
          // Pull the social aggregate fields so the card can show like/dislike
          // counts without making a second request.
          social: true,
        }}
        renderItem={(post: any, index: number) => (
          <PostCard key={post.slug || String(index)} post={post} />
        )}
        renderEmpty={() => (
          <div className="py-24 text-center text-muted-foreground">
            {favouritesActive ? t('posts.noFavourites') : 'No posts found matching your criteria.'}
          </div>
        )}
      />
    </>
  )
}
