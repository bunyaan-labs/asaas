import type { MediaValue } from './resolveUrl'

export function resolveMediaAlt(v: MediaValue | string | null | undefined): string {
  if (!v || typeof v === 'string') return ''
  return v.alt || v.filename || ''
}
