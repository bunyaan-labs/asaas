'use client'

import React, { useMemo } from 'react'
import DOMPurify from 'dompurify'
import { cn } from '@/core'

interface EmbedNode {
  fields: {
    embedType: string
    url?: string
    iframeCode?: string
    googleMapsEmbed?: string
    caption?: string
    aspectRatio?: '16:9' | '4:3' | '1:1' | '9:16' | 'auto'
    maxWidth?: 'full' | 'large' | 'medium' | 'small'
    alignment?: 'left' | 'center' | 'right'
  }
}

const maxWidthClasses = {
  full: 'max-w-full',
  large: 'max-w-[800px]',
  medium: 'max-w-[600px]',
  small: 'max-w-[400px]',
}

const aspectRatioClasses = {
  '16:9': 'aspect-video',
  '4:3': 'aspect-[4/3]',
  '1:1': 'aspect-square',
  '9:16': 'aspect-[9/16]',
  auto: '',
}

const alignmentClasses = {
  left: 'mr-auto',
  center: 'mx-auto',
  right: 'ml-auto',
}

/**
 * Sanitize embed HTML to only allow safe iframe elements.
 * Blocks scripts, event handlers, and dangerous attributes.
 */
function sanitizeEmbedHtml(html: string): string {
  // Configure DOMPurify to only allow iframe elements with safe attributes
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['iframe'],
    ALLOWED_ATTR: [
      'src',
      'width',
      'height',
      'frameborder',
      'allow',
      'allowfullscreen',
      'loading',
      'title',
      'style',
      'class',
      'referrerpolicy',
    ],
    // Block javascript: and data: URLs in src attribute
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i,
  })
}

/**
 * Extracts embed ID and generates embed URL for various platforms
 */
function getEmbedUrl(embedType: string, url?: string): string | null {
  if (!url) return null

  try {
    const urlObj = new URL(url)

    switch (embedType) {
      case 'vimeo': {
        const match = url.match(/vimeo\.com\/(\d+)/)
        return match ? `https://player.vimeo.com/video/${match[1]}` : null
      }

      case 'twitter': {
        // Twitter embeds require their widget script, use publish.twitter.com
        return `https://platform.twitter.com/embed/Tweet.html?url=${encodeURIComponent(url)}`
      }

      case 'instagram': {
        return `${url}embed`
      }

      case 'tiktok': {
        const match = url.match(/tiktok\.com\/@[\w.-]+\/video\/(\d+)/)
        return match ? `https://www.tiktok.com/embed/v2/${match[1]}` : null
      }

      case 'figma': {
        return `https://www.figma.com/embed?embed_host=share&url=${encodeURIComponent(url)}`
      }

      case 'codepen': {
        // Convert codepen.io/user/pen/id to embed URL
        const match = url.match(/codepen\.io\/([^\/]+)\/pen\/([^\/\?]+)/)
        if (match) {
          return `https://codepen.io/${match[1]}/embed/${match[2]}?default-tab=result`
        }
        return null
      }

      case 'codesandbox': {
        const match = url.match(/codesandbox\.io\/(?:s|embed)\/([^\/\?]+)/)
        return match ? `https://codesandbox.io/embed/${match[1]}` : null
      }

      case 'gist': {
        // GitHub Gist - extract gist ID
        const match = url.match(/gist\.github\.com\/[^\/]+\/([a-f0-9]+)/)
        return match ? `https://gist.github.com/${match[1]}.pibb` : null
      }

      case 'google-maps': {
        // If it's already an embed URL, use it directly
        if (url.includes('/embed')) return url

        // Handle maps.app.goo.gl short URLs - these need to be used via iframe with the original URL
        if (url.includes('maps.app.goo.gl') || url.includes('goo.gl/maps')) {
          // Short URLs can't be easily converted, suggest using embed code
          return null
        }

        // Extract coordinates from various URL formats
        // Format: @lat,lng,zoom or !3dlat!4dlng
        const coordMatch =
          url.match(/@(-?\d+\.?\d*),(-?\d+\.?\d*),(\d+\.?\d*)z/) ||
          url.match(/!3d(-?\d+\.?\d*)!4d(-?\d+\.?\d*)/)

        // Extract place ID if present (starts with ChIJ or similar)
        const placeIdMatch =
          url.match(/place_id[=:]([^&\/]+)/) ||
          url.match(/!1s(0x[a-f0-9]+:[a-f0-9]+)/) ||
          url.match(/data=.*!1s(ChIJ[^!]+)/)

        // Extract search query from /place/ URLs
        const placeNameMatch = url.match(/\/place\/([^\/\@]+)/)

        // Extract search query from /search/ URLs
        const searchMatch = url.match(/\/search\/([^\/\@]+)/)

        // Build embed URL based on what we found
        if (placeIdMatch) {
          return `https://www.google.com/maps/embed/v1/place?key=&q=place_id:${encodeURIComponent(placeIdMatch[1])}`
        }

        if (coordMatch) {
          const [, lat, lng, zoom] = coordMatch
          // If we also have a place name, use it for better marker
          if (placeNameMatch) {
            const placeName = decodeURIComponent(placeNameMatch[1].replace(/\+/g, ' '))
            return `https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d${Math.pow(2, 21 - parseFloat(zoom)) * 1000}!2d${lng}!3d${lat}!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s!2s${encodeURIComponent(placeName)}!5e0!3m2!1sen!2s`
          }
          return `https://www.google.com/maps/embed?pb=!1m14!1m12!1m3!1d${Math.pow(2, 21 - parseFloat(zoom)) * 1000}!2d${lng}!3d${lat}!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!5e0!3m2!1sen!2s`
        }

        if (placeNameMatch) {
          const placeName = decodeURIComponent(placeNameMatch[1].replace(/\+/g, ' '))
          return `https://www.google.com/maps/embed/v1/place?key=&q=${encodeURIComponent(placeName)}`
        }

        if (searchMatch) {
          const query = decodeURIComponent(searchMatch[1].replace(/\+/g, ' '))
          return `https://www.google.com/maps/embed/v1/search?key=&q=${encodeURIComponent(query)}`
        }

        // Last resort: try to extract the pb parameter which contains all map data
        const pbMatch = url.match(/[?&]pb=([^&]+)/)
        if (pbMatch) {
          return `https://www.google.com/maps/embed?pb=${pbMatch[1]}`
        }

        // If nothing else works, return null to show error message
        return null
      }

      case 'spotify': {
        // Convert open.spotify.com to embed
        return url.replace('open.spotify.com', 'open.spotify.com/embed')
      }

      case 'soundcloud': {
        return `https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}&color=%23ff5500&auto_play=false&hide_related=false&show_comments=true&show_user=true&show_reposts=false&show_teaser=true&visual=true`
      }

      case 'loom': {
        const match = url.match(/loom\.com\/share\/([a-f0-9]+)/)
        return match ? `https://www.loom.com/embed/${match[1]}` : null
      }

      case 'url':
      default:
        // Auto-detect from URL
        if (url.includes('vimeo.com')) return getEmbedUrl('vimeo', url)
        if (url.includes('twitter.com') || url.includes('x.com')) return getEmbedUrl('twitter', url)
        if (url.includes('instagram.com')) return getEmbedUrl('instagram', url)
        if (url.includes('tiktok.com')) return getEmbedUrl('tiktok', url)
        if (url.includes('figma.com')) return getEmbedUrl('figma', url)
        if (url.includes('codepen.io')) return getEmbedUrl('codepen', url)
        if (url.includes('codesandbox.io')) return getEmbedUrl('codesandbox', url)
        if (url.includes('gist.github.com')) return getEmbedUrl('gist', url)
        if (url.includes('google.com/maps')) return getEmbedUrl('google-maps', url)
        if (url.includes('spotify.com')) return getEmbedUrl('spotify', url)
        if (url.includes('soundcloud.com')) return getEmbedUrl('soundcloud', url)
        if (url.includes('loom.com')) return getEmbedUrl('loom', url)
        // Fallback: return URL as-is for direct iframe embedding
        return url
    }
  } catch {
    return null
  }
}

export const EmbedConverter = ({ node }: { node: EmbedNode }) => {
  const {
    embedType,
    url,
    iframeCode,
    googleMapsEmbed,
    caption,
    aspectRatio = '16:9',
    maxWidth = 'full',
    alignment = 'center',
  } = node.fields

  const embedUrl = useMemo(() => {
    if (embedType === 'iframe' || embedType === 'google-maps') return null
    return getEmbedUrl(embedType, url)
  }, [embedType, url])

  // Custom iframe code
  if (embedType === 'iframe' && iframeCode) {
    const sanitizedHtml = sanitizeEmbedHtml(iframeCode)
    if (!sanitizedHtml.trim()) {
      return (
        <div className="not-prose my-6 p-4 rounded-lg bg-muted/50 text-center text-muted-foreground">
          Invalid embed code. Only iframe elements are allowed.
        </div>
      )
    }
    return (
      <figure
        className={cn('not-prose my-6', maxWidthClasses[maxWidth], alignmentClasses[alignment])}
      >
        <div
          className={cn('w-full overflow-hidden rounded-lg', aspectRatioClasses[aspectRatio])}
          dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
        />
        {caption && (
          <figcaption className="mt-2 text-center text-sm text-muted-foreground">
            {caption}
          </figcaption>
        )}
      </figure>
    )
  }

  // Google Maps embed code
  if (embedType === 'google-maps' && googleMapsEmbed) {
    const sanitizedHtml = sanitizeEmbedHtml(googleMapsEmbed)
    if (!sanitizedHtml.trim()) {
      return (
        <div className="not-prose my-6 p-4 rounded-lg bg-muted/50 text-center text-muted-foreground">
          Invalid Google Maps embed code. Only iframe elements are allowed.
        </div>
      )
    }
    return (
      <figure
        className={cn('not-prose my-6', maxWidthClasses[maxWidth], alignmentClasses[alignment])}
      >
        <div
          className={cn(
            'w-full overflow-hidden rounded-lg [&>iframe]:h-full [&>iframe]:w-full [&>iframe]:border-0',
            aspectRatioClasses[aspectRatio],
          )}
          dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
        />
        {caption && (
          <figcaption className="mt-2 text-center text-sm text-muted-foreground">
            {caption}
          </figcaption>
        )}
      </figure>
    )
  }

  if (!embedUrl) {
    return (
      <div className="not-prose my-6 p-4 rounded-lg bg-muted/50 text-center text-muted-foreground">
        Unable to embed content. Please check the URL.
      </div>
    )
  }

  return (
    <figure
      className={cn('not-prose my-6', maxWidthClasses[maxWidth], alignmentClasses[alignment])}
    >
      <div
        className={cn(
          'w-full overflow-hidden rounded-lg bg-muted',
          aspectRatioClasses[aspectRatio],
        )}
      >
        <iframe
          src={embedUrl}
          className="h-full w-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
          title={caption || 'Embedded content'}
        />
      </div>
      {caption && (
        <figcaption className="mt-2 text-center text-sm text-muted-foreground">
          {caption}
        </figcaption>
      )}
    </figure>
  )
}
