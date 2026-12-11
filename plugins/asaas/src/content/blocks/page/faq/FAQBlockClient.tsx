'use client'

import React, { useState } from 'react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useTheme } from '@/theme/providers/Theme.provider'
import { MultilineText } from '@/ui'

import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'

type LocalizedString = {
  en?: string | null
  ar?: string | null
}

export type FAQItem = {
  question: string | LocalizedString
  answer: string | LocalizedString
}

type ResolvedFAQItem = {
  question: string
  answer: string
}

export type FAQBlockClientProps = {
  badge?: string | LocalizedString | null
  title: string | LocalizedString
  description?: string | LocalizedString | null
  items: FAQItem[]
  alternateBgColor?: boolean | null
  pageId?: string
  blockId?: string
}

const AccordionItem: React.FC<{
  item: ResolvedFAQItem
  isOpen: boolean
  onToggle: () => void
  dir: 'ltr' | 'rtl'
}> = ({ item, isOpen, onToggle, dir }) => {
  return (
    <div
      className={`mb-4 overflow-hidden border transition-all duration-300 ${
        isOpen
          ? 'border-border bg-card shadow-lg shadow-black/5'
          : 'border-border bg-muted/20 hover:bg-muted/30'
      } rounded-2xl`}
    >
      <button
        onClick={onToggle}
        className="flex w-full items-start justify-between gap-4 p-6 text-start"
        type="button"
        aria-expanded={isOpen}
      >
        <span className="flex-1 pt-1 text-lg font-bold text-foreground">{item.question}</span>
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform">
          <svg
            className={`h-5 w-5 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" />
          </svg>
        </span>
      </button>

      <div
        className={`overflow-hidden px-6 transition-all duration-300 ease-in-out ${
          isOpen ? 'max-h-[500px] pb-8 opacity-100' : 'max-h-0 opacity-0'
        }`}
      >
        <MultilineText
          element="p"
          className="theme-body-text text-start font-medium leading-relaxed opacity-80 pe-14"
          text={item.answer}
        />
      </div>
    </div>
  )
}

export const FAQBlockClient: React.FC<FAQBlockClientProps> = (props) => {
  const {
    badge = 'Frequently asked questions',
    title,
    description,
    items,
    alternateBgColor,
    pageId = '',
    blockId = '',
  } = props

  const { locale, dir } = useLocale()
  const { themeMode } = useTheme()
  const { canEdit, editModeActive } = useFrontendEdit()

  const resolveText = (value: string | LocalizedString | null | undefined): string => {
    if (!value) return ''
    if (typeof value === 'string') return value
    return ((value as any)[locale] ?? value.en ?? value.ar ?? '') as string
  }

  const [openIndex, setOpenIndex] = useState<number | null>(0)

  const safeItems = (items || []).filter(Boolean)
  if (!safeItems.length) return null

  const resolvedBadge = resolveText(badge)
  const resolvedTitle = resolveText(title)
  const resolvedDesc = resolveText(description)

  return (
    <section
      className={`w-full py-16 transition-colors duration-300 md:px-6 ${alternateBgColor ? 'bg-surface' : 'bg-background'}`}
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-14 lg:flex-row lg:gap-24">
        <div className="space-y-6 lg:w-2/5">
          {(canEdit && editModeActive) || resolvedBadge ? (
            <div className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-accent">
              <span className="flex h-4 w-4 items-center justify-center rounded bg-current opacity-20">
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
              </span>
              <EditableText
                value={resolvedBadge}
                pageId={pageId}
                blockId={blockId}
                field="badge"
                locale={locale}
              />
            </div>
          ) : null}

          {(canEdit && editModeActive) || resolvedTitle ? (
            <h2 className="text-4xl text-start font-black tracking-tight leading-[1.1] text-primary md:text-6xl">
              <EditableText
                value={resolvedTitle}
                pageId={pageId}
                blockId={blockId}
                field="title"
                locale={locale}
              />
            </h2>
          ) : null}

          {(canEdit && editModeActive) || resolvedDesc ? (
            <div className="text-start max-w-md font-medium text-xl leading-relaxed text-secondary">
              <EditableText
                value={resolvedDesc}
                pageId={pageId}
                blockId={blockId}
                field="description"
                locale={locale}
                multiline
              />
            </div>
          ) : null}
        </div>

        <div className="lg:w-3/5">
          <div className="flex flex-col">
            {safeItems.map((item, index) => (
              <AccordionItem
                key={index}
                item={{
                  question: resolveText(item.question),
                  answer: resolveText(item.answer),
                }}
                isOpen={openIndex === index}
                onToggle={() => setOpenIndex(openIndex === index ? null : index)}
                dir={dir}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
