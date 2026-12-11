'use client'

import { CollectionArchive } from '@/content/components/CollectionArchive'
import { Search } from '@/search/Component'
import { PostCardData } from '@/content/components/PostCard'
import type { PaginatedDocs } from 'payload'

export const SearchView = ({ posts }: { posts: PaginatedDocs }) => {
  return (
    <div className="pt-24 pb-24">
      <div className="container mb-16">
        <div className="prose dark:prose-invert max-w-none text-center">
          <h1 className="mb-8 lg:mb-16">Search</h1>

          <div className="max-w-[50rem] mx-auto">
            <Search />
          </div>
        </div>
      </div>

      {posts.totalDocs > 0 ? (
        <CollectionArchive posts={posts.docs as PostCardData[]} />
      ) : (
        <div className="container">No results found.</div>
      )}
    </div>
  )
}

export default SearchView
