import type { StaticImageData } from 'next/image'
import type { ElementType, Ref } from 'react'

export interface MediaType {
  id?: string | number
  alt?: string | null
  url?: string | null
  filename?: string | null
  mimeType?: string | null
  width?: number | null
  height?: number | null
  sizes?: Record<string, { url?: string | null; width?: number | null; height?: number | null; filename?: string | null }> | null
  [key: string]: unknown
}

export interface MediaProps {
  alt?: string
  className?: string
  fill?: boolean
  htmlElement?: ElementType | null
  pictureClassName?: string
  imgClassName?: string
  onClick?: () => void
  onLoad?: () => void
  loading?: 'lazy' | 'eager'
  priority?: boolean
  ref?: Ref<HTMLImageElement | HTMLVideoElement | null>
  src?: MediaType | string | number | null
  size?: string
  imageData?: StaticImageData
  videoClassName?: string
  muted?: boolean
  loop?: boolean
  playsInline?: boolean
  autoPlay?: boolean
  width?: number
  height?: number
}
