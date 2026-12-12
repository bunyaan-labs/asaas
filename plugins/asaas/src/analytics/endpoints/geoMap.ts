import type { Endpoint, PayloadRequest } from 'payload'
import { feature as topojsonFeature } from 'topojson-client'
import { geoArea } from 'd3-geo'
import { ALPHA2_TO_NUMERIC } from '@/core'

import world50m from '../geoData/world-50m.json' with { type: 'json' }
import hkDistricts from '../geoData/hk-districts.json' with { type: 'json' }
import palestineDistricts from '../geoData/palestine-districts.json' with { type: 'json' }
import syriaGovernorates from '../geoData/syria-governorates.json' with { type: 'json' }
import gbCounties from '../geoData/gb-counties.json' with { type: 'json' }
import maldivesDistricts from '../geoData/maldives-districts.json' with { type: 'json' }
import phProvinces from '../geoData/ph-provinces.json' with { type: 'json' }
import amProvinces from '../geoData/am-provinces.json' with { type: 'json' }
import azProvinces from '../geoData/az-provinces.json' with { type: 'json' }
import usStates from '../geoData/us-states.json' with { type: 'json' }

/**
 * Geometry payloads are immutable for a given `?v=` version and contain public map data
 * only, so they are cached aggressively (browser + intermediary caches). Visitor data lives
 * in `/api/analytics/live-visitors`, which stays `no-store`.
 *
 * Before this, every response was `no-cache, no-store` — the browser re-downloaded the
 * 371 KB world atlas (and up to 418 KB country datasets) on every widget mount.
 */
const GEO_CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=31536000, immutable, stale-while-revalidate=86400',
  'Access-Control-Allow-Origin': '*',
  Vary: 'Accept-Encoding',
} as const


const memoryCache = new Map<string, any>()
let cached50mAtlas: any = null

// Normalizes polygon winding so D3 spherical projections do not invert islands into massive global rectangles
function rewindFeatureWithD3(feature: any) {
  if (!feature?.geometry) return
  const geom = feature.geometry
  if (geom.type === 'Polygon') {
    const area = geoArea({ type: 'Feature', properties: {}, geometry: geom } as any)
    if (area > 2 * Math.PI) {
      geom.coordinates[0] = geom.coordinates[0].slice().reverse()
    }
  } else if (geom.type === 'MultiPolygon') {
    geom.coordinates = geom.coordinates.map((poly: [number, number][][]) => {
      const single = {
        type: 'Feature',
        properties: {},
        geometry: { type: 'Polygon', coordinates: poly },
      }
      const area = geoArea(single as any)
      if (area > 2 * Math.PI) {
        poly[0] = poly[0].slice().reverse()
      }
      return poly
    })
  }
}

async function get50mAtlas(): Promise<any> {
  // The 50m atlas is already bundled (imported at the top of this module) — never fetch it
  // at runtime. The previous implementation made a blocking call to jsdelivr, adding
  // 300–1500 ms of network latency to every uncached fallback request.
  return (world50m as any) ?? null
}

export const geoMapEndpoint: Endpoint = {
  path: '/geo-map',
  method: 'get',
  handler: async (request: PayloadRequest): Promise<Response> => {
    const url = new URL(request.url || '', 'http://localhost')
    const searchParams = url.searchParams
    const isWorld =
      searchParams.get('world') === '1' || searchParams.get('country')?.toUpperCase() === 'WORLD'

    if (isWorld) {
      if ((world50m as any)?.features?.length > 0) {
        return Response.json(world50m, {
          status: 200,
          headers: GEO_CACHE_HEADERS,
        })
      }
    }

    const country = (searchParams.get('country') || '').trim().toUpperCase()

    if (!country || country.length !== 2) {
      return Response.json({ error: 'Invalid country code' }, { status: 400 })
    }

    const lc = country.toLowerCase()

    // Dedicated high-resolution 18 districts dataset for Hong Kong
    if (country === 'HK') {
      if ((hkDistricts as any)?.features?.length > 0) {
        return Response.json(hkDistricts, {
          status: 200,
          headers: GEO_CACHE_HEADERS,
        })
      }
    }

    // Unified Palestine map with historical Palestinian district names
    if (country === 'PS' || country === 'IL') {
      if ((palestineDistricts as any)?.features?.length > 0) {
        return Response.json(palestineDistricts, {
          status: 200,
          headers: GEO_CACHE_HEADERS,
        })
      }
    }

    // Dedicated Syria dataset with unified Quneitra & Golan Heights governorate
    if (country === 'SY') {
      if ((syriaGovernorates as any)?.features?.length > 0) {
        return Response.json(syriaGovernorates, {
          status: 200,
          headers: GEO_CACHE_HEADERS,
        })
      }
    }

    // Dedicated high-resolution UK counties & council areas dataset (England, Scotland, Wales, NI)
    if (country === 'GB') {
      if ((gbCounties as any)?.features?.length > 0) {
        return Response.json(gbCounties, {
          status: 200,
          headers: GEO_CACHE_HEADERS,
        })
      }
    }

    // Dedicated high-resolution 21 districts/atolls dataset for Maldives
    if (country === 'MV') {
      if ((maldivesDistricts as any)?.features?.length > 0) {
        return Response.json(maldivesDistricts, {
          status: 200,
          headers: GEO_CACHE_HEADERS,
        })
      }
    }

    // Dedicated high-resolution provinces & administrative regions dataset for Philippines
    if (country === 'PH') {
      if ((phProvinces as any)?.features?.length > 0) {
        return Response.json(phProvinces, {
          status: 200,
          headers: GEO_CACHE_HEADERS,
        })
      }
    }

    // Dedicated high-resolution provinces dataset for Armenia
    if (country === 'AM') {
      if ((amProvinces as any)?.features?.length > 0) {
        return Response.json(amProvinces, {
          status: 200,
          headers: GEO_CACHE_HEADERS,
        })
      }
    }

    // Dedicated high-resolution districts/regions dataset for Azerbaijan
    if (country === 'AZ') {
      if ((azProvinces as any)?.features?.length > 0) {
        return Response.json(azProvinces, {
          status: 200,
          headers: GEO_CACHE_HEADERS,
        })
      }
    }

    // Dedicated high-resolution 50 states + DC dataset for United States with Alaska & Hawaii insets
    if (country === 'US') {
      if ((usStates as any)?.features?.length > 0) {
        return Response.json(usStates, {
          status: 200,
          headers: GEO_CACHE_HEADERS,
        })
      }
    }

    // Check in-memory cache
    if (memoryCache.has(country)) {
      return Response.json(memoryCache.get(country), {
        status: 200,
        headers: GEO_CACHE_HEADERS,
      })
    }

    // 1. Try fetching detailed admin-1 TopoJSON from CDN
    const urls = [
      `https://cdn.jsdelivr.net/gh/highcharts/map-collection-dist@master/countries/${lc}/${lc}-all.topo.json`,
      `https://code.highcharts.com/mapdata/countries/${lc}/${lc}-all.topo.json`,
    ]

    for (const url of urls) {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(2500) })
        if (res.ok) {
          const data = await res.json()
          if (data?.objects && Object.keys(data.objects).length > 0) {
            const objectKey = Object.keys(data.objects)[0]
            const fc = topojsonFeature(data, data.objects[objectKey]) as any
            if (fc?.features?.length > 0) {
              // Exclude Taiwan from China map so Taiwan is rendered as its own independent country drilldown
              if (country === 'CN') {
                fc.features = fc.features.filter(
                  (f: any) =>
                    f.properties?.name !== 'Taiwan' &&
                    f.properties?.['hc-key'] !== 'cn-tw' &&
                    f.properties?.['iso-a2'] !== 'TW',
                )
              }
              if (country === 'SY') {
                fc.features.forEach((f: any) => {
                  if (f.properties?.name === 'Quneitra') {
                    f.properties.name = 'Quneitra & Golan Heights'
                    f.properties.nameAr = 'القنيطرة وهضبة الجولان السوري'
                  } else if (f.properties?.name === 'UNDOF') {
                    f.properties.name = 'Golan Zone'
                    f.properties.nameAr = 'منطقة الجولان'
                  }
                })
              }
              if (country === 'US') {
                for (const f of fc.features) {
                  if (f.properties?.name === 'Alaska') f.properties.nameAr = 'ألاسكا'
                  if (f.properties?.name === 'Hawaii') f.properties.nameAr = 'هاواي'
                  if (f.properties?.name === 'California') f.properties.nameAr = 'كاليفورنيا'
                  if (f.properties?.name === 'Texas') f.properties.nameAr = 'تكساس'
                  if (f.properties?.name === 'New York') f.properties.nameAr = 'نيويورك'
                  if (f.properties?.name === 'Florida') f.properties.nameAr = 'فلوريدا'
                }
              }
              fc.features.forEach(rewindFeatureWithD3)
              memoryCache.set(country, fc)
              return Response.json(fc, {
                status: 200,
                headers: GEO_CACHE_HEADERS,
              })
            }
          }
        }
      } catch {
        // Continue to next fallback
      }
    }

    // 2. Fallback: Extract country polygon directly from world-atlas 50m
    const atlas = await get50mAtlas()
    if (atlas?.objects?.countries?.geometries) {
      const numId = (ALPHA2_TO_NUMERIC as any)[country]
      const geom = atlas.objects.countries.geometries.find(
        (g: any) => String(g.id).padStart(3, '0') === numId,
      )

      if (geom) {
        const fallbackTopo = {
          type: 'Topology',
          arcs: atlas.arcs,
          transform: atlas.transform,
          objects: {
            default: {
              type: 'GeometryCollection',
              geometries: [
                {
                  ...geom,
                  properties: {
                    ...geom.properties,
                    name: geom.properties?.name || country,
                  },
                },
              ],
            },
          },
        }
        const fc = topojsonFeature(fallbackTopo as any, fallbackTopo.objects.default as any) as any
        if (fc?.features?.length > 0) {
          fc.features.forEach(rewindFeatureWithD3)
          memoryCache.set(country, fc)
          return Response.json(fc, {
            status: 200,
            headers: GEO_CACHE_HEADERS,
          })
        }
      }
    }

    return Response.json({ error: 'Map not found for country' }, { status: 404 })
  },
}
