import React from 'react'
import { getTranslation } from '@payloadcms/translations'
import { EntityType, getAccessResults, type WidgetServerProps } from 'payload'
import { formatAdminURL } from 'payload/shared'
import { getGlobalData, getNavGroups, getVisibleEntities } from '@payloadcms/ui/shared'
import { getCollectionsActivityStats } from './service'
import { CollectionsOverviewWidgetClient } from './Widget.client'
import type { SerializedEntity, SerializedNavGroup } from './types'

export const CollectionsOverviewWidget: React.FC<WidgetServerProps> = async (props) => {
  const { req } = props
  const { payload } = req
  const { admin: adminRoute } = payload.config.routes

  const [permissions, visibleEntities, globalData, initialStats] = await Promise.all([
    getAccessResults({ req }),
    getVisibleEntities({ req }),
    getGlobalData(req),
    getCollectionsActivityStats({ payload }),
  ])

  // Fetch last update timestamps for all visible globals in parallel
  const globalsLastUpdatedMap: Record<string, string | null> = {}
  if (visibleEntities?.globals?.length) {
    await Promise.all(
      visibleEntities.globals.map(async (globalSlug) => {
        try {
          const doc = await payload.findGlobal({
            slug: globalSlug as any,
            overrideAccess: true,
            depth: 0,
          })
          if (doc && (doc as any).updatedAt) {
            globalsLastUpdatedMap[globalSlug] = String((doc as any).updatedAt)
          }
        } catch {
          // Ignore if global document hasn't been initialized yet
        }
      }),
    )
  }

  // Ensure media-hub has aggregated stats from all upload collections
  if (!initialStats['media-hub']) {
    const uploadSlugs = payload.config.collections
      .filter((col) => Boolean(col.upload))
      .map((col) => col.slug)

    const mediaHubStats = {
      total: 0,
      last24Hours: { added: 0, updated: 0, deleted: 0 },
      lastWeek: { added: 0, updated: 0, deleted: 0 },
      lastMonth: { added: 0, updated: 0, deleted: 0 },
    }

    for (const slug of uploadSlugs) {
      const s = initialStats[slug]
      if (s) {
        mediaHubStats.total += s.total || 0
        mediaHubStats.last24Hours.added += s.last24Hours.added || 0
        mediaHubStats.last24Hours.updated += s.last24Hours.updated || 0
        mediaHubStats.last24Hours.deleted += s.last24Hours.deleted || 0
        mediaHubStats.lastWeek.added += s.lastWeek.added || 0
        mediaHubStats.lastWeek.updated += s.lastWeek.updated || 0
        mediaHubStats.lastWeek.deleted += s.lastWeek.deleted || 0
        mediaHubStats.lastMonth.added += s.lastMonth.added || 0
        mediaHubStats.lastMonth.updated += s.lastMonth.updated || 0
        mediaHubStats.lastMonth.deleted += s.lastMonth.deleted || 0
      }
    }
    initialStats['media-hub'] = mediaHubStats
  }

  const navGroups = getNavGroups(permissions, visibleEntities, payload.config, req.i18n)

  const serializedGroups: SerializedNavGroup[] = (navGroups || []).map((group) => {
    const entities: SerializedEntity[] = group.entities.map((entity) => {
      let href = ''
      let createHREF: string | undefined = undefined
      let hasCreatePermission = false
      let isLocked = false
      let userEditing: string | null = null
      let lastEditedAt: string | null = null

      const isMediaHub = entity.slug === 'media-hub'
      const isCol =
        entity.type === EntityType.collection ||
        (entity.type as string) === 'collections' ||
        isMediaHub

      if (isMediaHub) {
        href = formatAdminURL({ adminRoute, path: '/globals/media-hub' })
        createHREF = undefined
        hasCreatePermission = false
      } else if (isCol) {
        href = formatAdminURL({ adminRoute, path: `/collections/${entity.slug}` })
        createHREF = formatAdminURL({ adminRoute, path: `/collections/${entity.slug}/create` })
        hasCreatePermission = Boolean(permissions?.collections?.[entity.slug]?.create)
      } else {
        href = formatAdminURL({ adminRoute, path: `/globals/${entity.slug}` })
        const lockItem = globalData?.find((g) => g.slug === entity.slug)
        if (lockItem) {
          const lockDuration = lockItem.lockDuration || 300
          const lastEdited = lockItem.data?._lastEditedAt
            ? new Date(lockItem.data._lastEditedAt).getTime()
            : 0
          const isExpired = lastEdited ? Date.now() > lastEdited + lockDuration * 1000 : true
          isLocked = !isExpired && Boolean(lockItem.data?._isLocked)
          userEditing =
            typeof lockItem.data?._userEditing === 'string'
              ? lockItem.data._userEditing
              : (lockItem.data?._userEditing as any)?.email ||
                (lockItem.data?._userEditing as any)?.name ||
                null
        }
        lastEditedAt = globalsLastUpdatedMap[entity.slug] || lockItem?.data?._lastEditedAt || null
      }

      const labelText = getTranslation(entity.label, req.i18n)

      return {
        slug: entity.slug,
        type: isCol ? 'collections' : 'globals',
        label: typeof labelText === 'string' ? labelText : entity.slug,
        href,
        createHREF,
        hasCreatePermission,
        isLocked,
        userEditing,
        lastEditedAt,
      }
    })

    const groupLabel = getTranslation(group.label, req.i18n)
    return {
      label: typeof groupLabel === 'string' ? groupLabel : String(group.label),
      entities,
    }
  })

  return (
    <CollectionsOverviewWidgetClient navGroups={serializedGroups} initialStats={initialStats} />
  )
}
