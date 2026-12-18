[← Back to Feature Guides](../README.md#-feature-guides)

---

# Social Engagement

Add reviews, likes, shares, and testimonials to your Asaas application.

---

## Powered by Bunyaan Social Plugin

Asaas social features are built on [`@bunyaan/payload-social`](https://github.com/bunyaan-labs/payload-social), a Payload plugin providing:
- **Reviews & ratings**: Configurable star ratings with text reviews
- **Like/dislike system**: Per-user engagement tracking
- **Favorites**: User-scoped saved items
- **Review moderation**: Admin approval workflow

---

## What's Included Out-of-the-Box

Asaas includes a complete social engagement system ready to use:

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **Reviews & Ratings** | Star ratings with text reviews | Enable per collection |
| **Review Moderation** | Approve/reject before publishing | Admin → Reviews |
| **Like/Dislike** | Thumbs up/down on content | Built-in component |
| **Favorites** | Save items for later | Per-user saved lists |
| **Social Sharing** | Share to Twitter, Facebook, LinkedIn, WhatsApp | Built-in component |
| **Testimonials** | Curated customer testimonials | Admin → Testimonials |
| **Rating Summaries** | Average rating with distribution | Automatic calculation |
| **User Engagement Tracking** | Track who liked, favorited, reviewed | Built-in queries |

**To configure:** Admin Panel → Social Settings (auto-approve, minimum rating, etc.)

**To extend:** Add social features to custom collections with `defineSocialCollection()`

**To disable:** Set `plugins.social: false` in `asaasPlugin` config

## Overview

Social features include:
- Product/service reviews
- Like/dislike buttons
- Favorites
- Social sharing
- Testimonials

## Enable Social Features

```typescript
// payload.config.ts
asaasPlugin({
  plugins: {
    social: true,
  },
})
```

## Reviews

### Display Reviews

```tsx
import { ReviewsSection } from '@bunyaan/asaas/social'

function ProductPage({ product }) {
  return (
    <div>
      <h1>{product.title}</h1>
      
      <ReviewsSection
        collection="products"
        docId={product.id}
      />
    </div>
  )
}
```

### Review Form

```tsx
import { ComposeReview } from '@bunyaan/asaas/social'

function WriteReview({ productId }) {
  return (
    <ComposeReview
      collection="products"
      docId={productId}
      onSuccess={() => console.log('Review submitted!')}
    />
  )
}
```

### Rating Display

```tsx
import { Rating, RatingSummary } from '@bunyaan/asaas/social'

// Show stars
<Rating value={4.5} />

// Show rating breakdown
<RatingSummary
  average={4.5}
  count={128}
  distribution={[80, 30, 10, 5, 3]} // 5-star to 1-star counts
/>
```

## Likes & Dislikes

```tsx
import { LikeDislike } from '@bunyaan/asaas/social'

function PostActions({ postId }) {
  return (
    <LikeDislike
      collection="posts"
      docId={postId}
    />
  )
}
```

## Favorites

Let users save items:

```tsx
import { Favourite } from '@bunyaan/asaas/social'

function ProductCard({ product }) {
  return (
    <div>
      <h3>{product.title}</h3>
      <Favourite
        collection="products"
        docId={product.id}
      />
    </div>
  )
}
```

### My Favorites Page

```tsx
import { useSocialEngagement } from '@bunyaan/asaas/sdk'

function FavoritesPage() {
  const { favorites } = useSocialEngagement()
  
  return (
    <div>
      <h1>My Favorites</h1>
      {favorites.map(item => (
        <ProductCard key={item.id} product={item} />
      ))}
    </div>
  )
}
```

## Social Sharing

```tsx
import { Share } from '@bunyaan/asaas/social'

function ShareButtons({ url, title }) {
  return (
    <Share
      url={url}
      title={title}
      platforms={['twitter', 'facebook', 'linkedin', 'whatsapp']}
    />
  )
}
```

## Testimonials

Curated reviews displayed on marketing pages:

### Display Testimonials

```tsx
import { Testimonials } from '@bunyaan/asaas/social'

function HomePage() {
  return (
    <section>
      <Testimonials limit={6} />
    </section>
  )
}
```

### Testimonial Form

For collecting testimonials from customers:

```tsx
import { TestimonialForm } from '@bunyaan/asaas/social'

function TestimonialRequest() {
  return (
    <TestimonialForm
      onSuccess={() => console.log('Thank you!')}
    />
  )
}
```

### Admin Moderation

1. Go to `/admin` → **Collections** → **Testimonials**
2. Review submitted testimonials
3. Approve/reject for display

## Review Moderation

### Admin View

```
/admin → Collections → Reviews
```

- Filter by status (pending, approved, rejected)
- View review content and rating
- Approve or reject reviews

### Moderation Settings

Configure in Social Settings:
- **Auto-approve**: Publish reviews immediately
- **Require approval**: Manual review before publishing
- **Minimum rating**: Auto-approve 4+ star reviews

### Moderation Widget

Add to your admin dashboard:

```tsx
import { ReviewModerationView, SocialStatusWidget } from '@bunyaan/asaas/social'

// Full moderation page
<ReviewModerationView />

// Dashboard widget
<SocialStatusWidget />
```

## Programmatic Access

### Submit Review

```typescript
import { submitReview } from '@bunyaan/asaas/social'

await submitReview({
  collection: 'products',
  docId: 'product-123',
  rating: 5,
  title: 'Great product!',
  comment: 'Exactly what I needed.',
})
```

### Get Reviews

```typescript
import { getReviews } from '@bunyaan/asaas/social'

const reviews = await getReviews({
  collection: 'products',
  docId: 'product-123',
  status: 'approved',
  limit: 10,
})
```

### Check User Engagement

```typescript
const { hasLiked, hasFavorited, hasReviewed } = await getUserEngagement({
  userId: 'user-123',
  collection: 'products',
  docId: 'product-123',
})
```

## Enabling for Custom Collections

```typescript
import { defineSocialCollection } from '@bunyaan/asaas/plugins'

const Courses = defineSocialCollection({
  slug: 'courses',
  // ... other config
  social: {
    reviews: true,
    likes: true,
    favorites: true,
  },
})
```

## Best Practices

1. **Moderate reviews**: Prevent spam and inappropriate content
2. **Respond to reviews**: Engage with customer feedback
3. **Incentivize reviews**: Offer points or discounts
4. **Display authentic**: Don't hide negative reviews
5. **Make sharing easy**: Place share buttons prominently

## Related

- [Gamification Guide](./gamification.md) — Reward reviews
- [E-commerce Guide](./ecommerce.md) — Product reviews
- [Marketing Guide](./marketing.md) — Share testimonials

---

[← Back to Feature Guides](../README.md#-feature-guides)
