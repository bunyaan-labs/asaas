'use client'

import React from 'react'
import Link from 'next/link'
import { MediaRenderer } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { extractTitleForLocale } from '../utils/extractTitleForLocale'
import {
  FileText,
  BookOpen,
  Package,
  Calendar,
  Layers,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react'

export const toSafeString = (val: any): string => {
  if (!val) return ''
  if (typeof val === 'string') return val
  if (typeof val === 'number') return String(val)
  if (typeof val === 'object') {
    return val.en || val.ar || Object.values(val)[0] || ''
  }
  return ''
}

export const HighlightText: React.FC<{ text: any; query: string }> = ({ text, query }) => {
  const safeText = toSafeString(text)
  if (!query || !query.trim() || !safeText) {
    return <>{safeText}</>
  }

  const escaped = query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`(${escaped})`, 'gi')
  const parts = safeText.split(regex)

  return (
    <>
      {parts.map((part, index) =>
        regex.test(part) ? (
          <mark
            key={index}
            className="bg-primary/25 text-primary font-bold px-1 py-0.5 rounded-sm"
          >
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  )
}

function cleanSnippetText(raw: string, isAr: boolean = false): string {
  if (!raw) return ''
  let cleaned = raw
    // Strip technical media / upload metadata (e.g. image/png, Funds.png)
    .replace(/\b(?:image|video|audio|application)\/[a-zA-Z0-9.+-]+\b/gi, '')
    .replace(/\b[a-zA-Z0-9_\-.]+\.(?:png|jpe?g|webp|gif|svg|mp4|webm|pdf)\b/gi, '')
    // Strip large technical numbers (e.g. 1228497, 1724, 912)
    .replace(/\b\d{4,}\b/g, '')
    .replace(/\b\d+\s*x\s*\d+\b/gi, '')
    // Strip block names / labels / structural terms like "image with text", "media text"
    .replace(/\b(?:image\s+with\s+text|media\s+text|imageText|heroSplit|heroVideo|featureCardsGrid)\b/gi, '')
    // Strip layout positioning, alignments, button variants
    .replace(/\b(?:imagePosition|mockupPosition|alternateBgColor|showTrustProof)\b/gi, '')
    .replace(/\b(?:left|right|center|top|bottom|start|end|primary|secondary|default|outline|ghost|destructive)\b/gi, '')
    .replace(/\b(?:cover|contain|fill)\b/gi, '')

  // If browsing in English, strip any stray Arabic characters so English results remain 100% pure English
  if (!isAr) {
    cleaned = cleaned.replace(/[\u0600-\u06FF]+/g, '')
  } else {
    // If browsing in Arabic, clean up stray English structural words
    cleaned = cleaned.replace(/\b(?:image\s+with\s+text|left|right|start|end|default)\b/gi, '')
  }

  return cleaned.replace(/\s+/g, ' ').trim()
}

export function getSnippet(
  item: any,
  query: string,
  locale?: string,
): { text: string; isFromBlock: boolean } {
  const cleanQuery = query.trim().toLowerCase()
  const isAr = locale === 'ar'
  const isUntitled = (s: string) => !s || s.trim().toLowerCase() === 'untitled'
  const rawDesc = toSafeString(item.meta?.description)
  const desc = isUntitled(rawDesc) ? '' : cleanSnippetText(rawDesc, isAr)
  const rawContent = isAr
    ? item.contentAr || item.content || ''
    : item.contentEn || item.content || ''
  const content = isUntitled(toSafeString(rawContent)) ? '' : cleanSnippetText(toSafeString(rawContent), isAr)

  if (cleanQuery && desc.toLowerCase().includes(cleanQuery)) {
    return { text: desc, isFromBlock: false }
  }

  if (cleanQuery && content.toLowerCase().includes(cleanQuery)) {
    const idx = content.toLowerCase().indexOf(cleanQuery)
    const start = Math.max(0, idx - 45)
    const end = Math.min(content.length, idx + cleanQuery.length + 85)
    let snippet = content.slice(start, end).trim()
    if (start > 0) snippet = '...' + snippet
    if (end < content.length) snippet = snippet + '...'
    return { text: snippet, isFromBlock: true }
  }

  if (desc) return { text: desc, isFromBlock: false }
  return { text: '', isFromBlock: false }
}

export interface SearchResultCardProps {
  item: any
  dir?: 'ltr' | 'rtl'
  isArabic?: boolean
  searchQuery?: string
  className?: string
}

export const SearchResultCard: React.FC<SearchResultCardProps> = ({
  item,
  dir: controlledDir,
  isArabic: controlledIsArabic,
  searchQuery = '',
  className = '',
}) => {
  const { dir: contextDir, locale, t } = useLocale()
  const isArabic = controlledIsArabic ?? (controlledDir === 'rtl' || contextDir === 'rtl' || locale === 'ar')
  const dir = controlledDir || contextDir || (isArabic ? 'rtl' : 'ltr')

  const relationTo = item.relationTo || item.doc?.relationTo || 'pages'
  const slug = item.slug || ''
  const href =
    item.href ||
    (relationTo === 'pages'
      ? slug === 'home'
        ? '/'
        : `/${slug}`
      : relationTo === 'posts'
        ? `/posts/${slug}`
        : relationTo === 'products'
          ? `/products/${slug}`
          : relationTo === 'services'
            ? `/services/${slug}`
            : `/${relationTo}/${slug}`)

  const image = item.meta?.image || item.heroImage || item.image
  const hasImage = Boolean(image && (typeof image === 'object' || typeof image === 'string'))

  const getBadgeInfo = () => {
    switch (relationTo) {
      case 'pages':
        return {
          label: t('search.page'),
          color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
          Icon: FileText,
        }
      case 'posts':
        return {
          label: t('search.post'),
          color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
          Icon: BookOpen,
        }
      case 'products':
        return {
          label: t('search.product'),
          color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
          Icon: Package,
        }
      case 'services':
        return {
          label: t('search.service'),
          color: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
          Icon: Calendar,
        }
      default:
        return {
          label: relationTo || t('search.content'),
          color: 'bg-muted text-muted-foreground border-border',
          Icon: Layers,
        }
    }
  }

  const badge = getBadgeInfo()
  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight
  const snippetInfo = getSnippet(item, searchQuery, locale)

  return (
    <article
      className={`group relative flex flex-col rounded-2xl border border-border/80 bg-card text-card-foreground shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:border-primary/40 overflow-hidden ${className}`}
    >
      {/* Media or Decorative Header */}
      {hasImage ? (
        <Link href={href} className="relative aspect-[16/9] w-full overflow-hidden bg-muted block">
          <MediaRenderer
            src={image as any}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="absolute top-3 end-3">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold backdrop-blur-md border shadow-sm ${badge.color}`}
            >
              <badge.Icon className="size-3.5" />
              {badge.label}
            </span>
          </div>
        </Link>
      ) : (
        <div className="relative h-28 w-full bg-gradient-to-br from-primary/5 via-muted/30 to-muted/70 p-4 flex items-center justify-between border-b border-border/40">
          <div className="size-11 rounded-xl bg-background/90 shadow-sm border border-border flex items-center justify-center text-primary">
            <badge.Icon className="size-5.5" />
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${badge.color}`}
          >
            <badge.Icon className="size-3" />
            {badge.label}
          </span>
        </div>
      )}

      {/* Body Content */}
      <div className="flex flex-1 flex-col p-5">
        {/* Title with highlighting */}
        <Link href={href} className="group/title focus:outline-none">
          <h3 className="text-lg font-bold leading-snug text-foreground transition-colors group-hover/title:text-primary line-clamp-2">
            <HighlightText text={extractTitleForLocale(item, locale) || item.title} query={searchQuery} />
          </h3>
        </Link>

        {/* Snippet / Description with highlighting */}
        {snippetInfo.text ? (
          <div className="mt-2 space-y-1">
            {snippetInfo.isFromBlock && (
              <span className="inline-block text-[10px] font-semibold text-primary/90 bg-primary/10 px-1.5 py-0.5 rounded">
                {t('search.matchedInBlock')}
              </span>
            )}
            <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
              <HighlightText text={snippetInfo.text} query={searchQuery} />
            </p>
          </div>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground/70 line-clamp-2">
            {t('search.publicPage')}
          </p>
        )}

        {/* Card Footer */}
        <div className="mt-auto pt-4 border-t border-border/50 flex items-center justify-end">
          <Link
            href={href}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary group-hover:gap-1.5 transition-all"
          >
            <span>{t('search.open')}</span>
            <ArrowIcon className="size-3.5 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
          </Link>
        </div>
      </div>
    </article>
  )
}

export const SearchCardSkeleton: React.FC = () => (
  <div className="rounded-2xl border border-border/60 bg-card p-5 space-y-4 animate-pulse">
    <div className="h-28 rounded-xl bg-muted" />
    <div className="space-y-2">
      <div className="h-3 w-1/3 rounded bg-muted" />
      <div className="h-5 w-4/5 rounded bg-muted" />
      <div className="h-4 w-full rounded bg-muted/70" />
    </div>
  </div>
)

export default SearchResultCard

