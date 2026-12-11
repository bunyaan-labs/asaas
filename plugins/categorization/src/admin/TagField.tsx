'use client'

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import {
  useField } from '@payloadcms/ui'
import { searchTagsAdminAction,
  createTagAdminAction } from '../tagAdmin.action'
import type { TagData,
  TagItem } from '../types'
import { Hash as HashIcon,
  X as XIcon,
  Plus as PlusIcon,
  Check as CheckIcon,
  Loader as LoaderIcon,
} from 'lucide-react'

export interface TagFieldClientProps {
  path: string
  label?: string | Record<string, string>
  required?: boolean
  readOnly?: boolean
  description?: string | Record<string, string>
  maxTags?: number
}

export function TagField(props: TagFieldClientProps) {
  const rawProps = props as any
  const path = props.path || rawProps.field?.name || 'tags'
  const label = props.label || rawProps.field?.label || 'Tags'
  const required = props.required ?? rawProps.field?.required ?? false
  const readOnly = props.readOnly ?? rawProps.field?.admin?.readOnly ?? false
  const description = props.description || rawProps.field?.admin?.description
  const maxTags =
    props.maxTags ||
    rawProps.clientProps?.maxTags ||
    rawProps.field?.admin?.components?.Field?.clientProps?.maxTags

  const { value, setValue } = useField<TagItem[]>({ path })

  const [inputValue, setInputValue] = useState('')
  const [results, setResults] = useState<TagData[]>([])
  const [loading, setLoading] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Normalize selected items into a uniform TagItem array
  const selectedTags = useMemo<TagItem[]>(() => {
    let raw = value
    if (typeof raw === 'string') {
      try {
        raw = JSON.parse(raw)
      } catch {
        raw = []
      }
    }
    if (!Array.isArray(raw)) return []
    return raw
      .map((item) => {
        if (!item || typeof item !== 'object') return null
        const tagId =
          item.tagId ||
          (typeof item.tag === 'object' && item.tag !== null
            ? String((item.tag as any).id)
            : String(item.tag))
        const tagLabel =
          item.label ||
          (typeof item.tag === 'object' && item.tag !== null
            ? (item.tag as any).label || (item.tag as any).tag
            : '') ||
          String(tagId)

        return {
          id: item.id || tagId,
          tag: tagId,
          tagId,
          label: tagLabel,
        }
      })
      .filter(Boolean) as TagItem[]
  }, [value])

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  // Debounced search for tags as user types
  useEffect(() => {
    let isCurrent = true
    const trimmed = inputValue.trim()

    const timeout = setTimeout(async () => {
      setLoading(true)
      try {
        const res = await searchTagsAdminAction(trimmed, 8)
        if (isCurrent && res.success && res.data) {
          // Filter out already selected tags from the autocomplete list
          const selectedIdSet = new Set(selectedTags.map((t) => String(t.tagId || t.tag)))
          const filtered = res.data.filter((t) => !selectedIdSet.has(String(t.id)))
          setResults(filtered)
          setActiveIndex(0)
        }
      } catch (err) {
        console.error('Failed to search tags:', err)
      } finally {
        if (isCurrent) setLoading(false)
      }
    }, 180)

    return () => {
      isCurrent = false
      clearTimeout(timeout)
    }
  }, [inputValue, selectedTags])

  // Does the input exactly match an existing tag in results?
  const exactMatchExists = useMemo(() => {
    const trimmed = inputValue.trim().toLowerCase()
    if (!trimmed) return true
    return results.some((r) => r.tag.toLowerCase() === trimmed)
  }, [inputValue, results])

  const showCreateOption = Boolean(inputValue.trim() && !exactMatchExists)
  const totalOptionsCount = results.length + (showCreateOption ? 1 : 0)

  // Add an existing tag document to the field value
  const handleSelectTag = useCallback(
    (tagDoc: TagData) => {
      if (readOnly) return

      const alreadyExists = selectedTags.some(
        (t) =>
          String(t.tagId) === String(tagDoc.id) ||
          String(t.tag) === String(tagDoc.id) ||
          t.label.toLowerCase() === tagDoc.tag.toLowerCase(),
      )
      if (alreadyExists) {
        setInputValue('')
        setIsOpen(false)
        return
      }

      if (maxTags && selectedTags.length >= maxTags) {
        return
      }

      const newItem: TagItem = {
        id: String(tagDoc.id),
        tag: String(tagDoc.id),
        tagId: String(tagDoc.id),
        label: tagDoc.label || tagDoc.tag,
      }

      setValue([...selectedTags, newItem])
      setInputValue('')
      setIsOpen(false)
      setActiveIndex(0)
      inputRef.current?.focus()
    },
    [selectedTags, maxTags, readOnly, setValue],
  )

  // Remove a tag bill
  const handleRemoveTag = useCallback(
    (index: number, e?: React.MouseEvent) => {
      e?.stopPropagation()
      if (readOnly) return
      const next = selectedTags.filter((_, i) => i !== index)
      setValue(next)
    },
    [selectedTags, readOnly, setValue],
  )

  // Create new tag in collection and add to document
  const handleCreateAndAdd = useCallback(
    async (tagText: string) => {
      const trimmed = tagText.trim()
      if (!trimmed || isCreating || readOnly) return

      setIsCreating(true)
      try {
        const res = await createTagAdminAction(trimmed)
        if (res.success && res.data) {
          handleSelectTag(res.data)
        } else {
          console.error('Failed to create tag:', res.error)
        }
      } catch (err) {
        console.error('Error creating tag:', err)
      } finally {
        setIsCreating(false)
      }
    },
    [isCreating, readOnly, handleSelectTag],
  )

  // Keyboard navigation & Enter selection
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (readOnly) return

      if (e.key === 'ArrowDown') {
        e.preventDefault()
        if (!isOpen) {
          setIsOpen(true)
          return
        }
        if (totalOptionsCount > 0) {
          setActiveIndex((prev) => (prev + 1) % totalOptionsCount)
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        if (totalOptionsCount > 0) {
          setActiveIndex((prev) => (prev - 1 + totalOptionsCount) % totalOptionsCount)
        }
      } else if (e.key === 'Enter') {
        e.preventDefault()

        // 1. If options list has items:
        if (results.length > 0) {
          // If activeIndex points to an existing tag:
          if (activeIndex >= 0 && activeIndex < results.length) {
            handleSelectTag(results[activeIndex])
            return
          }
          // If activeIndex points to the "+ Create" option at the bottom:
          if (showCreateOption && activeIndex === results.length) {
            handleCreateAndAdd(inputValue)
            return
          }
          // Default to first tag in the list as requested
          handleSelectTag(results[0])
          return
        }

        // 2. If no results matched, create a new tag on Enter
        if (inputValue.trim()) {
          handleCreateAndAdd(inputValue)
        }
      } else if (e.key === 'Escape') {
        setIsOpen(false)
      } else if (e.key === 'Backspace' && !inputValue && selectedTags.length > 0) {
        handleRemoveTag(selectedTags.length - 1)
      }
    },
    [
      readOnly,
      isOpen,
      totalOptionsCount,
      results,
      activeIndex,
      showCreateOption,
      inputValue,
      handleSelectTag,
      handleCreateAndAdd,
      handleRemoveTag,
      selectedTags.length,
    ],
  )

  const displayLabel =
    typeof label === 'object' && label !== null
      ? label.en || Object.values(label)[0]
      : label || 'Tags'

  const displayDesc =
    typeof description === 'object' && description !== null
      ? description.en || Object.values(description)[0]
      : description

  return (
    <div
      ref={containerRef}
      style={{
        marginBottom: '16px',
        fontFamily: 'inherit',
        position: 'relative',
      }}
    >
      {/* ── Label & Counter ────────────────────────────────────────── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '6px',
        }}
      >
        <label
          style={{
            fontSize: '12px',
            fontWeight: 600,
            color: 'var(--theme-text, #0f172a)',
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          <HashIcon size={13} style={{ color: 'var(--theme-elevation-500, #64748b)' }} />
          <span>{displayLabel}</span>
          {required && <span style={{ color: '#ef4444' }}>*</span>}
        </label>

        {selectedTags.length > 0 && (
          <span
            style={{
              fontSize: '11px',
              color: 'var(--theme-elevation-500, #64748b)',
              fontWeight: 500,
            }}
          >
            {selectedTags.length} {selectedTags.length === 1 ? 'tag' : 'tags'}
            {maxTags ? ` / ${maxTags}` : ''}
          </span>
        )}
      </div>

      {/* ── Tag Bills / Pills on Top of Input Field ────────────────── */}
      {selectedTags.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '6px',
            marginBottom: '8px',
          }}
        >
          {selectedTags.map((item, idx) => (
            <span
              key={item.tagId || item.id || idx}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '3px 8px',
                borderRadius: '9999px',
                fontSize: '12px',
                fontWeight: 500,
                background: 'var(--theme-elevation-100, #f1f5f9)',
                border: '1px solid var(--theme-elevation-200, #e2e8f0)',
                color: 'var(--theme-text, #0f172a)',
                lineHeight: 1.4,
                transition: 'all 0.15s ease',
              }}
            >
              <HashIcon size={11} style={{ color: 'var(--theme-elevation-400, #94a3b8)' }} />
              <span>{item.label}</span>
              {!readOnly && (
                <button
                  type="button"
                  onClick={(e) => handleRemoveTag(idx, e)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'transparent',
                    border: 'none',
                    padding: '0 2px',
                    cursor: 'pointer',
                    color: 'var(--theme-elevation-500, #64748b)',
                    borderRadius: '50%',
                  }}
                  aria-label={`Remove tag ${item.label}`}
                  title="Remove tag"
                >
                  <XIcon style={{ fontSize: '12px' }} />
                </button>
              )}
            </span>
          ))}
        </div>
      )}

      {/* ── Auto-complete Input Box ─────────────────────────────────── */}
      <div
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          disabled={readOnly || (maxTags ? selectedTags.length >= maxTags : false)}
          placeholder={
            maxTags && selectedTags.length >= maxTags
              ? `Maximum ${maxTags} tags reached`
              : 'Type to search or add tags (press Enter)...'
          }
          onChange={(e) => {
            setInputValue(e.target.value)
            setIsOpen(true)
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          style={{
            width: '100%',
            height: '38px',
            padding: '0 32px 0 12px',
            borderRadius: '8px',
            border: isOpen
              ? '1.5px solid var(--theme-primary-500, #3b82f6)'
              : '1px solid var(--theme-elevation-200, #cbd5e1)',
            background: 'var(--theme-elevation-0, #ffffff)',
            color: 'var(--theme-text, #0f172a)',
            fontSize: '13px',
            outline: 'none',
            boxSizing: 'border-box',
            boxShadow: isOpen ? '0 0 0 2px rgba(59, 130, 246, 0.15)' : 'none',
            transition: 'all 0.15s ease',
          }}
        />

        <div
          style={{
            position: 'absolute',
            right: '10px',
            display: 'flex',
            alignItems: 'center',
            color: 'var(--theme-elevation-400, #94a3b8)',
          }}
        >
          {loading || isCreating ? (
            <LoaderIcon style={{ animation: 'spin 1s linear infinite', fontSize: '14px' }} />
          ) : (
            <HashIcon size={14} />
          )}
        </div>
      </div>

      {/* ── Autocomplete Dropdown Menu ──────────────────────────────── */}
      {isOpen && !readOnly && (results.length > 0 || showCreateOption) && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            zIndex: 1000,
            background: 'var(--theme-elevation-0, #ffffff)',
            border: '1px solid var(--theme-elevation-200, #cbd5e1)',
            borderRadius: '8px',
            boxShadow:
              '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
            padding: '6px',
            maxHeight: '260px',
            overflowY: 'auto',
          }}
        >
          {/* Autocomplete list matches */}
          {results.map((tagDoc, index) => {
            const isHighlighted = activeIndex === index
            return (
              <div
                key={tagDoc.id}
                onClick={() => handleSelectTag(tagDoc)}
                onMouseEnter={() => setActiveIndex(index)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '7px 10px',
                  borderRadius: '6px',
                  background: isHighlighted
                    ? 'var(--theme-elevation-100, #eff6ff)'
                    : 'transparent',
                  cursor: 'pointer',
                  fontSize: '12.5px',
                  color: 'var(--theme-text, #0f172a)',
                  transition: 'background 0.1s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {tagDoc.color ? (
                    <span
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        backgroundColor: tagDoc.color,
                        flexShrink: 0,
                      }}
                    />
                  ) : (
                    <HashIcon
                      size={12}
                      style={{
                        color: 'var(--theme-elevation-400, #94a3b8)',
                      }}
                    />
                  )}
                  <span style={{ fontWeight: 500 }}>{tagDoc.tag}</span>
                  {tagDoc.label && tagDoc.label !== tagDoc.tag && (
                    <span
                      style={{
                        fontSize: '11px',
                        color: 'var(--theme-elevation-500, #64748b)',
                      }}
                    >
                      ({tagDoc.label})
                    </span>
                  )}
                </div>

                <span
                  style={{
                    fontSize: '10.5px',
                    color: 'var(--theme-elevation-400, #94a3b8)',
                    fontFamily: 'monospace',
                  }}
                >
                  #{tagDoc.slug}
                </span>
              </div>
            )
          })}

          {/* "+ Create '...'" option when input doesn't exactly match any tag */}
          {showCreateOption && (
            <div
              onClick={() => handleCreateAndAdd(inputValue)}
              onMouseEnter={() => setActiveIndex(results.length)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 10px',
                borderRadius: '6px',
                marginTop: results.length > 0 ? '4px' : '0',
                borderTop:
                  results.length > 0
                    ? '1px dashed var(--theme-elevation-200, #e2e8f0)'
                    : 'none',
                background:
                  activeIndex === results.length
                    ? 'var(--theme-elevation-100, #f0fdf4)'
                    : 'transparent',
                cursor: 'pointer',
                fontSize: '12.5px',
                color: 'var(--theme-primary-500, #2563eb)',
                fontWeight: 500,
                transition: 'background 0.1s ease',
              }}
            >
              <PlusIcon style={{ fontSize: '13px' }} />
              <span>
                Create new tag: <strong>"{inputValue.trim()}"</strong>
              </span>
            </div>
          )}
        </div>
      )}

      {/* ── Description text ────────────────────────────────────────── */}
      {displayDesc && (
        <p
          style={{
            margin: '5px 0 0',
            fontSize: '11px',
            color: 'var(--theme-elevation-500, #64748b)',
          }}
        >
          {displayDesc}
        </p>
      )}
    </div>
  )
}

export default TagField
