'use client'

import React, { memo, useCallback, useEffect, useMemo, useState } from 'react'
import {
  ComposableMap,
  Geographies,
  Geography,
  Marker,
  ZoomableGroup } from 'react-simple-maps'
import {
  Plus,
  Minus,
  RotateCcw,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { getCountryCenterAndZoom, resolveAlpha2Code } from '@/core'
import { resolveLocationCoordinates } from '../../geoData/cityCoordinates'
import { codeToFlagEmoji, getCountryNameFromCode } from '@/core'
import type { LiveSession } from './drivers/types'

const GEO_WORLD_URL = '/api/geo-map?world=1&v=13'

const MICRO_STATE_HOTSPOTS = [
  { code: 'HK', name: 'Hong Kong', coordinates: [114.1694, 22.3193] as [number, number] },
  { code: 'MO', name: 'Macau', coordinates: [113.5439, 22.1987] as [number, number] },
  { code: 'SG', name: 'Singapore', coordinates: [103.8198, 1.3521] as [number, number] },
  { code: 'BH', name: 'Bahrain', coordinates: [50.5577, 26.0667] as [number, number] },
  { code: 'QA', name: 'Qatar', coordinates: [51.1839, 25.3548] as [number, number] },
  { code: 'MT', name: 'Malta', coordinates: [14.3754, 35.9375] as [number, number] },
  { code: 'LU', name: 'Luxembourg', coordinates: [6.1296, 49.8153] as [number, number] },
  { code: 'CY', name: 'Cyprus', coordinates: [33.4299, 35.1264] as [number, number] },
  { code: 'MV', name: 'Maldives', coordinates: [73.2207, 3.2028] as [number, number] },
  { code: 'MU', name: 'Mauritius', coordinates: [57.5522, -20.3484] as [number, number] },
  { code: 'BB', name: 'Barbados', coordinates: [-59.5432, 13.1939] as [number, number] },
]

const sphericalRingArea = (ring: [number, number][]): number => {
  if (!ring || ring.length < 3) return 0
  let total = 0
  for (let i = 0; i < ring.length - 1; i++) {
    const p1 = ring[i]
    const p2 = ring[i + 1]
    const lambda1 = (p1[0] * Math.PI) / 180
    const phi1 = (p1[1] * Math.PI) / 180
    const lambda2 = (p2[0] * Math.PI) / 180
    const phi2 = (p2[1] * Math.PI) / 180
    total += (lambda2 - lambda1) * (2 + Math.sin(phi1) + Math.sin(phi2))
  }
  return total
}

const rewindGeometry = (geometry: any): any => {
  if (!geometry) return geometry
  if (geometry.type === 'Polygon') {
    return {
      ...geometry,
      coordinates: geometry.coordinates.map((ring: [number, number][], i: number) => {
        const area = sphericalRingArea(ring)
        if (i === 0 && area < 0) return ring.slice().reverse()
        if (i > 0 && area > 0) return ring.slice().reverse()
        return ring
      }),
    }
  }
  if (geometry.type === 'MultiPolygon') {
    return {
      ...geometry,
      coordinates: geometry.coordinates.map((poly: [number, number][][]) => {
        return poly.map((ring: [number, number][], i: number) => {
          const area = sphericalRingArea(ring)
          if (i === 0 && area < 0) return ring.slice().reverse()
          if (i > 0 && area > 0) return ring.slice().reverse()
          return ring
        })
      }),
    }
  }
  return geometry
}

const normalizeSubRegionKey = (str?: string): string => {
  if (!str) return ''
  return String(str)
    .toLowerCase()
    .replace(/^(al|ar|ash|an|ad|at|az|as|el)\s+/i, '')
    .replace(/\s+(province|region|governorate|district|state|mantaqah|muhafazah|area|county)$/i, '')
    .replace(/[^a-z0-9]/g, '')
    .trim()
}

export const TRAFFIC_LEVEL_COLORS: Record<number, string> = {
  0: 'var(--theme-elevation-150, #e2e8f0)', // No traffic (neutral grey)
  1: '#6ee7b7', // Level 1: Light Mint Green (Emerald 300)
  2: '#34d399', // Level 2: Soft Emerald (Emerald 400)
  3: '#10b981', // Level 3: Vibrant Emerald (Emerald 500)
  4: '#059669', // Level 4: Medium-Dark Emerald (Emerald 600)
  5: '#047857', // Level 5: Deep Forest Emerald (Emerald 700)
}

export const computeTrafficLevels = (countsMap: Record<string, number>): Map<string, number> => {
  const levelMap = new Map<string, number>()
  const entries: { key: string; count: number }[] = []

  for (const [key, count] of Object.entries(countsMap)) {
    if (count > 0 && key && key !== 'ZZ' && key !== 'UNKNOWN') {
      entries.push({ key: key.toUpperCase(), count })
    }
  }

  if (entries.length === 0) return levelMap

  // Sort descending by count
  entries.sort((a, b) => b.count - a.count)

  // Get unique count values sorted descending
  const uniqueCounts = Array.from(new Set(entries.map((e) => e.count))).sort((a, b) => b - a)
  const numSources = entries.length

  // Case 1: All active sources have identical traffic -> all Level 5
  if (uniqueCounts.length === 1) {
    for (const e of entries) {
      levelMap.set(e.key, 5)
    }
    return levelMap
  }

  // Case 2: Less than 5 sources or less than 5 unique count values:
  // Rank unique counts from Level 5 downwards (highest count -> Level 5, 2nd -> Level 4, 3rd -> Level 3, etc.)
  if (numSources < 5 || uniqueCounts.length < 5) {
    const countToLevel = new Map<number, number>()
    uniqueCounts.forEach((c, idx) => {
      const level = Math.max(1, 5 - idx)
      countToLevel.set(c, level)
    })
    for (const e of entries) {
      levelMap.set(e.key, countToLevel.get(e.count) || 1)
    }
    return levelMap
  }

  // Case 3: 5 or more sources with 5 or more unique counts:
  // Split into 5 equal quantile buckets (Levels 5, 4, 3, 2, 1)
  const countToLevel = new Map<number, number>()
  const binSize = uniqueCounts.length / 5
  uniqueCounts.forEach((c, idx) => {
    const bin = Math.min(4, Math.floor(idx / binSize)) // 0, 1, 2, 3, 4
    const level = 5 - bin // 5, 4, 3, 2, 1
    countToLevel.set(c, level)
  })

  for (const e of entries) {
    levelMap.set(e.key, countToLevel.get(e.count) || 1)
  }

  return levelMap
}

type Props = {
  byCountry: Record<string, number>
  totalActive: number
  selectedCountry?: string | null
  recentVisitors?: LiveSession[]
  onSelectCountry?: (code: string | null) => void
  onSelectCity?: (city: string | null) => void
  locale?: 'en' | 'ar'
}

type TooltipState = {
  visible: boolean
  x: number
  y: number
  code: string
  name: string
  subRegion?: string
  flag?: string
  active: number
  pct: number
  level?: number
  topPath?: string
  isCityMarker?: boolean
}

type PositionState = {
  coordinates: [number, number]
  zoom: number
}

type CityMarker = {
  key: string
  cityName: string
  regionName?: string
  countryCode: string
  countryName: string
  coordinates: [number, number]
  activeCount: number
  topPath?: string
  flag?: string
}

export const WorldMap: React.FC<Props> = memo(
  ({
    byCountry,
    totalActive,
    selectedCountry = null,
    recentVisitors = [],
    onSelectCountry,
    onSelectCity,
    locale = 'en',
  }) => {
    const [position, setPosition] = useState<PositionState>({
      coordinates: [0, 15],
      zoom: 1,
    })
    const [mapKey, setMapKey] = useState(0)

    const [tooltip, setTooltip] = useState<TooltipState>({
      visible: false,
      x: 0,
      y: 0,
      code: '',
      name: '',
      active: 0,
      pct: 0,
    })

    const isDrilldown = Boolean(selectedCountry)

    // Compute regional / province / state active visitor counts from active sessions
    const regionActiveMap = useMemo(() => {
      const counts: Record<string, number> = {}
      for (const v of recentVisitors) {
        if (selectedCountry && v.countryCode?.toUpperCase() !== selectedCountry.toUpperCase()) {
          continue
        }
        const keysForVisitor = new Set<string>()
        if (v.region) {
          const reg = v.region.toLowerCase().trim()
          if (reg) keysForVisitor.add(reg)
          const normReg = normalizeSubRegionKey(v.region)
          if (normReg) keysForVisitor.add(normReg)
        }
        if (v.city) {
          const city = v.city.toLowerCase().trim()
          if (city) keysForVisitor.add(city)
          const normCity = normalizeSubRegionKey(v.city)
          if (normCity) keysForVisitor.add(normCity)
        }
        for (const k of keysForVisitor) {
          counts[k] = (counts[k] || 0) + 1
        }
      }
      return counts
    }, [recentVisitors, selectedCountry])

    const getProvinceActiveCount = useCallback(
      (geo: any): number => {
        if (!geo) return 0
        const props = geo.properties || {}
        const candidates = [
          props.name,
          props['woe-name'],
          props['alt-name'],
          props['postal-code'],
          props['hc-a2'],
          props['hc-key'],
          props.hasc,
          geo.id,
        ]
        for (const c of candidates) {
          if (!c) continue
          const s = String(c).toLowerCase().trim()
          if (regionActiveMap[s]) return regionActiveMap[s]
          const norm = normalizeSubRegionKey(s)
          if (norm && regionActiveMap[norm]) return regionActiveMap[norm]
        }
        return 0
      },
      [regionActiveMap],
    )

    // Compute active city GPS radar markers directly on the map
    const activeCityMarkers = useMemo(() => {
      const map: Record<string, CityMarker> = {}

      for (const v of recentVisitors) {
        if (selectedCountry && v.countryCode?.toUpperCase() !== selectedCountry.toUpperCase()) {
          continue
        }

        const coords = resolveLocationCoordinates(v.city, v.region, v.countryCode)
        if (!coords) continue

        const key = `${v.countryCode}-${v.city || v.region || 'loc'}`
        if (!map[key]) {
          map[key] = {
            key,
            cityName: v.city || v.region || 'Unknown City',
            regionName: v.region,
            countryCode: v.countryCode,
            countryName: v.countryName || getCountryNameFromCode(v.countryCode, locale),
            coordinates: coords,
            activeCount: 0,
            topPath: v.currentPath,
            flag: codeToFlagEmoji(v.countryCode),
          }
        }
        map[key].activeCount += 1
      }

      return Object.values(map)
    }, [recentVisitors, selectedCountry, locale])

    // Compute country-specific Admin-1 TopoJSON URL via local proxy with 50m world-atlas fallback
    const countryGeoUrl = useMemo(() => {
      if (!selectedCountry) return GEO_WORLD_URL
      const code = selectedCountry.toLowerCase()
      return `/api/geo-map?country=${code}&v=18`
    }, [selectedCountry])

    // Center and Zoom settings when selectedCountry changes (auto-fits full viewport)
    const countryCenterZoom = useMemo(() => {
      if (!selectedCountry) {
        return { coordinates: [0, 15] as [number, number], scale: 175 }
      }
      const target = getCountryCenterAndZoom(selectedCountry)
      return {
        coordinates: target.coordinates,
        scale: target.scale || 1000,
      }
    }, [selectedCountry])

    useEffect(() => {
      if (selectedCountry) {
        const target = getCountryCenterAndZoom(selectedCountry)
        setPosition({ coordinates: target.coordinates, zoom: 1 })
        setMapKey((k) => k + 1)
      } else {
        setPosition({ coordinates: [0, 15], zoom: 1 })
        setMapKey((k) => k + 1)
      }
    }, [selectedCountry])

    const beaconScale = useMemo(() => {
      const z = Math.max(0.5, position.zoom || 1)
      return (1 + 0.18 * Math.log2(Math.max(1, z))) / z
    }, [position.zoom])

    const handleZoomIn = () => {
      setPosition((pos) => ({ ...pos, zoom: Math.min(pos.zoom * 1.35, 24) }))
    }

    const handleZoomOut = () => {
      setPosition((pos) => ({ ...pos, zoom: Math.max(pos.zoom / 1.35, selectedCountry ? 0.5 : 1) }))
    }

    const getPanDeltas = useCallback(() => {
      const scale = countryCenterZoom.scale || 175
      const scaleRatio = Math.max(1, scale / 175)
      const currentZoom = position.zoom || 1
      const deltaLon = 25 / scaleRatio / currentZoom
      const deltaLat = 20 / scaleRatio / currentZoom
      return { deltaLon, deltaLat }
    }, [countryCenterZoom.scale, position.zoom])

    const handlePanUp = () => {
      const { deltaLat } = getPanDeltas()
      setPosition((pos) => ({
        ...pos,
        coordinates: [pos.coordinates[0], Math.min(pos.coordinates[1] + deltaLat, 85)],
      }))
    }

    const handlePanDown = () => {
      const { deltaLat } = getPanDeltas()
      setPosition((pos) => ({
        ...pos,
        coordinates: [pos.coordinates[0], Math.max(pos.coordinates[1] - deltaLat, -85)],
      }))
    }

    const handlePanLeft = () => {
      const { deltaLon } = getPanDeltas()
      setPosition((pos) => ({
        ...pos,
        coordinates: [Math.max(pos.coordinates[0] - deltaLon, -180), pos.coordinates[1]],
      }))
    }

    const handlePanRight = () => {
      const { deltaLon } = getPanDeltas()
      setPosition((pos) => ({
        ...pos,
        coordinates: [Math.min(pos.coordinates[0] + deltaLon, 180), pos.coordinates[1]],
      }))
    }

    const handleReset = () => {
      if (selectedCountry) {
        const target = getCountryCenterAndZoom(selectedCountry)
        onSelectCity?.(null)
        setPosition({ coordinates: target.coordinates, zoom: 1 })
        setMapKey((k) => k + 1)
      } else {
        onSelectCountry?.(null)
        onSelectCity?.(null)
        setPosition({ coordinates: [0, 15], zoom: 1 })
        setMapKey((k) => k + 1)
      }
    }

    const handleMoveEnd = (pos: PositionState) => {
      setPosition(pos)
    }

    const countryLevelMap = useMemo(() => {
      return computeTrafficLevels(byCountry)
    }, [byCountry])

    const regionLevelMap = useMemo(() => {
      return computeTrafficLevels(regionActiveMap)
    }, [regionActiveMap])

    const handleMouseEnterCountry = (e: React.MouseEvent<SVGPathElement>, geo: any) => {
      const code = resolveAlpha2Code(geo)
      const isValidCode = Boolean(code && code !== 'ZZ' && code !== 'UNKNOWN')
      const active = isValidCode ? byCountry[code] || 0 : 0
      const pct = totalActive > 0 ? Math.round((active / totalActive) * 100) : 0
      const name = isValidCode
        ? getCountryNameFromCode(code, locale) || geo.properties?.name || code
        : geo.properties?.name || ''
      const flag = isValidCode ? codeToFlagEmoji(code) : undefined
      const level =
        isValidCode && active > 0 ? countryLevelMap.get(code.toUpperCase()) || 1 : undefined

      const rect = e.currentTarget.getBoundingClientRect()
      const container = e.currentTarget.closest('.live-visitors__map-container')
      const containerRect = container?.getBoundingClientRect() || { left: 0, top: 0 }

      setTooltip({
        visible: true,
        x: rect.left + rect.width / 2 - containerRect.left,
        y: rect.top - containerRect.top - 8,
        code: isValidCode ? code : '',
        name: name || (locale === 'ar' ? 'منطقة غير محددة' : 'Unspecified region'),
        flag,
        active,
        pct,
        level,
        isCityMarker: false,
      })
    }

    const handleMouseEnterProvince = (e: React.MouseEvent<SVGPathElement>, geo: any) => {
      const name =
        locale === 'ar' && geo.properties?.nameAr
          ? geo.properties.nameAr
          : geo.properties?.name ||
            geo.properties?.['woe-name'] ||
            geo.properties?.['alt-name'] ||
            geo.properties?.hasc ||
            geo.id ||
            ''
      const code =
        geo.properties?.['postal-code'] || geo.properties?.['hc-a2'] || geo.properties?.hasc || ''
      const active = getProvinceActiveCount(geo)
      const countryTotal = selectedCountry ? byCountry[selectedCountry.toUpperCase()] || 0 : 0
      const pct = countryTotal > 0 ? Math.round((active / countryTotal) * 100) : 0

      let level: number | undefined
      if (active > 0) {
        const candidates = [
          name,
          code,
          geo.properties?.['woe-name'],
          geo.properties?.['alt-name'],
          geo.properties?.hasc,
          geo.id,
        ]
        for (const c of candidates) {
          if (!c) continue
          const s = String(c).toUpperCase().trim()
          if (regionLevelMap.has(s)) {
            level = regionLevelMap.get(s)
            break
          }
          const norm = normalizeSubRegionKey(s).toUpperCase()
          if (norm && regionLevelMap.has(norm)) {
            level = regionLevelMap.get(norm)
            break
          }
        }
        if (!level) level = 1
      }

      const rect = e.currentTarget.getBoundingClientRect()
      const container = e.currentTarget.closest('.live-visitors__map-container')
      const containerRect = container?.getBoundingClientRect() || { left: 0, top: 0 }

      setTooltip({
        visible: true,
        x: rect.left + rect.width / 2 - containerRect.left,
        y: rect.top - containerRect.top - 8,
        code: code || selectedCountry || '',
        name: String(name),
        subRegion: code || undefined,
        flag: selectedCountry ? codeToFlagEmoji(selectedCountry) : undefined,
        active,
        pct,
        level,
        isCityMarker: false,
      })
    }

    const handleMouseEnterMarker = (e: React.MouseEvent<SVGElement>, marker: CityMarker) => {
      const rect = e.currentTarget.getBoundingClientRect()
      const container = e.currentTarget.closest('.live-visitors__map-container')
      const containerRect = container?.getBoundingClientRect() || { left: 0, top: 0 }

      setTooltip({
        visible: true,
        x: rect.left + rect.width / 2 - containerRect.left,
        y: rect.top - containerRect.top - 10,
        code: marker.countryCode,
        name: marker.regionName ? `${marker.cityName}, ${marker.regionName}` : marker.cityName,
        subRegion: marker.regionName,
        flag: marker.flag,
        active: marker.activeCount,
        pct: totalActive > 0 ? Math.round((marker.activeCount / totalActive) * 100) : 0,
        topPath: marker.topPath,
        isCityMarker: true,
      })
    }

    const handleMouseLeave = () => {
      setTooltip((prev) => ({ ...prev, visible: false }))
    }

    const getCountryColor = useCallback(
      (code: string) => {
        if (!code || code === 'ZZ' || code === 'UNKNOWN') return TRAFFIC_LEVEL_COLORS[0]
        const active = byCountry[code.toUpperCase()] || 0
        if (active === 0) return TRAFFIC_LEVEL_COLORS[0]
        const level = countryLevelMap.get(code.toUpperCase()) || 1
        return TRAFFIC_LEVEL_COLORS[level] || TRAFFIC_LEVEL_COLORS[1]
      },
      [byCountry, countryLevelMap],
    )

    const getRegionColor = useCallback(
      (active: number, geo?: any) => {
        if (active === 0) return TRAFFIC_LEVEL_COLORS[0]
        if (!geo) {
          const uniqueCounts = Array.from(
            new Set(Object.values(regionActiveMap).filter((v) => v > 0)),
          ).sort((a, b) => b - a)
          if (uniqueCounts.length <= 1) return TRAFFIC_LEVEL_COLORS[5]
          const idx = uniqueCounts.indexOf(active)
          if (idx === 0) return TRAFFIC_LEVEL_COLORS[5]
          if (uniqueCounts.length < 5) return TRAFFIC_LEVEL_COLORS[Math.max(1, 5 - idx)]
          const binSize = uniqueCounts.length / 5
          const bin = Math.min(4, Math.floor(idx / binSize))
          return TRAFFIC_LEVEL_COLORS[5 - bin]
        }
        const candidates = [
          geo.properties?.name,
          geo.properties?.['woe-name'],
          geo.properties?.['alt-name'],
          geo.properties?.['postal-code'],
          geo.properties?.['hc-a2'],
          geo.properties?.['hc-key'],
          geo.properties?.hasc,
          geo.id,
        ]
        for (const c of candidates) {
          if (!c) continue
          const s = String(c).toUpperCase().trim()
          if (regionLevelMap.has(s)) {
            const level = regionLevelMap.get(s)!
            return TRAFFIC_LEVEL_COLORS[level]
          }
          const norm = normalizeSubRegionKey(s).toUpperCase()
          if (norm && regionLevelMap.has(norm)) {
            const level = regionLevelMap.get(norm)!
            return TRAFFIC_LEVEL_COLORS[level]
          }
        }
        return TRAFFIC_LEVEL_COLORS[3]
      },
      [regionActiveMap, regionLevelMap],
    )

    return (
      <div className="live-visitors__map-container">
        {/* Floating Interactive Tooltip */}
        {tooltip.visible && (
          <div
            className="live-visitors__tooltip"
            style={{
              left: `${tooltip.x}px`,
              top: `${tooltip.y}px`,
            }}
          >
            <div className="live-visitors__tooltip-header">
              <span className="live-visitors__tooltip-flag">{tooltip.flag || '🌐'}</span>
              <span className="live-visitors__tooltip-name">{tooltip.name}</span>
              {tooltip.code && <span className="live-visitors__tooltip-code">{tooltip.code}</span>}
            </div>
            <div className="live-visitors__tooltip-body">
              <span
                className={`live-visitors__tooltip-badge ${
                  tooltip.active > 0 ? 'is-active' : 'is-idle'
                }`}
              >
                {tooltip.active > 0 ? (
                  <>
                    <span className="live-visitors__pulse-dot" />
                    <strong>{tooltip.active}</strong> {locale === 'ar' ? 'زائر نشط' : 'active'}{' '}
                    {tooltip.pct > 0 && `(${tooltip.pct}%)`}
                    {tooltip.level && (
                      <span className="live-visitors__tooltip-level">
                        {locale === 'ar' ? `مستوى ${tooltip.level}` : `Level ${tooltip.level}`}
                      </span>
                    )}
                  </>
                ) : (
                  <span>{locale === 'ar' ? 'لا يوجد زوار حالياً' : '0 active visitors'}</span>
                )}
              </span>

              {tooltip.topPath && (
                <div className="live-visitors__tooltip-path" title={tooltip.topPath}>
                  <span>{tooltip.topPath}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Floating Compass / Pan Navigation Controls & Zoom Pad */}
        <div className="live-visitors__map-controls">
          <div className="live-visitors__dpad">
            <button
              type="button"
              onClick={handlePanUp}
              title={locale === 'ar' ? 'تحريك للأعلى' : 'Pan Up'}
              aria-label="Pan Up"
              className="live-visitors__dpad-btn is-up"
            >
              <ChevronUp size={14} />
            </button>
            <button
              type="button"
              onClick={handlePanLeft}
              title={locale === 'ar' ? 'تحريك لليسار' : 'Pan Left'}
              aria-label="Pan Left"
              className="live-visitors__dpad-btn is-left"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              onClick={handleReset}
              title={locale === 'ar' ? 'إعادة ضبط الخريطة' : 'Reset View'}
              aria-label="Reset View"
              className="live-visitors__dpad-btn is-center"
            >
              <RotateCcw size={12} />
            </button>
            <button
              type="button"
              onClick={handlePanRight}
              title={locale === 'ar' ? 'تحريك لليمين' : 'Pan Right'}
              aria-label="Pan Right"
              className="live-visitors__dpad-btn is-right"
            >
              <ChevronRight size={14} />
            </button>
            <button
              type="button"
              onClick={handlePanDown}
              title={locale === 'ar' ? 'تحريك للأسفل' : 'Pan Down'}
              aria-label="Pan Down"
              className="live-visitors__dpad-btn is-down"
            >
              <ChevronDown size={14} />
            </button>
          </div>

          <div className="live-visitors__controls-divider" />

          {/* Zoom In & Zoom Out Buttons */}
          <div className="live-visitors__zoom-buttons">
            <button
              type="button"
              onClick={handleZoomIn}
              title={locale === 'ar' ? 'تكبير' : 'Zoom In'}
              aria-label="Zoom in"
              className="live-visitors__map-btn"
            >
              <Plus size={14} />
            </button>
            <button
              type="button"
              onClick={handleZoomOut}
              title={locale === 'ar' ? 'تصغير' : 'Zoom Out'}
              aria-label="Zoom out"
              className="live-visitors__map-btn"
            >
              <Minus size={14} />
            </button>
          </div>
        </div>

        {/* Map Legend: 5-Level Scale from Light Green (Low) to Deep Dark Green (High) */}
        <div className="live-visitors__map-legend">
          <div className="live-visitors__legend-item">
            <span className="live-visitors__legend-color is-idle" />
            <span>{locale === 'ar' ? 'بدون نشاط' : 'No traffic'}</span>
          </div>
          <div className="live-visitors__legend-item live-visitors__legend-scale">
            <span className="live-visitors__legend-scale-label">
              {locale === 'ar' ? 'أقل' : 'Low'}
            </span>
            <div className="live-visitors__legend-steps">
              <span
                className="live-visitors__legend-step level-1"
                title={locale === 'ar' ? 'المستوى 1 (أدنى نشاط)' : 'Level 1 (Lowest traffic)'}
              />
              <span
                className="live-visitors__legend-step level-2"
                title={locale === 'ar' ? 'المستوى 2' : 'Level 2'}
              />
              <span
                className="live-visitors__legend-step level-3"
                title={locale === 'ar' ? 'المستوى 3' : 'Level 3'}
              />
              <span
                className="live-visitors__legend-step level-4"
                title={locale === 'ar' ? 'المستوى 4' : 'Level 4'}
              />
              <span
                className="live-visitors__legend-step level-5"
                title={locale === 'ar' ? 'المستوى 5 (أعلى نشاط)' : 'Level 5 (Highest traffic)'}
              />
            </div>
            <span className="live-visitors__legend-scale-label">
              {locale === 'ar' ? 'أعلى' : 'High'}
            </span>
          </div>
          {activeCityMarkers.length > 0 && (
            <div className="live-visitors__legend-item">
              <span className="live-visitors__legend-city-dot" />
              <span>{locale === 'ar' ? 'مدن نشطة' : 'Active Cities'}</span>
            </div>
          )}
        </div>

        {/* Interactive SVG Map: Dynamically switches to country-level Admin-1 sub-divisions or global world atlas */}
        {isDrilldown ? (
          /* Country-Specific Province / Governorate / State Admin-1 Drilldown View */
          <ComposableMap
            width={1000}
            height={480}
            projectionConfig={{
              scale: countryCenterZoom.scale,
              center: countryCenterZoom.coordinates,
            }}
            className="live-visitors__map-svg"
          >
            <ZoomableGroup
              key={`country-${selectedCountry}-${mapKey}`}
              zoom={position.zoom}
              center={position.coordinates}
              maxZoom={24}
              minZoom={0.5}
              onMoveEnd={handleMoveEnd}
            >
              <Geographies geography={countryGeoUrl}>
                {({ geographies }: any) =>
                  geographies.map((rawGeo: any) => {
                    const geo = {
                      ...rawGeo,
                      geometry: rewindGeometry(rawGeo.geometry),
                    }
                    const name =
                      locale === 'ar' && geo.properties?.nameAr
                        ? geo.properties.nameAr
                        : geo.properties?.name ||
                          geo.properties?.['woe-name'] ||
                          geo.properties?.['alt-name'] ||
                          geo.properties?.hasc ||
                          geo.id ||
                          ''
                    const code =
                      geo.properties?.['postal-code'] ||
                      geo.properties?.['hc-a2'] ||
                      geo.properties?.hasc ||
                      ''
                    const active = getProvinceActiveCount(geo)
                    const hasTraffic = active > 0
                    const fillColor = getRegionColor(active, geo)

                    return (
                      <Geography
                        key={geo.rsmKey || geo.id || name}
                        geography={geo}
                        onMouseEnter={(e: any) => handleMouseEnterProvince(e, geo)}
                        onMouseLeave={handleMouseLeave}
                        onClick={() => {
                          if (name) {
                            onSelectCity?.(String(name))
                          }
                        }}
                        style={{
                          default: {
                            fill: fillColor,
                            stroke: '#ffffff',
                            strokeWidth: 0.75,
                            vectorEffect: 'non-scaling-stroke',
                            strokeLinejoin: 'round',
                            strokeLinecap: 'round',
                            outline: 'none',
                            transition: 'all 200ms ease',
                            cursor: 'pointer',
                          },
                          hover: {
                            fill: hasTraffic ? '#059669' : 'var(--theme-elevation-300, #94a3b8)',
                            stroke: 'var(--theme-text, #0f172a)',
                            strokeWidth: 1.2,
                            vectorEffect: 'non-scaling-stroke',
                            strokeLinejoin: 'round',
                            strokeLinecap: 'round',
                            outline: 'none',
                            cursor: 'pointer',
                          },
                          pressed: {
                            fill: '#047857',
                            vectorEffect: 'non-scaling-stroke',
                            outline: 'none',
                          },
                        }}
                      />
                    )
                  })
                }
              </Geographies>

              {/* Active City Radar Beacons within this country */}
              {activeCityMarkers.map((marker) => (
                <Marker
                  key={marker.key}
                  coordinates={marker.coordinates}
                  onMouseEnter={(e: any) => handleMouseEnterMarker(e, marker)}
                  onMouseLeave={handleMouseLeave}
                  onClick={() => onSelectCity?.(marker.cityName)}
                >
                  <g
                    className="live-visitors__marker-beacon"
                    transform={`scale(${beaconScale})`}
                    style={{ cursor: 'pointer', pointerEvents: 'all' }}
                  >
                    <circle
                      r={5}
                      fill="#10b981"
                      opacity={0.4}
                      className="live-visitors__beacon-ring"
                    />
                    <circle r={2.5} fill="#10b981" stroke="#ffffff" strokeWidth={1} />
                  </g>
                </Marker>
              ))}
            </ZoomableGroup>
          </ComposableMap>
        ) : (
          /* Global World View */
          <ComposableMap
            width={1000}
            height={480}
            projectionConfig={{
              scale: 175,
              center: [0, 15],
            }}
            className="live-visitors__map-svg"
          >
            <ZoomableGroup
              key={`world-${mapKey}`}
              zoom={position.zoom}
              center={position.coordinates}
              maxZoom={24}
              minZoom={1}
              translateExtent={[
                [-500, -300],
                [1500, 800],
              ]}
              onMoveEnd={handleMoveEnd}
            >
              <Geographies geography={GEO_WORLD_URL}>
                {({ geographies }: any) =>
                  geographies.map((geo: any) => {
                    const code = resolveAlpha2Code(geo)
                    const isValidCode = Boolean(code && code !== 'ZZ' && code !== 'UNKNOWN')
                    const active = isValidCode ? byCountry[code] || 0 : 0
                    const hasTraffic = active > 0
                    const fillColor = getCountryColor(code)
                    const isSelected = selectedCountry === code
                    const isDimmed = selectedCountry && !isSelected

                    const defaultFill = isSelected
                      ? hasTraffic
                        ? '#10b981'
                        : 'var(--theme-elevation-150, #e2e8f0)'
                      : fillColor

                    const defaultStroke = isSelected ? '#10b981' : '#ffffff'
                    const defaultStrokeWidth = isSelected ? 1.5 : 0.75

                    return (
                      <Geography
                        key={geo.rsmKey || geo.id}
                        geography={geo}
                        onMouseEnter={(e: any) => handleMouseEnterCountry(e, geo)}
                        onMouseLeave={handleMouseLeave}
                        onClick={() => {
                          if (isValidCode) {
                            onSelectCountry?.(selectedCountry === code ? null : code)
                          }
                        }}
                        style={{
                          default: {
                            fill: defaultFill,
                            stroke: defaultStroke,
                            strokeWidth: defaultStrokeWidth,
                            vectorEffect: 'non-scaling-stroke',
                            opacity: isDimmed ? 0.35 : 1,
                            outline: 'none',
                            transition: 'all 200ms ease',
                            cursor: isValidCode ? 'pointer' : 'default',
                          },
                          hover: {
                            fill: isSelected
                              ? hasTraffic
                                ? '#059669'
                                : 'var(--theme-elevation-300, #94a3b8)'
                              : hasTraffic
                                ? '#059669'
                                : 'var(--theme-elevation-300, #94a3b8)',
                            stroke: isSelected
                              ? '#047857'
                              : hasTraffic
                                ? '#047857'
                                : 'var(--theme-elevation-600, #475569)',
                            strokeWidth: isSelected ? 1.5 : 1,
                            vectorEffect: 'non-scaling-stroke',
                            opacity: 1,
                            outline: 'none',
                            cursor: isValidCode ? 'pointer' : 'default',
                          },
                          pressed: {
                            fill: '#047857',
                            vectorEffect: 'non-scaling-stroke',
                            outline: 'none',
                          },
                        }}
                      />
                    )
                  })
                }
              </Geographies>

              {/* Micro-State and Territory Hotspots for easy hover and clickability */}
              {MICRO_STATE_HOTSPOTS.map((spot) => {
                const active = byCountry[spot.code] || 0
                const hasTraffic = active > 0
                const countryName = getCountryNameFromCode(spot.code, locale) || spot.name
                const flag = codeToFlagEmoji(spot.code)
                const pct = totalActive > 0 ? Math.round((active / totalActive) * 100) : 0

                return (
                  <Marker
                    key={`hotspot-${spot.code}`}
                    coordinates={spot.coordinates}
                    onMouseEnter={(e: any) => {
                      const rect = e.currentTarget
                        .closest('.live-visitors__map-container')
                        ?.getBoundingClientRect()
                      const x = rect ? e.clientX - rect.left : e.clientX
                      const y = rect ? e.clientY - rect.top : e.clientY
                      setTooltip({
                        visible: true,
                        x,
                        y: y - 8,
                        code: spot.code,
                        name: countryName,
                        active,
                        pct,
                        flag,
                        isCityMarker: false,
                      })
                    }}
                    onMouseLeave={handleMouseLeave}
                    onClick={(e: any) => {
                      e.stopPropagation()
                      onSelectCountry?.(spot.code)
                    }}
                  >
                    <g
                      transform={`scale(${beaconScale})`}
                      style={{ cursor: 'pointer', pointerEvents: 'all' }}
                    >
                      <circle
                        r={5}
                        fill={hasTraffic ? '#10b981' : 'var(--theme-elevation-400, #64748b)'}
                        opacity={hasTraffic ? 0.4 : 0.45}
                        className={hasTraffic ? 'live-visitors__beacon-ring' : undefined}
                      />
                      <circle
                        r={2.5}
                        fill={hasTraffic ? '#10b981' : 'var(--theme-elevation-700, #334155)'}
                        stroke="#ffffff"
                        strokeWidth={1}
                      />
                    </g>
                  </Marker>
                )
              })}

              {/* Active City GPS Beacon Markers on World Map */}
              {activeCityMarkers.map((marker) => (
                <Marker
                  key={marker.key}
                  coordinates={marker.coordinates}
                  onMouseEnter={(e: any) => handleMouseEnterMarker(e, marker)}
                  onMouseLeave={handleMouseLeave}
                  onClick={(e: any) => {
                    e.stopPropagation()
                    if (marker.countryCode) {
                      onSelectCountry?.(marker.countryCode)
                    }
                    if (marker.cityName) {
                      onSelectCity?.(marker.cityName)
                    }
                  }}
                >
                  <g
                    className="live-visitors__marker-beacon"
                    transform={`scale(${beaconScale})`}
                    style={{ cursor: 'pointer', pointerEvents: 'all' }}
                  >
                    <circle
                      r={5}
                      fill="#10b981"
                      opacity={0.4}
                      className="live-visitors__beacon-ring"
                    />
                    <circle r={2.5} fill="#10b981" stroke="#ffffff" strokeWidth={1} />
                  </g>
                </Marker>
              ))}
            </ZoomableGroup>
          </ComposableMap>
        )}
      </div>
    )
  },
)

WorldMap.displayName = 'WorldMap'
