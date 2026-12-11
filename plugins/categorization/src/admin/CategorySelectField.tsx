'use client'

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import {
  useField } from '@payloadcms/ui'
import { getCategoriesHierarchyAdminAction } from '../categoryAdmin.action'
import type { CategoryTreeItem } from '../types'
import {
  Folder as FolderIcon,
  ChevronDown,
  ChevronUp,
  Search as SearchIcon,
  X as XIcon,
  Check as CheckIcon,
  Boxes,
  Package as PackageIcon,
  ShoppingBag,
  Smartphone,
  Laptop,
  Shirt,
  Coffee,
  Tag as TagIcon,
  Bookmark,
  Star as StarIcon,
  Heart as HeartIcon,
  Globe as GlobeIcon,
  Sparkles,
} from 'lucide-react'

// Icon preset mapper
const ICON_MAP: Record<
  string,
  React.ComponentType<{ className?: string; style?: React.CSSProperties }>
> = {
  FolderIcon,
  PackageIcon,
  ShoppingBag,
  Boxes,
  Smartphone,
  Laptop,
  Shirt,
  Coffee,
  TagIcon,
  Bookmark,
  StarIcon,
  HeartIcon,
  GlobeIcon,
  Sparkles,
}

function RenderCategoryIcon({ icon, className }: { icon?: any; className?: string }) {
  const iconKey = icon?.lucide || icon?.name || icon?.preset
  if (iconKey) {
    const stripped = String(iconKey).replace(/^Lu/, '')
    const resolvedKey =
      (ICON_MAP[iconKey] && iconKey) ||
      (ICON_MAP[stripped] && stripped) ||
      (ICON_MAP[stripped.replace(/Icon$/, '')] && stripped.replace(/Icon$/, '')) ||
      (ICON_MAP[`${stripped}Icon`] && `${stripped}Icon`)
    if (resolvedKey) {
      const IconComp = ICON_MAP[resolvedKey]
      return <IconComp className={className || 'size-3.5'} />
    }
  }
  return <FolderIcon className={className || 'size-3.5'} />
}

interface CategorySelectFieldClientProps {
  path: string
  label?: string | Record<string, string>
  required?: boolean
  readOnly?: boolean
  rootSlug?: string
  hasMany?: boolean
  description?: string | Record<string, string>
}

interface FlattenedOption {
  id: string
  title: string
  slug: string
  depth: number
  color?: string | null
  icon?: any
  parentId?: string | null
}

export function CategorySelectField(props: CategorySelectFieldClientProps) {
  const rawProps = props as any
  const path = props.path || rawProps.field?.name || 'categories'
  const rootSlug =
    props.rootSlug ||
    rawProps.clientProps?.rootSlug ||
    rawProps.field?.admin?.components?.Field?.clientProps?.rootSlug ||
    'products'
  const hasMany = props.hasMany ?? rawProps.clientProps?.hasMany ?? rawProps.field?.hasMany ?? true
  const label = props.label || rawProps.field?.label || 'Categories'
  const required = props.required ?? rawProps.field?.required ?? false
  const readOnly = props.readOnly ?? rawProps.field?.admin?.readOnly ?? false
  const description = props.description || rawProps.field?.admin?.description

  const { value, setValue } = useField<string | string[] | any>({ path })

  const [isOpen, setIsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [flattenedOptions, setFlattenedOptions] = useState<FlattenedOption[]>([])
  const [rootTitle, setRootTitle] = useState<string>(rootSlug)

  const containerRef = useRef<HTMLDivElement>(null)

  // Normalize selected IDs into a string array
  const selectedIds = useMemo<string[]>(() => {
    if (!value) return []
    if (Array.isArray(value)) {
      return value.map((item) =>
        typeof item === 'object' && item !== null ? String(item.id) : String(item),
      )
    }
    if (typeof value === 'object' && value !== null && 'id' in value) {
      return [String(value.id)]
    }
    return [String(value)]
  }, [value])

  // Load category tree for the rootSlug
  useEffect(() => {
    let isMounted = true
    async function loadTree() {
      setLoading(true)
      try {
        const res = await getCategoriesHierarchyAdminAction(rootSlug)
        if (res.success && res.data && isMounted) {
          if (res.data.selectedRoot?.title) {
            setRootTitle(res.data.selectedRoot.title)
          }

          // Flatten hierarchical tree into ordered options with depth indentation
          const flatList: FlattenedOption[] = []
          const traverse = (items: CategoryTreeItem[], currentDepth: number) => {
            for (const item of items) {
              flatList.push({
                id: String(item.id),
                title: item.title,
                slug: item.slug,
                depth: currentDepth,
                color: item.color || null,
                icon: item.icon || null,
                parentId: item.parent
                  ? typeof item.parent === 'string'
                    ? item.parent
                    : String((item.parent as any).id)
                  : null,
              })
              if (item.children && item.children.length > 0) {
                traverse(item.children, currentDepth + 1)
              }
            }
          }

          if (res.data.tree) {
            traverse(res.data.tree, 1)
          }
          setFlattenedOptions(flatList)
        }
      } catch (err) {
        console.error('Failed to load category field options:', err)
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    loadTree()
    return () => {
      isMounted = false
    }
  }, [rootSlug])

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

  // Toggle selection
  const handleToggleOption = useCallback(
    (id: string) => {
      if (readOnly) return

      if (hasMany) {
        let next: string[]
        if (selectedIds.includes(id)) {
          next = selectedIds.filter((item) => item !== id)
        } else {
          next = [...selectedIds, id]
        }
        setValue(next)
      } else {
        if (selectedIds.includes(id)) {
          setValue(null)
        } else {
          setValue(id)
        }
        setIsOpen(false)
      }
    },
    [selectedIds, hasMany, readOnly, setValue],
  )

  const handleRemove = useCallback(
    (id: string, e: React.MouseEvent) => {
      e.stopPropagation()
      if (readOnly) return
      if (hasMany) {
        setValue(selectedIds.filter((item) => item !== id))
      } else {
        setValue(null)
      }
    },
    [selectedIds, hasMany, readOnly, setValue],
  )

  const handleClearAll = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      if (readOnly) return
      setValue(hasMany ? [] : null)
    },
    [hasMany, readOnly, setValue],
  )

  // Filtered options based on search query
  const filteredOptions = useMemo(() => {
    if (!searchQuery.trim()) return flattenedOptions
    const q = searchQuery.toLowerCase().trim()
    return flattenedOptions.filter(
      (opt) => opt.title.toLowerCase().includes(q) || opt.slug.toLowerCase().includes(q),
    )
  }, [flattenedOptions, searchQuery])

  // Map of selected category objects for chip rendering
  const selectedCategories = useMemo(() => {
    return selectedIds
      .map((id) => flattenedOptions.find((opt) => opt.id === id))
      .filter(Boolean) as FlattenedOption[]
  }, [selectedIds, flattenedOptions])

  const displayLabel =
    typeof label === 'object' && label !== null
      ? label.en || Object.values(label)[0]
      : label || 'Categories'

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
      {/* ── Field Label & Scoped Root Badge ───────────────────────── */}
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
          <span>{displayLabel}</span>
          {required && <span style={{ color: '#ef4444' }}>*</span>}
        </label>

        <span
          style={{
            fontSize: '11px',
            color: 'var(--theme-elevation-600, #64748b)',
            background: 'var(--theme-elevation-100, #f1f5f9)',
            border: '1px solid var(--theme-elevation-200, #e2e8f0)',
            padding: '1px 7px',
            borderRadius: '9999px',
            fontWeight: 500,
          }}
        >
          Scoped to:{' '}
          <strong style={{ color: 'var(--theme-primary-500, #3b82f6)' }}>{rootTitle}</strong>
        </span>
      </div>

      {/* ── Input Box / Selected Tags Container ─────────────────────── */}
      <div
        onClick={() => !readOnly && setIsOpen((prev) => !prev)}
        style={{
          minHeight: '40px',
          padding: '5px 10px',
          borderRadius: '8px',
          border: isOpen
            ? '1.5px solid var(--theme-primary-500, #3b82f6)'
            : '1px solid var(--theme-elevation-200, #cbd5e1)',
          background: 'var(--theme-elevation-0, #ffffff)',
          cursor: readOnly ? 'default' : 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          boxShadow: isOpen ? '0 0 0 2px rgba(59, 130, 246, 0.15)' : 'none',
          transition: 'all 0.15s ease',
        }}
      >
        {/* Selected chips or placeholder */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '6px',
            flex: 1,
          }}
        >
          {loading ? (
            <span style={{ fontSize: '12px', color: 'var(--theme-elevation-400, #94a3b8)' }}>
              Loading categories...
            </span>
          ) : selectedCategories.length === 0 ? (
            <span style={{ fontSize: '13px', color: 'var(--theme-elevation-400, #94a3b8)' }}>
              Select {rootTitle.toLowerCase()} {hasMany ? 'categories...' : 'category...'}
            </span>
          ) : (
            selectedCategories.map((cat) => (
              <span
                key={cat.id}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '2px 8px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 500,
                  background: cat.color ? `${cat.color}15` : 'var(--theme-elevation-100, #f1f5f9)',
                  border: cat.color
                    ? `1px solid ${cat.color}40`
                    : '1px solid var(--theme-elevation-200, #e2e8f0)',
                  color: 'var(--theme-text, #0f172a)',
                }}
              >
                {cat.color && (
                  <span
                    style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      backgroundColor: cat.color,
                      display: 'inline-block',
                    }}
                  />
                )}
                <RenderCategoryIcon icon={cat.icon} />
                <span>{cat.title}</span>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={(e) => handleRemove(cat.id, e)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'transparent',
                      border: 'none',
                      padding: '0 2px',
                      cursor: 'pointer',
                      color: 'var(--theme-elevation-500, #64748b)',
                    }}
                    aria-label={`Remove ${cat.title}`}
                  >
                    <XIcon style={{ fontSize: '12px' }} />
                  </button>
                )}
              </span>
            ))
          )}
        </div>

        {/* Right arrow & clear actions */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            color: 'var(--theme-elevation-400, #94a3b8)',
          }}
        >
          {selectedIds.length > 0 && !readOnly && (
            <button
              type="button"
              onClick={handleClearAll}
              style={{
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--theme-elevation-400, #94a3b8)',
                padding: '2px',
                fontSize: '12px',
              }}
              title="Clear all selected"
            >
              <XIcon />
            </button>
          )}
          {isOpen ? (
            <ChevronUp style={{ fontSize: '16px' }} />
          ) : (
            <ChevronDown style={{ fontSize: '16px' }} />
          )}
        </div>
      </div>

      {/* ── Hierarchical Dropdown Menu ───────────────────────────────── */}
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            zIndex: 1000,
            background: 'var(--theme-elevation-0, #ffffff)',
            border: '1px solid var(--theme-elevation-200, #cbd5e1)',
            borderRadius: '10px',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
            padding: '8px',
            maxHeight: '320px',
            overflowY: 'auto',
          }}
        >
          {/* Search Box */}
          <div style={{ position: 'relative', marginBottom: '8px' }}>
            <SearchIcon
              style={{
                position: 'absolute',
                left: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--theme-elevation-400, #94a3b8)',
                fontSize: '14px',
              }}
            />
            <input
              type="text"
              placeholder={`Search ${rootTitle.toLowerCase()} categories...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                height: '32px',
                padding: '0 10px 0 30px',
                fontSize: '12px',
                borderRadius: '6px',
                border: '1px solid var(--theme-elevation-200, #cbd5e1)',
                background: 'var(--theme-elevation-50, #f8fafc)',
                color: 'var(--theme-text, #0f172a)',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>

          {/* Options List */}
          {filteredOptions.length === 0 ? (
            <div
              style={{
                padding: '16px',
                textAlign: 'center',
                fontSize: '12px',
                color: 'var(--theme-elevation-500, #64748b)',
              }}
            >
              {searchQuery
                ? 'No categories match your search.'
                : 'No categories available in this root.'}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {filteredOptions.map((opt) => {
                const isSelected = selectedIds.includes(opt.id)
                const indent = (opt.depth - 1) * 20

                return (
                  <div
                    key={opt.id}
                    onClick={() => handleToggleOption(opt.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '6px 10px',
                      paddingLeft: `${10 + indent}px`,
                      borderRadius: '6px',
                      background: isSelected
                        ? 'var(--theme-elevation-100, #eff6ff)'
                        : 'transparent',
                      cursor: 'pointer',
                      fontSize: '12.5px',
                      color: 'var(--theme-text, #0f172a)',
                      transition: 'background 0.1s ease',
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected) {
                        e.currentTarget.style.background = 'var(--theme-elevation-50, #f8fafc)'
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected) {
                        e.currentTarget.style.background = 'transparent'
                      }
                    }}
                  >
                    {/* Left details with hierarchy indicator */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                      {opt.depth > 1 && (
                        <span
                          style={{ color: 'var(--theme-elevation-400, #94a3b8)', fontSize: '11px' }}
                        >
                          ↳
                        </span>
                      )}

                      {opt.color ? (
                        <span
                          style={{
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            backgroundColor: opt.color,
                            flexShrink: 0,
                          }}
                        />
                      ) : (
                        <span
                          style={{
                            width: '6px',
                            height: '6px',
                            borderRadius: '50%',
                            backgroundColor: 'var(--theme-elevation-300, #cbd5e1)',
                            flexShrink: 0,
                          }}
                        />
                      )}

                      <span
                        style={{
                          color: 'var(--theme-elevation-600, #64748b)',
                          display: 'flex',
                          alignItems: 'center',
                        }}
                      >
                        <RenderCategoryIcon icon={opt.icon} />
                      </span>

                      <span
                        style={{
                          fontWeight: opt.depth === 1 ? 600 : 400,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {opt.title}
                      </span>

                      <span
                        style={{
                          fontSize: '10.5px',
                          color: 'var(--theme-elevation-500, #64748b)',
                          fontFamily: 'monospace',
                        }}
                      >
                        /{opt.slug}
                      </span>
                    </div>

                    {/* Right checkmark */}
                    {isSelected && (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'var(--theme-primary-500, #3b82f6)',
                          fontSize: '14px',
                          flexShrink: 0,
                        }}
                      >
                        <CheckIcon />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Description text */}
      {displayDesc && (
        <p
          style={{
            margin: '4px 0 0',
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

export default CategorySelectField
