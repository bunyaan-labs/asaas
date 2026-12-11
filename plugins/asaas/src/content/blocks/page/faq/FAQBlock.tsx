import { getPayload } from 'payload'
import { getRequestLocale } from '../../../../core'
import type { FAQItem } from './FAQBlockClient'
import { FAQBlockClient } from './FAQBlockClient'
import type { FAQBlockProps } from '../../../../payload-types'
import type { AppLocale } from '../../../../essentials/providers/types'

async function getResolvedPayload() {
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}

const normalizeSelectedFAQIDs = (value: unknown[] | string[] | null | undefined): string[] => {
  if (!Array.isArray(value)) return []
  return value
    .map((v) => {
      if (!v) return null
      if (typeof v === 'string') return v
      if (typeof v === 'object' && 'id' in (v as any) && typeof (v as any).id === 'string')
        return (v as any).id
      return null
    })
    .filter((v): v is string => Boolean(v))
}

const fetchFAQs = async (showAllFAQs: boolean, selected: string[], locale: AppLocale) => {
  const payload = await getResolvedPayload()

  if (showAllFAQs) {
    const result = await payload.find({
      collection: 'faqs' as any,
      limit: 1000,
      pagination: false,
      overrideAccess: false,
      locale: locale as any,
    })

    return (result.docs || []).map((doc: any) => ({
      question: doc?.question as string,
      answer: doc?.answer as string,
    }))
  }

  if (!showAllFAQs && selected.length) {
    const result = await payload.find({
      collection: 'faqs' as any,
      limit: selected.length,
      pagination: false,
      overrideAccess: false,
      locale: locale as any,
      where: {
        id: {
          in: selected,
        },
      },
    })

    const byId = new Map<string, any>((result.docs || []).map((d: any) => [String(d?.id), d]))

    return selected
      .map((id) => byId.get(id))
      .filter(Boolean)
      .map((doc: any) => ({
        question: doc?.question as string,
        answer: doc?.answer as string,
      }))
  }

  return []
}

export async function FAQBlock(props: FAQBlockProps) {
  const { badge, title, description, faqSelectionMode, selectedFAQs, alternateBgColor } = props

  const locale = await getRequestLocale()

  const selectedIDs = normalizeSelectedFAQIDs(selectedFAQs)

  const resolvedItems: FAQItem[] = await fetchFAQs(
    faqSelectionMode === 'all' || !faqSelectionMode,
    selectedIDs,
    locale as any,
  )

  if (!resolvedItems.length) return null

  return (
    <FAQBlockClient
      badge={badge}
      title={title ?? ''}
      description={description ?? ''}
      items={resolvedItems}
      alternateBgColor={alternateBgColor}
      pageId={(props as any).pageId ?? ''}
      blockId={props.id ?? ''}
    />
  )
}
