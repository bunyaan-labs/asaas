'use client'

import React, { useState } from 'react'
import { Globe as GlobeIcon } from 'lucide-react'
import { getCountryByCode, cn } from '@/core'

export interface CountryFlagProps {
  /** ISO-2 country code (e.g. 'gb', 'sa', 'us'), slug ('united_kingdom'), or name */
  flagCode?: string | null
  alt?: string
  className?: string
  width?: number
  height?: number
  /** Optional custom SVG or image URL to use as primary source */
  iconUrl?: string | null
}

/**
 * CountryFlag Component — Renders a crisp SVG country flag with automatic fallbacks.
 *
 * Source resolution hierarchy:
 * 1. Explicit `iconUrl` prop (if provided)
 * 2. R2 SVG flag if NEXT_PUBLIC_R2_SERVER_URL is configured (`{R2}/icons/countries/{code}.svg`)
 * 3. FlagCDN SVG vector flag (`https://flagcdn.com/{code}.svg`)
 * 4. FlagCDN PNG raster image (`https://flagcdn.com/w40/{code}.png`)
 * 5. Globe icon fallback
 */
export const CountryFlag: React.FC<CountryFlagProps> = ({
  flagCode,
  alt = 'Flag',
  className,
  width = 20,
  height = 14,
  iconUrl,
}) => {
  const [srcIndex, setSrcIndex] = useState(0)

  if (!flagCode && !iconUrl) {
    return (
      <div
        className={cn(
          'inline-flex items-center justify-center rounded-xs bg-muted text-muted-foreground',
          className,
        )}
        style={{ width, height }}
      >
        <GlobeIcon className="size-3 opacity-60" />
      </div>
    )
  }

  // Resolve ISO-2 flag code from slug or 2-letter code via Countries static dataset
  const clean = (flagCode || '').trim().toLowerCase().replace(/\s+/g, '_')
  const matchedCountry = clean ? getCountryByCode(clean) : undefined
  const code = (matchedCountry?.flagCode || (clean.length === 2 ? clean : '')).toLowerCase()

  const r2Base = process.env.NEXT_PUBLIC_R2_SERVER_URL

  const sources: string[] = []
  if (iconUrl) {
    sources.push(iconUrl)
  }
  if (r2Base && code) {
    sources.push(`${r2Base}/icons/countries/${code}.svg`)
  }
  if (code && code.length === 2) {
    sources.push(`https://flagcdn.com/${code}.svg`)
    sources.push(`https://flagcdn.com/w40/${code}.png`)
  }

  if (sources.length === 0 || srcIndex >= sources.length) {
    return (
      <div
        className={cn(
          'inline-flex items-center justify-center rounded-xs bg-muted text-muted-foreground',
          className,
        )}
        style={{ width, height }}
      >
        <GlobeIcon className="size-3 opacity-60" />
      </div>
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={sources[srcIndex]}
      alt={alt}
      width={width}
      height={height}
      className={cn(
        'inline-block shrink-0 rounded-xs object-cover shadow-2xs border border-border/40',
        className,
      )}
      style={{ width, height: 'auto', aspectRatio: '4/3' }}
      loading="lazy"
      onError={() => setSrcIndex((prev) => prev + 1)}
    />
  )
}

export default CountryFlag

