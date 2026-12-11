import React from 'react'
import { PostCard, PostCardData } from '@/content/components/PostCard'

export type Props = {
  posts: PostCardData[]
}

export const CollectionArchive: React.FC<Props> = ({ posts }) => {
  if (!posts?.length) {
    return <div className="container py-12 text-center text-muted-foreground">No posts found.</div>
  }

  return (
    <div className="container">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post, index) => (
          <PostCard key={post.slug ?? index} post={post} />
        ))}
      </div>
    </div>
  )
}
