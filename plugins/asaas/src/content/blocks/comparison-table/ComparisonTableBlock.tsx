'use client'

import React from 'react'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { EditableText, useFrontendEdit } from '@bunyaan/payload-frontend-editor/client'
import { Check, X, Sparkles, Info } from 'lucide-react'

export interface ColumnHeaderItem {
  id?: string
  title?: string
  badge?: string
  isHighlight?: boolean
}

export interface FeatureRowItem {
  id?: string
  name?: string
  tooltip?: string
  col1Type?: 'check' | 'cross' | 'text'
  col1Value?: string
  col2Type?: 'check' | 'cross' | 'text'
  col2Value?: string
  col3Type?: 'check' | 'cross' | 'text'
  col3Value?: string
  col4Type?: 'check' | 'cross' | 'text'
  col4Value?: string
}

export interface CategoryGroupItem {
  id?: string
  categoryName?: string
  features?: FeatureRowItem[]
}

export interface ComparisonTableBlockProps {
  id?: string
  pageId?: string
  alternateBgColor?: boolean
  badge?: string
  title?: string
  subtitle?: string
  columnHeaders?: ColumnHeaderItem[]
  categories?: CategoryGroupItem[]
}

export const ComparisonTableBlock: React.FC<ComparisonTableBlockProps> = (props) => {
  const {
    id,
    pageId: rawPageId,
    alternateBgColor = false,
    badge,
    title,
    subtitle,
    columnHeaders = [],
    categories = [],
  } = props

  const { dir, locale } = useLocale()
  const { canEdit, editModeActive } = useFrontendEdit()
  const pageId = rawPageId || (props as any).pageId || ''
  const blockId = id || (props as any).id || ''

  const safeCols = (columnHeaders || []).filter(Boolean)
  const safeCategories = (categories || []).filter(Boolean)

  if (!safeCategories.length && !(canEdit && editModeActive)) return null

  return (
    <section
      className={`relative w-full overflow-hidden py-16 sm:py-20 lg:py-24 transition-colors duration-300 ${
        alternateBgColor ? 'bg-surface' : 'bg-background'
      }`}
      dir={dir}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header section */}
        {((canEdit && editModeActive) || title || subtitle || badge) && (
          <div className="mx-auto mb-12 max-w-3xl space-y-4 text-center sm:mb-16">
            {((canEdit && editModeActive) || badge) && (
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-3.5 py-1 text-xs font-semibold text-accent border border-accent/20">
                  <Sparkles className="h-3 w-3 shrink-0" />
                  <EditableText
                    value={badge}
                    pageId={pageId}
                    blockId={blockId}
                    field="badge"
                    locale={locale}
                    placeholder="Feature Matrix"
                  />
                </span>
              </div>
            )}

            {((canEdit && editModeActive) || title) && (
              <h2 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                <EditableText
                  value={title}
                  pageId={pageId}
                  blockId={blockId}
                  field="title"
                  locale={locale}
                  placeholder="Compare plans & capabilities"
                />
              </h2>
            )}

            {((canEdit && editModeActive) || subtitle) && (
              <p className="text-base text-muted-foreground sm:text-lg leading-relaxed">
                <EditableText
                  value={subtitle}
                  pageId={pageId}
                  blockId={blockId}
                  field="subtitle"
                  locale={locale}
                  multiline
                  placeholder="Detailed breakdown of features, limits, and technical capabilities."
                />
              </p>
            )}
          </div>
        )}

        {/* Comparison Table Container */}
        <div className="overflow-x-auto rounded-3xl border border-border/80 bg-card shadow-xl backdrop-blur-sm">
          <table className="w-full min-w-[640px] text-start border-collapse">
            {/* Table Head */}
            <thead>
              <tr className="border-b border-border/80 bg-muted/20">
                <th className="p-5 sm:p-6 text-start text-sm sm:text-base font-bold text-foreground w-1/3">
                  Features
                </th>
                {safeCols.map((col, idx) => {
                  const isHighlight = Boolean(col.isHighlight)

                  return (
                    <th
                      key={idx}
                      className={`p-5 sm:p-6 text-center text-sm sm:text-base font-bold text-foreground transition-colors ${
                        isHighlight
                          ? 'bg-accent/10 border-x-2 border-accent/30'
                          : ''
                      }`}
                    >
                      <div className="flex flex-col items-center gap-1.5">
                        <EditableText
                          value={col.title}
                          pageId={pageId}
                          blockId={blockId}
                          field={`columnHeaders.${idx}.title`}
                          locale={locale}
                          placeholder={`Plan ${idx + 1}`}
                        />
                        {((canEdit && editModeActive) || col.badge) && (
                          <span className="rounded-full bg-accent/20 px-2.5 py-0.5 text-[10px] font-bold text-accent uppercase tracking-wider">
                            <EditableText
                              value={col.badge}
                              pageId={pageId}
                              blockId={blockId}
                              field={`columnHeaders.${idx}.badge`}
                              locale={locale}
                              placeholder="Recommended"
                            />
                          </span>
                        )}
                      </div>
                    </th>
                  )
                })}
              </tr>
            </thead>

            {/* Table Body */}
            <tbody>
              {safeCategories.map((cat, cIdx) => (
                <React.Fragment key={cIdx}>
                  {/* Category Header Row */}
                  <tr className="bg-muted/40 border-b border-border/60">
                    <td
                      colSpan={safeCols.length + 1}
                      className="px-5 py-3 text-xs sm:text-sm font-bold uppercase tracking-wider text-accent"
                    >
                      <EditableText
                        value={cat.categoryName}
                        pageId={pageId}
                        blockId={blockId}
                        field={`categories.${cIdx}.categoryName`}
                        locale={locale}
                        placeholder="Category Group"
                      />
                    </td>
                  </tr>

                  {/* Feature Rows */}
                  {(cat.features || []).map((feat, fIdx) => (
                    <tr
                      key={fIdx}
                      className="border-b border-border/40 hover:bg-muted/15 transition-colors"
                    >
                      {/* Feature Name */}
                      <td className="p-4 sm:p-5 text-xs sm:text-sm text-foreground">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">
                            <EditableText
                              value={feat.name}
                              pageId={pageId}
                              blockId={blockId}
                              field={`categories.${cIdx}.features.${fIdx}.name`}
                              locale={locale}
                              placeholder="Feature name"
                            />
                          </span>
                          {(feat.tooltip || (canEdit && editModeActive)) && (
                            <span
                              className="inline-flex items-center gap-1 text-muted-foreground/60 hover:text-foreground cursor-help"
                              title={feat.tooltip || undefined}
                            >
                              <Info className="h-3.5 w-3.5 shrink-0" />
                              {canEdit && editModeActive && (
                                <span className="text-[11px] font-normal">
                                  <EditableText
                                    value={feat.tooltip ?? ''}
                                    pageId={pageId}
                                    blockId={blockId}
                                    field={`categories.${cIdx}.features.${fIdx}.tooltip`}
                                    locale={locale}
                                    placeholder="Tooltip note"
                                  />
                                </span>
                              )}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Columns 1 - 4 values */}
                      {safeCols.map((col, colIdx) => {
                        const isHighlight = Boolean(col.isHighlight)
                        const colKey = `col${colIdx + 1}` as 'col1' | 'col2' | 'col3' | 'col4'
                        const cellType = (feat as any)[`${colKey}Type`] || (colIdx === 0 ? 'check' : 'cross')
                        const cellValue = (feat as any)[`${colKey}Value`]

                        return (
                          <td
                            key={colIdx}
                            className={`p-4 sm:p-5 text-center text-xs sm:text-sm ${
                              isHighlight
                                ? 'bg-accent/5 border-x-2 border-accent/20'
                                : ''
                            }`}
                          >
                            {cellType === 'check' ? (
                              <div className="mx-auto flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                <Check className="h-3.5 w-3.5 stroke-[3]" />
                              </div>
                            ) : cellType === 'cross' ? (
                              <div className="mx-auto flex h-6 w-6 items-center justify-center rounded-full bg-muted text-muted-foreground/40">
                                <X className="h-3.5 w-3.5" />
                              </div>
                            ) : (
                              <span className="font-semibold text-foreground">
                                <EditableText
                                  value={cellValue}
                                  pageId={pageId}
                                  blockId={blockId}
                                  field={`categories.${cIdx}.features.${fIdx}.${colKey}Value`}
                                  locale={locale}
                                  placeholder="Value"
                                />
                              </span>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
