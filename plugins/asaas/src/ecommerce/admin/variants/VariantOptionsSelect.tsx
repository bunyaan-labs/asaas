'use client'

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  FieldError,
  FieldLabel,
  ReactSelect,
  useConfig,
  useDocumentInfo,
  useField,
  useFormModified,
} from '@payloadcms/ui'
import {
  collectExistingVariantCombos,
  extractRefId,
  findDuplicateVariantCombo,
  formatVariantAutoTitle,
  getAvailableOptionsForVariantType,
  hasAnyAvailableVariantCombo,
  resolveAutoVariantTitleUpdate,
  VARIANTS_CHANGED_EVENT,
} from '../../utils/variantVisibility'

export interface OptionItem {
  label: string
  value: string
  [key: string]: unknown
}

export interface VariantTypeItem {
  id?: string
  name: string
  label?: string
  options: OptionItem[]
}

export interface VariantOptionsSelectProps {
  field: any
  path: string
  variantTypes: VariantTypeItem[]
  existingCombos?: string[][]
  productId?: string | null
  productTitle?: string
  currentVariantId?: string | null
  variantsSlug?: string
}

export function resolveScopedVariantId(args: {
  docInfoId?: unknown
  docInfoCollectionSlug?: string | null
  currentVariantId?: string | number | null
  variantsSlug?: string
}): string | null {
  const {
    docInfoId,
    docInfoCollectionSlug,
    currentVariantId = null,
    variantsSlug = 'variants',
  } = args
  const scopedDocInfoId =
    !docInfoCollectionSlug || docInfoCollectionSlug === variantsSlug ? docInfoId : null
  return extractRefId(scopedDocInfoId) ?? extractRefId(currentVariantId)
}

export async function fetchSiblingVariants({
  apiRoute,
  variantsSlug = 'variants',
  productId,
  currentVariantId = null,
  fetchFn = fetch,
}: {
  apiRoute: string
  variantsSlug?: string
  productId: string
  currentVariantId?: string | null
  fetchFn?: typeof fetch
}): Promise<unknown[] | null> {
  const params = new URLSearchParams({
    'where[product][equals]': productId,
    depth: '0',
    draft: 'true',
    pagination: 'false',
    limit: '0',
  })
  if (currentVariantId) {
    params.set('where[id][not_equals]', currentVariantId)
  }
  const url = `${apiRoute}/${encodeURIComponent(variantsSlug)}?${params.toString()}`
  const res = await fetchFn(url, {
    cache: 'no-store',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) return null
  const json = await res.json()
  return Array.isArray(json?.docs) ? json.docs : []
}

export const VariantOptionsSelect: React.FC<VariantOptionsSelectProps> = ({
  field,
  path,
  variantTypes,
  existingCombos = [],
  productId = null,
  productTitle = '',
  currentVariantId = null,
  variantsSlug = 'variants',
}) => {
  const { value, setValue, errorMessage, showError } = useField<string[]>({ path })
  const titleFieldPath = useMemo(
    () => (path.includes('.') ? path.replace(/[^.]+$/, 'title') : 'title'),
    [path],
  )
  const { value: titleValue, setValue: setTitleValue } = useField<string>({ path: titleFieldPath })
  const { id: docInfoId, collectionSlug: docInfoCollectionSlug } = useDocumentInfo()
  const { config } = useConfig()
  const isModified = useFormModified()
  const selectorRootRef = useRef<HTMLDivElement | null>(null)
  const apiRoute = config?.routes?.api || '/api'

  const liveVariantId = resolveScopedVariantId({
    docInfoId,
    docInfoCollectionSlug,
    currentVariantId,
    variantsSlug,
  })
  const resolvedProductId = extractRefId(productId)

  const optionLabelById = useMemo(() => {
    const map = new Map<string, string>()
    for (const type of variantTypes) {
      for (const opt of type.options || []) {
        const optId = extractRefId(opt.value)
        if (optId && typeof opt.label === 'string' && opt.label.trim()) {
          map.set(optId, opt.label.trim())
        }
      }
    }
    return map
  }, [variantTypes])

  const selectedOptionLabels = useMemo(() => {
    const normalized = Array.isArray(value)
      ? value.map((v) => extractRefId(v)).filter((v): v is string => Boolean(v))
      : []
    return normalized.map((id) => optionLabelById.get(id) || '').filter(Boolean)
  }, [optionLabelById, value])

  const autoTitle = useMemo(
    () => formatVariantAutoTitle(productTitle, selectedOptionLabels),
    [productTitle, selectedOptionLabels],
  )

  const titleValueRef = useRef(titleValue)
  titleValueRef.current = titleValue
  const lastAutoTitleRef = useRef<string>(autoTitle)
  const initializedContextKeyRef = useRef<string | null>(null)
  const contextKey = `${liveVariantId ?? 'create'}:${resolvedProductId ?? ''}`

  useEffect(() => {
    const currentTrimmed =
      typeof titleValueRef.current === 'string' ? titleValueRef.current.trim() : ''

    if (initializedContextKeyRef.current !== contextKey) {
      initializedContextKeyRef.current = contextKey
      lastAutoTitleRef.current = autoTitle
      if (!liveVariantId && !currentTrimmed && autoTitle) {
        setTitleValue(autoTitle, true)
      }
      return
    }

    const nextTitle = resolveAutoVariantTitleUpdate({
      currentTitle: currentTrimmed,
      lastAutoTitle: lastAutoTitleRef.current,
      productTitle,
      nextAutoTitle: autoTitle,
    })

    if (nextTitle !== null) {
      setTitleValue(nextTitle)
    }

    lastAutoTitleRef.current = autoTitle
  }, [autoTitle, contextKey, liveVariantId, productTitle, setTitleValue])

  const [isRtl, setIsRtl] = useState(false)
  useEffect(() => {
    if (typeof document !== 'undefined') {
      const dir = document.documentElement.dir?.toLowerCase()
      const lang = document.documentElement.lang?.toLowerCase()
      setIsRtl(dir === 'rtl' || (Boolean(lang) && lang.startsWith('ar')))
    }
  }, [])

  const [liveExistingCombos, setLiveExistingCombos] = useState<string[][]>(existingCombos)
  const refreshSeqRef = useRef(0)

  useEffect(() => {
    setLiveExistingCombos(existingCombos)
  }, [existingCombos])

  const refreshExistingCombos = useCallback(async () => {
    if (!resolvedProductId || typeof fetch !== 'function') return
    const reqSeq = ++refreshSeqRef.current
    try {
      const docs = await fetchSiblingVariants({
        apiRoute,
        variantsSlug,
        productId: resolvedProductId,
        currentVariantId: liveVariantId,
      })
      if (!docs || reqSeq !== refreshSeqRef.current) return
      setLiveExistingCombos(
        collectExistingVariantCombos(docs, variantTypes, {
          currentVariantId: liveVariantId,
          productId: resolvedProductId,
        }),
      )
    } catch {
      // Keep last known sibling combinations on transient network failures
    }
  }, [apiRoute, liveVariantId, resolvedProductId, variantTypes, variantsSlug])

  useEffect(() => {
    void refreshExistingCombos()
  }, [refreshExistingCombos])

  useEffect(() => {
    if (typeof window === 'undefined' || !resolvedProductId) return
    const handleVariantsChanged = (evt: Event) => {
      const detailProductId = extractRefId((evt as CustomEvent<{ productId?: string }>)?.detail?.productId)
      if (!detailProductId || detailProductId === resolvedProductId) {
        void refreshExistingCombos()
      }
    }
    window.addEventListener(VARIANTS_CHANGED_EVENT, handleVariantsChanged)
    return () => {
      window.removeEventListener(VARIANTS_CHANGED_EVENT, handleVariantsChanged)
    }
  }, [refreshExistingCombos, resolvedProductId])

  // Protect drawer backdrop clicks and Escape key presses when variation changes are unsaved
  // by routing them through DocumentDrawerHeader's close button so Payload opens the confirmation modal.
  useEffect(() => {
    if (!isModified || typeof document === 'undefined') return
    const drawerEl = selectorRootRef.current?.closest('.doc-drawer')
    if (!drawerEl) return

    const triggerConfirmedClose = () => {
      const headerCloseBtn = drawerEl.querySelector(
        '.doc-drawer__header-close',
      ) as HTMLButtonElement | null
      if (headerCloseBtn) {
        headerCloseBtn.click()
        return true
      }
      return false
    }

    const backdropBtn = drawerEl.querySelector(':scope > .drawer__close')
    const handleBackdropClick = (evt: Event) => {
      if (document.querySelector('.confirmation-modal')) return
      if (triggerConfirmedClose()) {
        evt.preventDefault()
        evt.stopPropagation()
      }
    }

    const handleKeyDown = (evt: KeyboardEvent) => {
      if (evt.key !== 'Escape') return
      if (document.querySelector('.confirmation-modal')) return
      const openDrawers = Array.from(document.querySelectorAll('.drawer--is-open'))
      if (openDrawers.length > 0 && openDrawers[openDrawers.length - 1] !== drawerEl) {
        return
      }
      if (triggerConfirmedClose()) {
        evt.preventDefault()
        evt.stopPropagation()
      }
    }

    backdropBtn?.addEventListener('click', handleBackdropClick, true)
    document.addEventListener('keydown', handleKeyDown, true)
    return () => {
      backdropBtn?.removeEventListener('click', handleBackdropClick, true)
      document.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [isModified])

  const duplicateMatch = useMemo(
    () => findDuplicateVariantCombo(value, variantTypes, liveExistingCombos),
    [liveExistingCombos, value, variantTypes],
  )

  const hasAnyAvailableCombo = useMemo(
    () => hasAnyAvailableVariantCombo(variantTypes, liveExistingCombos),
    [liveExistingCombos, variantTypes],
  )

  const hasOutlineError = Boolean(showError || duplicateMatch)

  return (
    <div
      ref={selectorRootRef}
      className="variantOptionsSelector"
      style={{ marginTop: '1.5rem', marginBottom: '1.5rem', direction: isRtl ? 'rtl' : 'ltr' }}
    >
      <div
        className="variantOptionsSelectorHeading"
        style={{ fontSize: '14px', fontWeight: 600, marginBottom: '0.75rem' }}
      >
        <FieldLabel as="span" label={field?.label || 'Variant options'} required={field?.required} />
      </div>

      <div className="variantOptionsSelectorError" style={{ position: 'relative' }}>
        <FieldError message={errorMessage} path={path} showError={showError} />

        {duplicateMatch && (
          <div
            role="alert"
            data-testid="duplicate-variant-error"
            style={{
              padding: '0.625rem 0.75rem',
              marginBottom: '0.75rem',
              borderRadius: '6px',
              border: '1px solid var(--theme-error-400, #ef4444)',
              backgroundColor: 'var(--theme-error-50, rgba(239, 68, 68, 0.1))',
              color: 'var(--theme-error-600, #dc2626)',
              fontSize: '13px',
              fontWeight: 500,
              lineHeight: 1.45,
            }}
          >
            {isRtl
              ? `هذا المتغير (${duplicateMatch.comboLabel}) موجود بالفعل لهذا المنتج. يرجى اختيار خيارات أخرى.`
              : `This variation (${duplicateMatch.comboLabel}) already exists for this product. Please choose different options.`}
          </div>
        )}

        {!duplicateMatch && !hasAnyAvailableCombo && (
          <div
            role="status"
            data-testid="all-variant-combos-exhausted"
            style={{
              padding: '0.625rem 0.75rem',
              marginBottom: '0.75rem',
              borderRadius: '6px',
              border: '1px solid var(--theme-warning-300, #fcd34d)',
              backgroundColor: 'var(--theme-warning-50, rgba(245, 158, 11, 0.1))',
              color: 'var(--theme-text, #0f172a)',
              fontSize: '12.5px',
              lineHeight: 1.45,
            }}
          >
            {isRtl
              ? 'جميع تركيبات المتغيرات الممكنة لهذا المنتج موجودة بالفعل. يمكنك تعديل متغير حالي أو إضافة خيارات جديدة لأنواع المتغيرات.'
              : 'All possible variation combinations for this product’s attributes already exist. Edit an existing variation or add more options to your Variant Types.'}
          </div>
        )}

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem',
            padding: hasOutlineError ? '0.5rem' : '0',
            outline: hasOutlineError ? '1px solid var(--theme-error-400, #ef4444)' : 'none',
            borderRadius: '4px',
          }}
        >
          {variantTypes.map((type, typeIndex) => (
            <SingleOptionSelector
              key={type.id || `${type.name}-${typeIndex}`}
              type={type}
              typeIndex={typeIndex}
              variantTypes={variantTypes}
              existingCombos={liveExistingCombos}
              hasAnyAvailableCombo={hasAnyAvailableCombo}
              isRtl={isRtl}
              field={field}
              value={value}
              setValue={setValue}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

function SingleOptionSelector({
  type,
  typeIndex,
  variantTypes,
  existingCombos,
  hasAnyAvailableCombo,
  isRtl,
  field,
  value,
  setValue,
}: {
  type: VariantTypeItem
  typeIndex: number
  variantTypes: VariantTypeItem[]
  existingCombos: string[][]
  hasAnyAvailableCombo: boolean
  isRtl: boolean
  field: any
  value?: string[] | null
  setValue: (val: string[]) => void
}) {
  const id = useId()

  const selectedValue = useMemo(() => {
    if (!value || !Array.isArray(value) || value.length === 0) return undefined
    const normalizedSet = new Set(
      value.map((v) => extractRefId(v)).filter((v): v is string => Boolean(v)),
    )
    return type.options.find((opt) => normalizedSet.has(opt.value))
  }, [type.options, value])

  const availableOptions = useMemo(
    () => getAvailableOptionsForVariantType(typeIndex, value, variantTypes, existingCombos),
    [existingCombos, typeIndex, value, variantTypes],
  )

  const handleChange = useCallback(
    (selectedOption: any) => {
      const normalized = Array.isArray(value)
        ? value.map((v) => extractRefId(v)).filter((v): v is string => Boolean(v))
        : []

      if (!selectedOption) {
        if (selectedValue) {
          setValue(normalized.filter((v) => v !== selectedValue.value))
        }
        return
      }

      if (selectedValue) {
        const withoutOld = normalized.filter((v) => v !== selectedValue.value)
        setValue([...withoutOld, selectedOption.value])
      } else {
        setValue([...normalized, selectedOption.value])
      }
    },
    [selectedValue, setValue, value],
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
      <FieldLabel htmlFor={id} label={type.label || type.name} required={field?.required} />
      <ReactSelect
        inputId={id}
        onChange={handleChange}
        options={availableOptions}
        value={selectedValue}
        isClearable={true}
      />
      {availableOptions.length === 0 && !selectedValue && hasAnyAvailableCombo && (
        <p
          data-testid={`variant-options-exhausted-${type.name}`}
          style={{
            margin: '0.25rem 0 0 0',
            fontSize: '12px',
            color: 'var(--theme-elevation-600, #64748b)',
          }}
        >
          {isRtl
            ? `لا توجد خيارات متاحة لـ ${type.label || type.name} مع التحديد الحالي.`
            : `No unused options remain for ${type.label || type.name} with the current selection.`}
        </p>
      )}
    </div>
  )
}

export default VariantOptionsSelect
