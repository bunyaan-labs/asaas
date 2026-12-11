'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { BadgeIcon } from './BadgeIcon'
import type { BadgeMedia } from '../types'

interface Badge {
  id: string
  name: string
  slug: string
  description?: string
  levelName?: string
  color?: string
  iconType?: 'none' | 'upload' | 'iconClass' | null
  uploadedIcon?: string | BadgeMedia | null
  iconClass?: string | null
  actionType?: string | null
}

interface ProgressItem {
  id: string
  badge: Badge
  activityKey?: string
  currentValue: number
  targetValue: number
  progressPercentage: number
  achieved: boolean
  achievedAt?: string
}

interface GamificationProgressProps {
  userId: string
}

export default function GamificationProgress({ userId }: GamificationProgressProps) {
  const [progress, setProgress] = useState<ProgressItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchData = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/gamification/user/${userId}`, {
        credentials: 'include',
      })
      const data = await res.json()
      if (data.success) {
        setProgress(data.progress || [])
      } else {
        setError(data.error || 'Failed to load gamification data.')
      }
    } catch (err: any) {
      setError(err.message || 'Error loading gamification data.')
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    if (!userId) return
    fetchData()
  }, [userId, fetchData])

  // Refresh data when the user switches back to this tab
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchData()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [fetchData])

  if (loading) {
    return (
      <div className="mt-6 w-full rounded-lg border border-border bg-card p-6">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
          Loading badges...
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="mt-6 w-full rounded-lg border border-destructive/30 bg-destructive/5 p-4">
        <p className="text-sm text-destructive-foreground">
          {/* React JSX escapes string interpolation — HTML in error strings is safe. */}
          {error}
        </p>
      </div>
    )
  }

  if (progress.length === 0) {
    return null // Don't render anything if there's no gamification data
  }

  const achieved = progress.filter((p) => p.achieved)

  // Tier filtering: group unachieved by activityKey + actionType, show only the next tier (lowest targetValue) per group
  const allUnachieved = progress.filter((p) => !p.achieved)
  const activityMap = new Map<string, typeof allUnachieved>()
  for (const item of allUnachieved) {
    const activityKey = item.activityKey || item.badge.slug || 'uncategorized'
    const actionType = item.badge.actionType || 'count'
    const key = `${activityKey}_${actionType}`
    if (!activityMap.has(key)) {
      activityMap.set(key, [])
    }
    activityMap.get(key)!.push(item)
  }

  // For each group, pick only the item with the lowest targetValue (the next tier to reach)
  const inProgress: typeof allUnachieved = []
  activityMap.forEach((items) => {
    items.sort((a, b) => a.targetValue - b.targetValue)
    inProgress.push(items[0])
  })

  return (
    <div className="mt-6 w-full space-y-4">
      {/* Achieved Badges */}
      {achieved.length > 0 && (
        <div className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-card-foreground">
            <span>🏆</span> Badges Earned ({achieved.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {achieved.map((item) => (
              <div
                key={item.id}
                className="group relative flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-all hover:shadow-md"
                style={{
                  borderColor: item.badge.color || 'var(--border)',
                  backgroundColor: item.badge.color ? `${item.badge.color}12` : 'transparent',
                }}
              >
                <BadgeIcon
                  type={
                    item.badge.iconType === 'upload'
                      ? 'media'
                      : item.badge.iconType === 'iconClass'
                        ? 'name'
                        : 'none'
                  }
                  media={item.badge.uploadedIcon}
                  name={item.badge.iconClass}
                  className="w-5 h-5 shrink-0"
                />
                <span className="text-card-foreground">{item.badge.name}</span>
                {item.badge.levelName && (
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider opacity-70"
                    style={{ color: item.badge.color }}
                  >
                    {item.badge.levelName}
                  </span>
                )}

                {/* Tooltip on hover */}
                <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg opacity-0 transition-opacity group-hover:opacity-100 border border-border">
                  <p className="font-medium">{item.badge.description}</p>
                  {item.achievedAt && (
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      Earned {new Date(item.achievedAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* In-Progress Badges */}
      {inProgress.length > 0 && (
        <div className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-card-foreground">
            <span>📈</span> In Progress ({inProgress.length})
          </h3>
          <div className="space-y-3">
            {inProgress.map((item) => (
              <div key={item.id} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BadgeIcon
                      type={
                        item.badge.iconType === 'upload'
                          ? 'media'
                          : item.badge.iconType === 'iconClass'
                            ? 'name'
                            : 'none'
                      }
                      media={item.badge.uploadedIcon}
                      name={item.badge.iconClass}
                      className="w-5 h-5 shrink-0"
                    />
                    <span className="text-xs font-medium text-card-foreground">
                      {item.badge.name}
                    </span>
                    {item.badge.levelName && (
                      <span
                        className="rounded-sm px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                        style={{
                          backgroundColor: item.badge.color
                            ? `${item.badge.color}18`
                            : 'transparent',
                          color: item.badge.color || 'inherit',
                        }}
                      >
                        {item.badge.levelName}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] tabular-nums text-muted-foreground">
                    {item.currentValue}/{item.targetValue}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full transition-all duration-500 ease-out"
                    style={{
                      width: `${item.progressPercentage}%`,
                      backgroundColor: item.badge.color || 'var(--primary)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
