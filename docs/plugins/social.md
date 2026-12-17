← [Back to Documentation](../README.md)

---

# @bunyaan/payload-social

Social features: comments, likes, reviews, follows, and community interactions.

## Installation

```bash
pnpm add @bunyaan/payload-social
```

## Basic Usage

```typescript
// payload.config.ts
import { buildConfig } from 'payload'
import { socialPlugin } from '@bunyaan/payload-social'

export default buildConfig({
  plugins: [
    socialPlugin({
      comments: true,
      likes: true,
      reviews: true,
    }),
  ],
})
```

When using with Asaas, the plugin is bundled:

```typescript
import { asaasPlugin } from '@bunyaan/asaas'

asaasPlugin({
  social: {
    comments: { collections: ['posts', 'products'] },
    likes: { collections: ['posts', 'products', 'comments'] },
    reviews: { collections: ['products', 'services'] },
    follows: true,
  },
})
```

## Plugin Options

```typescript
interface SocialOptions {
  // Enable comments
  comments?: boolean | CommentsOptions
  
  // Enable likes/reactions
  likes?: boolean | LikesOptions
  
  // Enable reviews with ratings
  reviews?: boolean | ReviewsOptions
  
  // Enable user follows
  follows?: boolean
  
  // Enable shares
  shares?: boolean
  
  // Disable the plugin
  disabled?: boolean
}

interface CommentsOptions {
  collections: string[]    // Which collections allow comments
  moderation?: boolean     // Require approval before publish
  nesting?: boolean        // Allow threaded replies
  maxDepth?: number        // Max reply depth (default: 3)
}

interface LikesOptions {
  collections: string[]    // Which collections allow likes
  reactions?: boolean      // Enable reaction types (👍 👎 ❤️ etc.)
}

interface ReviewsOptions {
  collections: string[]    // Which collections allow reviews
  requirePurchase?: boolean // Only buyers can review
  maxRating?: number       // Rating scale (default: 5)
}
```

## Collections

The plugin adds these collections:

| Collection | Purpose |
|------------|---------|
| `comments` | User comments on content |
| `likes` | Like/reaction records |
| `reviews` | Reviews with ratings |
| `follows` | User follow relationships |

## Comments

### CommentSection Component

```tsx
import { CommentSection } from '@bunyaan/asaas/social'

export function ProductPage({ product }: { product: Product }) {
  return (
    <div>
      <h1>{product.title}</h1>
      {/* ... product content ... */}
      
      <CommentSection
        collection="products"
        documentId={product.id}
        allowReplies={true}
      />
    </div>
  )
}
```

**Props**:

| Prop | Type | Description |
|------|------|-------------|
| `collection` | `string` | Collection slug |
| `documentId` | `string` | Document ID |
| `allowReplies` | `boolean` | Enable threaded replies |
| `sortBy` | `'newest' \| 'oldest' \| 'popular'` | Sort order |

### useComments Hook

```tsx
'use client'
import { useComments } from '@bunyaan/asaas/social'

export function CustomComments({ productId }: { productId: string }) {
  const {
    comments,
    isLoading,
    addComment,
    deleteComment,
    editComment,
  } = useComments({
    collection: 'products',
    documentId: productId,
  })
  
  return (
    <div>
      {comments.map(comment => (
        <Comment key={comment.id} comment={comment} />
      ))}
      <CommentForm onSubmit={(text) => addComment({ text })} />
    </div>
  )
}
```

## Likes

### LikeButton Component

```tsx
import { LikeButton } from '@bunyaan/asaas/social'

export function PostCard({ post }: { post: Post }) {
  return (
    <div>
      <h2>{post.title}</h2>
      <p>{post.excerpt}</p>
      <LikeButton
        collection="posts"
        documentId={post.id}
      />
    </div>
  )
}
```

**Props**:

| Prop | Type | Description |
|------|------|-------------|
| `collection` | `string` | Collection slug |
| `documentId` | `string` | Document ID |
| `showCount` | `boolean` | Show like count |
| `variant` | `'icon' \| 'button'` | Button style |

### ReactionPicker Component

For emoji reactions:

```tsx
import { ReactionPicker } from '@bunyaan/asaas/social'

export function PostReactions({ post }: { post: Post }) {
  return (
    <ReactionPicker
      collection="posts"
      documentId={post.id}
      reactions={['👍', '❤️', '😂', '😮', '😢', '😡']}
    />
  )
}
```

### useLikes Hook

```tsx
'use client'
import { useLikes } from '@bunyaan/asaas/social'

export function LikeStats({ productId }: { productId: string }) {
  const { 
    likeCount, 
    isLiked, 
    toggleLike,
    isLoading,
  } = useLikes({
    collection: 'products',
    documentId: productId,
  })
  
  return (
    <button onClick={toggleLike} disabled={isLoading}>
      {isLiked ? '❤️' : '🤍'} {likeCount}
    </button>
  )
}
```

## Reviews

### ReviewSection Component

```tsx
import { ReviewSection } from '@bunyaan/asaas/social'

export function ProductPage({ product }: { product: Product }) {
  return (
    <div>
      <h1>{product.title}</h1>
      
      <ReviewSection
        collection="products"
        documentId={product.id}
        showAverageRating={true}
        showWriteReview={true}
      />
    </div>
  )
}
```

**Props**:

| Prop | Type | Description |
|------|------|-------------|
| `collection` | `string` | Collection slug |
| `documentId` | `string` | Document ID |
| `showAverageRating` | `boolean` | Show rating summary |
| `showWriteReview` | `boolean` | Show review form |
| `requirePurchase` | `boolean` | Only buyers can review |

### StarRating Component

```tsx
import { StarRating } from '@bunyaan/asaas/social'

export function ReviewCard({ review }: { review: Review }) {
  return (
    <div>
      <StarRating value={review.rating} readonly />
      <p>{review.text}</p>
      <span>By {review.author.name}</span>
    </div>
  )
}
```

**Props**:

| Prop | Type | Description |
|------|------|-------------|
| `value` | `number` | Current rating |
| `max` | `number` | Max rating (default: 5) |
| `readonly` | `boolean` | Display only |
| `size` | `'sm' \| 'md' \| 'lg'` | Star size |
| `onChange` | `(rating: number) => void` | Rating change handler |

### useReviews Hook

```tsx
'use client'
import { useReviews } from '@bunyaan/asaas/social'

export function ProductReviews({ productId }: { productId: string }) {
  const {
    reviews,
    averageRating,
    reviewCount,
    ratingDistribution,
    addReview,
    canReview,
  } = useReviews({
    collection: 'products',
    documentId: productId,
  })
  
  return (
    <div>
      <div>
        Average: {averageRating} ({reviewCount} reviews)
      </div>
      {/* Rating distribution bars */}
      {Object.entries(ratingDistribution).map(([stars, count]) => (
        <div key={stars}>{stars} stars: {count}</div>
      ))}
      {/* Reviews list */}
      {reviews.map(review => (
        <ReviewCard key={review.id} review={review} />
      ))}
    </div>
  )
}
```

## Follows

### FollowButton Component

```tsx
import { FollowButton } from '@bunyaan/asaas/social'

export function UserProfile({ user }: { user: User }) {
  return (
    <div>
      <h1>{user.name}</h1>
      <FollowButton userId={user.id} />
    </div>
  )
}
```

### useFollow Hook

```tsx
'use client'
import { useFollow } from '@bunyaan/asaas/social'

export function ProfileStats({ userId }: { userId: string }) {
  const {
    isFollowing,
    followerCount,
    followingCount,
    toggleFollow,
  } = useFollow(userId)
  
  return (
    <div>
      <span>{followerCount} followers</span>
      <span>{followingCount} following</span>
      <button onClick={toggleFollow}>
        {isFollowing ? 'Unfollow' : 'Follow'}
      </button>
    </div>
  )
}
```

## Server-Side APIs

### Add Social Fields to Collections

```typescript
import { 
  likeCountField, 
  reviewSummaryField,
  commentCountField,
} from '@bunyaan/payload-social'

const Products: CollectionConfig = {
  slug: 'products',
  fields: [
    // ... other fields
    likeCountField(),
    reviewSummaryField(),
    commentCountField(),
  ],
}
```

### Query with Social Data

```typescript
const payload = await getPayload({ config: configPromise })

const products = await payload.find({
  collection: 'products',
  where: {
    'reviewSummary.averageRating': { greater_than: 4 },
  },
  sort: '-likeCount',
})
```

## Directory Structure

```
plugins/social/src/
├── index.ts                 # Plugin factory
├── collections/
│   ├── Comments.ts
│   ├── Likes.ts
│   ├── Reviews.ts
│   └── Follows.ts
├── components/
│   ├── CommentSection.tsx
│   ├── LikeButton.tsx
│   ├── ReactionPicker.tsx
│   ├── ReviewSection.tsx
│   ├── StarRating.tsx
│   └── FollowButton.tsx
├── hooks/
│   ├── useComments.ts
│   ├── useLikes.ts
│   ├── useReviews.ts
│   └── useFollow.ts
├── fields/
│   ├── likeCountField.ts
│   ├── reviewSummaryField.ts
│   └── commentCountField.ts
└── client.ts                # Client exports
```

---

← [Back to Documentation](../README.md)
