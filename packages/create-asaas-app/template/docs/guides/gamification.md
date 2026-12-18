[← Back to Feature Guides](../README.md#-feature-guides)

---

# Gamification

Add badges, points, and achievements to engage users.

---

## Powered by Bunyaan Gamification Plugin

Asaas gamification is built on [`@bunyaan/payload-gamification`](https://github.com/bunyaan-labs/payload-gamification), a Payload plugin providing:
- **Points & XP systems**: Configurable point values per action
- **Badge collections**: Visual achievements with rarity tiers
- **Automatic triggers**: Built-in hooks for purchases, reviews, referrals
- **Leaderboard infrastructure**: Ready-to-query ranking data

---

## What's Included Out-of-the-Box

Asaas includes a complete gamification system to increase user engagement:

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **Badges** | Visual achievements users can earn | Create in Admin → Badges |
| **Points System** | Accumulating points for actions | Configure values in Admin |
| **Levels** | Progressive levels based on points | Define thresholds in Admin |
| **Leaderboards** | Competitive rankings | Built-in, ready to display |
| **Activity Feed** | Track user achievements | Automatic tracking |
| **Built-in Events** | Purchase, review, booking, referral | Pre-configured triggers |
| **Custom Events** | Your own reward triggers | Code + Admin setup |
| **Notifications** | Badge earned, level up alerts | Via notification system |

**To configure:** Admin Panel → Collections → Badges / Gamification Settings

**To extend:** Create custom events with `createGamificationHook()`, award points with `dispatch()`

**To disable:** Set `plugins.gamifications: false` in `asaasPlugin` config

## Overview

The gamification system rewards users for:
- Completing purchases
- Leaving reviews
- Booking appointments
- Referrals
- Custom actions

## Enable Gamification

```typescript
// payload.config.ts
asaasPlugin({
  plugins: {
    gamifications: true,
  },
})
```

## Admin Setup

### Create Badges

1. Go to `/admin` → **Collections** → **Badges**
2. Click **Create New**
3. Configure:
   - **Name**: Badge name (e.g., "First Purchase")
   - **Description**: What the badge is for
   - **Image**: Badge icon
   - **Criteria**: How to earn it

### Badge Criteria

| Event | Description |
|-------|-------------|
| `purchase_complete` | User makes a purchase |
| `review_submitted` | User leaves a review |
| `booking_complete` | User books appointment |
| `profile_complete` | User fills profile |
| `referral_success` | Referred user signs up |

### Points System

Configure point values in admin:

| Action | Default Points |
|--------|---------------|
| Purchase | 10 per $1 spent |
| Review | 50 |
| Booking | 25 |
| Referral | 100 |

## Display User Progress

### Badges

```tsx
'use client'
import { GamificationProgress, BadgeIcon } from '@bunyaan/asaas/gamification'

function UserProfile() {
  return (
    <div>
      <GamificationProgress />
    </div>
  )
}
```

### Points Balance

```tsx
import { useGamification } from '@bunyaan/asaas/gamification'

function PointsDisplay() {
  const { points, level, badges } = useGamification()
  
  return (
    <div>
      <span>{points} points</span>
      <span>Level {level}</span>
      <div className="flex gap-2">
        {badges.map(badge => (
          <BadgeIcon key={badge.id} badge={badge} />
        ))}
      </div>
    </div>
  )
}
```

## Award Points Programmatically

```typescript
import { dispatch } from '@bunyaan/asaas/gamification'

// Award points for custom action
await dispatch({
  userId: 'user-123',
  event: 'custom_action',
  points: 50,
  metadata: {
    action: 'completed_quiz',
    score: 95,
  },
})
```

## Custom Events

### Register Custom Event

```typescript
// src/gamification/events.ts
import { createGamificationHook } from '@bunyaan/asaas/plugins'

export const onQuizComplete = createGamificationHook({
  event: 'quiz_complete',
  points: (data) => data.score, // Dynamic points
  badge: 'quiz_master', // Award badge
})
```

### Trigger Event

```typescript
import { onQuizComplete } from '@/gamification/events'

// In your quiz completion handler
await onQuizComplete({
  userId: user.id,
  score: 95,
})
```

## Activity Feed

Track user activity:

```tsx
import { useActivityFeed } from '@bunyaan/asaas/gamification'

function ActivityLog() {
  const { activities } = useActivityFeed()
  
  return (
    <ul>
      {activities.map(activity => (
        <li key={activity.id}>
          {activity.description} - {activity.points} pts
        </li>
      ))}
    </ul>
  )
}
```

## Leaderboard

```tsx
import { getLeaderboard } from '@bunyaan/asaas/gamification'

async function Leaderboard() {
  const leaders = await getLeaderboard({ limit: 10 })
  
  return (
    <ol>
      {leaders.map((user, index) => (
        <li key={user.id}>
          {index + 1}. {user.name} - {user.points} pts
        </li>
      ))}
    </ol>
  )
}
```

## Levels

Configure leveling system in admin:

| Level | Points Required |
|-------|-----------------|
| 1 | 0 |
| 2 | 100 |
| 3 | 300 |
| 4 | 600 |
| 5 | 1000 |

Access current level:

```tsx
const { level, pointsToNextLevel } = useGamification()
```

## Notifications

Users are notified when they:
- Earn a badge
- Level up
- Reach point milestones

Configure in Notification Settings.

## Best Practices

1. **Make badges meaningful**: Clear criteria, valuable rewards
2. **Balance point values**: Don't inflate too quickly
3. **Celebrate achievements**: Show notifications and animations
4. **Avoid gaming**: Design for genuine engagement
5. **Show progress**: Let users see how close they are

## Admin Views

### User Badge Progress

View any user's gamification status:

1. Go to `/admin` → **Collections** → **Users**
2. Click on user
3. View badges, points, activity

### Badge Statistics

See badge distribution:

1. Go to `/admin` → **Collections** → **Badges**
2. View how many users earned each badge

## Related

- [Social Guide](./social.md) — Reviews earn points
- [E-commerce Guide](./ecommerce.md) — Purchase rewards
- [Bookings Guide](./bookings.md) — Booking rewards

---

[← Back to Feature Guides](../README.md#-feature-guides)
