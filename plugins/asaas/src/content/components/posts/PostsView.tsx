import PostsCollectionClient, { type PostsCollectionFilters } from '@/content/components/posts/PostsCollection.client'

export const PostsView = ({ filters }: { filters: PostsCollectionFilters }) => {
  return (
    <div className="pt-24 pb-24 m-auto">
      <PostsCollectionClient {...filters} />
    </div>
  )
}
export default PostsView
