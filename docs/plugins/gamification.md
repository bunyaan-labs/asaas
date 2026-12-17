← [Back to Documentation](../README.md)

---

# @bunyaan/payload-gamifications

Points, badges, levels, leaderboards, and user progress tracking.

## Installation

```bash
pnpm add @bunyaan/payload-gamifications
```

## Basic Usage

```typescript
// payload.config.ts
import { buildConfig } from 'payload'
import { gamificationPlugin } from '@bunyaan/payload-gamifications'

export default buildConfig({
  plugins: [
    gamificationPlugin({
      points: true,
      badges: true,
      levels: true,
    }),
  ],
})
```

When using with Asaas, the plugin is bundled:

```typescript
import { asaasPlugin } from '@bunyaan/asaas'

asaasPlugin({
  gamification: {
    points: {
      actions: {
        purchase: 100,
        review: 50,
        referral: 200,
        daily_login: 10,
      },
    },
    badges: true,
    levels: true,
    leaderboards: true,
  },
})
```

## Plugin Options

```typescript
interface GamificationOptions {
  // Points system
  points?: boolean | PointsOptions
  
  // Achievement badges
  badges?: boolean
  
  // Level progression
  levels?: boolean | LevelsOptions
  
  // Leaderboards
  leaderboards?: boolean
  
  // Activity tracking
  activityTracking?: boolean
  
  // Disable the plugin
  disabled?: boolean
}

interface PointsOptions {
  actions: {
    [actionName: string]: number  // Points per action
  }
}

interface LevelsOptions {
  thresholds: number[]  // Points required for each level
  names?: string[]      // Custom level names
}
```

## Collections

The plugin adds these collections:

| Collection | Purpose |
|------------|---------|
| `user-points` | Point balances and transactions |
| `badges` | Badge definitions |
| `user-badges` | Badges earned by users |
| `levels` | Level definitions |
| `leaderboards` | Leaderboard entries |
| `activities` | User activity log |

## Points System

### Award Points (Server)

```typescript
import { awardPoints } from '@bunyaan/payload-gamifications'

// Award points for an action
await awardPoints({
  userId: 'user-123',
  action: 'purchase',
  amount: 100,  // Override default if needed
  metadata: {
    orderId: 'order-456',
    orderTotal: 99.99,
  },
})

// Award custom points
await awardPoints({
  userId: 'user-123',
  action: 'bonus',
  amount: 500,
  reason: 'Welcome bonus for new members',
})
```

### Deduct Points

```typescript
import { deductPoints } from '@bunyaan/payload-gamifications'

await deductPoints({
  userId: 'user-123',
  amount: 50,
  reason: 'Redeemed for discount',
})
```

### PointsDisplay Component

```tsx
import { PointsDisplay } from '@bunyaan/asaas/gamification'

export function UserHeader({ user }: { user: User }) {
  return (
    <div>
      <span>{user.name}</span>
      <PointsDisplay userId={user.id} />
    </div>
  )
}
```

**Props**:

| Prop | Type | Description |
|------|------|-------------|
| `userId` | `string` | User ID |
| `showLabel` | `boolean` | Show "Points" label |
| `animated` | `boolean` | Animate on change |

### usePoints Hook

```tsx
'use client'
import { usePoints } from '@bunyaan/asaas/gamification'

export function PointsCard() {
  const { 
    balance, 
    lifetime,
    recentTransactions,
    isLoading,
  } = usePoints()
  
  return (
    <div>
      <h3>Your Points</h3>
      <p className="text-3xl font-bold">{balance}</p>
      <p className="text-sm">Lifetime: {lifetime}</p>
      
      <h4>Recent Activity</h4>
      <ul>
        {recentTransactions.map(tx => (
          <li key={tx.id}>
            {tx.action}: {tx.amount > 0 ? '+' : ''}{tx.amount} points
          </li>
        ))}
      </ul>
    </div>
  )
}
```

## Badges

### Badge Definitions

Create badges in the admin panel:

```typescript
// In admin panel: Badges collection
{
  slug: 'first_purchase',
  name: 'First Purchase',
  description: 'Made your first purchase',
  icon: mediaId,  // Badge image
  category: 'shopping',
  rarity: 'common',
  criteria: {
    type: 'action_count',
    action: 'purchase',
    count: 1,
  },
}
```

### Award Badge (Server)

```typescript
import { awardBadge, checkBadgeEligibility } from '@bunyaan/payload-gamifications'

// Check if user qualifies
const eligible = await checkBadgeEligibility('user-123', 'first_purchase')
if (eligible) {
  await awardBadge({
    userId: 'user-123',
    badgeSlug: 'first_purchase',
  })
}
```

### BadgeDisplay Component

```tsx
import { BadgeDisplay } from '@bunyaan/asaas/gamification'

export function UserBadges({ userId }: { userId: string }) {
  return (
    <BadgeDisplay
      userId={userId}
      layout="grid"
      showLocked={true}
    />
  )
}
```

**Props**:

| Prop | Type | Description |
|------|------|-------------|
| `userId` | `string` | User ID |
| `layout` | `'grid' \| 'list' \| 'inline'` | Display layout |
| `showLocked` | `boolean` | Show unearned badges |
| `limit` | `number` | Max badges to show |

### useBadges Hook

```tsx
'use client'
import { useBadges } from '@bunyaan/asaas/gamification'

export function BadgeProgress() {
  const { 
    earned, 
    locked,
    progress,  // Progress toward locked badges
    totalCount,
  } = useBadges()
  
  return (
    <div>
      <p>{earned.length} / {totalCount} badges earned</p>
      
      <h3>Your Badges</h3>
      <div className="grid grid-cols-4 gap-2">
        {earned.map(badge => (
          <BadgeIcon key={badge.id} badge={badge} />
        ))}
      </div>
      
      <h3>In Progress</h3>
      {progress.map(p => (
        <div key={p.badge.id}>
          <span>{p.badge.name}</span>
          <progress value={p.current} max={p.required} />
        </div>
      ))}
    </div>
  )
}
```

## Levels

### Level Configuration

```typescript
asaasPlugin({
  gamification: {
    levels: {
      thresholds: [0, 100, 500, 1500, 5000, 15000],
      names: ['Newcomer', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond'],
    },
  },
})
```

### LevelDisplay Component

```tsx
import { LevelDisplay } from '@bunyaan/asaas/gamification'

export function UserLevel({ userId }: { userId: string }) {
  return (
    <LevelDisplay
      userId={userId}
      showProgress={true}
      showNextLevel={true}
    />
  )
}
```

**Props**:

| Prop | Type | Description |
|------|------|-------------|
| `userId` | `string` | User ID |
| `showProgress` | `boolean` | Show progress bar |
| `showNextLevel` | `boolean` | Show points to next level |
| `variant` | `'badge' \| 'full'` | Display variant |

### useLevel Hook

```tsx
'use client'
import { useLevel } from '@bunyaan/asaas/gamification'

export function LevelProgress() {
  const {
    level,
    levelName,
    currentPoints,
    pointsToNextLevel,
    progressPercent,
    nextLevelName,
  } = useLevel()
  
  return (
    <div>
      <div className="flex items-center gap-2">
        <span className="text-2xl font-bold">Level {level}</span>
        <span className="text-sm">{levelName}</span>
      </div>
      
      <div className="mt-2">
        <div className="h-2 bg-gray-200 rounded">
          <div 
            className="h-2 bg-primary-500 rounded" 
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <p className="text-sm mt-1">
          {pointsToNextLevel} points to {nextLevelName}
        </p>
      </div>
    </div>
  )
}
```

## Leaderboards

### Leaderboard Component

```tsx
import { Leaderboard } from '@bunyaan/asaas/gamification'

export function TopUsers() {
  return (
    <Leaderboard
      type="points"
      period="monthly"
      limit={10}
      showCurrentUser={true}
    />
  )
}
```

**Props**:

| Prop | Type | Description |
|------|------|-------------|
| `type` | `'points' \| 'badges' \| 'level'` | Ranking criteria |
| `period` | `'daily' \| 'weekly' \| 'monthly' \| 'allTime'` | Time period |
| `limit` | `number` | Number of entries |
| `showCurrentUser` | `boolean` | Highlight current user |

### useLeaderboard Hook

```tsx
'use client'
import { useLeaderboard } from '@bunyaan/asaas/gamification'

export function LeaderboardPage() {
  const {
    entries,
    currentUserRank,
    isLoading,
    period,
    setPeriod,
  } = useLeaderboard({ type: 'points' })
  
  return (
    <div>
      <select value={period} onChange={e => setPeriod(e.target.value)}>
        <option value="weekly">This Week</option>
        <option value="monthly">This Month</option>
        <option value="allTime">All Time</option>
      </select>
      
      {currentUserRank && (
        <p>Your rank: #{currentUserRank}</p>
      )}
      
      <ol>
        {entries.map((entry, i) => (
          <li key={entry.userId}>
            #{i + 1} {entry.userName} - {entry.points} pts
          </li>
        ))}
      </ol>
    </div>
  )
}
```

## Activity Tracking

### Track Activity (Server)

```typescript
import { trackActivity } from '@bunyaan/payload-gamifications'

await trackActivity({
  userId: 'user-123',
  action: 'page_view',
  metadata: {
    page: '/products/laptop',
    duration: 45,
  },
})
```

### ActivityFeed Component

```tsx
import { ActivityFeed } from '@bunyaan/asaas/gamification'

export function UserActivity({ userId }: { userId: string }) {
  return (
    <ActivityFeed
      userId={userId}
      limit={20}
      showDates={true}
    />
  )
}
```

## Directory Structure

```
plugins/gamification/src/
├── index.ts                    # Plugin factory
├── collections/
│   ├── UserPoints.ts
│   ├── Badges.ts
│   ├── UserBadges.ts
│   ├── Levels.ts
│   ├── Leaderboards.ts
│   └── Activities.ts
├── components/
│   ├── PointsDisplay.tsx
│   ├── BadgeDisplay.tsx
│   ├── LevelDisplay.tsx
│   ├── Leaderboard.tsx
│   └── ActivityFeed.tsx
├── hooks/
│   ├── usePoints.ts
│   ├── useBadges.ts
│   ├── useLevel.ts
│   ├── useLeaderboard.ts
│   └── useActivity.ts
├── services/
│   ├── points.service.ts
│   ├── badges.service.ts
│   └── activity.service.ts
└── client.ts                   # Client exports
```

---

← [Back to Documentation](../README.md)
