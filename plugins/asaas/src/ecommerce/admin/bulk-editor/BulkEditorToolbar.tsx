'use client'

import React, { useState, useRef, useEffect, useMemo } from 'react'
import {
  Search,
  RefreshCw,
  Tag,
  Globe,
  Package,
  Coins,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Lock,
  X,
} from 'lucide-react'
import { getCurrencyMeta } from '../../../core/static/currencies'
import type { BulkFilterState, CategoryOption } from './types'
import { normalizeBulkCurrencyCode } from './types'

export interface ColumnDefinition {
  id: string
  label: string
}

export function getSpreadsheetColumns(activeCurrency = 'USD'): ColumnDefinition[] {
  const code = normalizeBulkCurrencyCode(activeCurrency)
  const symbol = getCurrencyMeta(code)?.symbol || code
  return [
    { id: 'title', label: 'Product / Variation Title' },
    { id: 'image', label: 'Thumbnail / Variation Image' },
    { id: 'gallery', label: 'Product Gallery' },
    { id: 'slug', label: 'Slug / Option' },
    { id: 'price', label: `Price (${symbol})` },
    { id: 'comparePrice', label: `Compare-at Price (${symbol})` },
    { id: 'inventory', label: 'Stock / Inventory' },
    { id: 'status', label: 'Publish Status' },
    { id: 'category', label: 'Categories' },
    { id: 'shipping', label: 'Shipping Rule' },
  ]
}

export const ALL_SPREADSHEET_COLUMNS: ColumnDefinition[] = getSpreadsheetColumns('USD')

export const OPTIONAL_SPREADSHEET_COLUMNS: ColumnDefinition[] = ALL_SPREADSHEET_COLUMNS.filter(
  (c) => c.id !== 'title',
)

interface BulkEditorToolbarProps {
  filters: BulkFilterState
  onFilterChange: (newFilters: Partial<BulkFilterState>) => void
  categories: CategoryOption[]
  totalDocs: number
  totalPages: number
  isLoading: boolean
  onRefresh: () => void
  dirtyCount: number
  visibleColumns: string[]
  onToggleColumn: (colId: string) => void
  activeCurrency?: string
  enabledCurrencies?: string[]
  onCurrencyChange?: (currency: string) => void
  hasProductsWithVariants?: boolean
  allVariationsCollapsed?: boolean
  onCollapseAllVariations?: () => void
  onExpandAllVariations?: () => void
  scopedProductTitle?: string | null
}

const BulkEditorToolbarComponent: React.FC<BulkEditorToolbarProps> = ({
  filters,
  onFilterChange,
  categories,
  totalDocs,
  totalPages,
  isLoading,
  onRefresh,
  dirtyCount,
  visibleColumns,
  onToggleColumn,
  activeCurrency = 'USD',
  enabledCurrencies = ['USD'],
  onCurrencyChange,
  hasProductsWithVariants,
  allVariationsCollapsed,
  onCollapseAllVariations,
  onExpandAllVariations,
  scopedProductTitle,
}) => {
  const [isColumnDropdownOpen, setIsColumnDropdownOpen] = useState(false)
  const [searchInput, setSearchInput] = useState(filters.search || '')
  const columnDropdownRef = useRef<HTMLDivElement>(null)

  // Synchronize local search input if external filter changes
  useEffect(() => {
    setSearchInput(filters.search || '')
  }, [filters.search])

  // 300ms debounce on search input to prevent firing redundant network requests per keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== (filters.search || '')) {
        onFilterChange({ search: searchInput, page: 1 })
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput, filters.search, onFilterChange])

  const resolvedCurrency = normalizeBulkCurrencyCode(activeCurrency)
  const currencyChoices = useMemo(() => {
    const seen = new Set<string>()
    const list: string[] = []
    for (const raw of enabledCurrencies) {
      const code = normalizeBulkCurrencyCode(raw)
      if (!seen.has(code)) {
        seen.add(code)
        list.push(code)
      }
    }
    if (!seen.has(resolvedCurrency)) {
      list.unshift(resolvedCurrency)
    }
    return list
  }, [enabledCurrencies, resolvedCurrency])

  const optionalColumns = useMemo(
    () => getSpreadsheetColumns(resolvedCurrency).filter((c) => c.id !== 'title'),
    [resolvedCurrency],
  )

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (columnDropdownRef.current && !columnDropdownRef.current.contains(e.target as Node)) {
        setIsColumnDropdownOpen(false)
      }
    }
    if (isColumnDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isColumnDropdownOpen])

  return (
    <div className="asaas-bulk-toolbar">
      {/* Top Controls Row */}
      <div className="asaas-bulk-toolbar-row">
        {/* Search */}
        <div className="asaas-bulk-search-box">
          <Search className="asaas-bulk-search-icon" style={{ width: '16px', height: '16px' }} />
          <input
            type="text"
            placeholder="Search products by title or slug..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="asaas-bulk-search-input"
          />
        </div>

        {/* Filter Pills, Currency Switcher & Column Selector */}
        <div className="asaas-bulk-filters-group">
          {filters.productId && (
            <div
              data-testid="bulk-editor-product-filter-chip"
              className="asaas-bulk-filter-pill"
              style={{
                background: 'var(--theme-elevation-100, #eff6ff)',
                borderColor: 'var(--theme-primary-300, #93c5fd)',
              }}
              title="Showing only the selected product and all of its variations"
            >
              <Package style={{ width: '14px', height: '14px', color: '#2563eb' }} />
              <span style={{ fontSize: '12.5px', fontWeight: 600 }}>
                Product: {scopedProductTitle || filters.productId}
              </span>
              <button
                type="button"
                data-testid="clear-product-filter-btn"
                aria-label="Clear product filter"
                title="Clear product filter to show all products"
                onClick={() => onFilterChange({ productId: undefined, page: 1 })}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'none',
                  border: 'none',
                  padding: '2px',
                  cursor: 'pointer',
                  color: 'inherit',
                  opacity: 0.75,
                }}
              >
                <X style={{ width: '13px', height: '13px' }} />
              </button>
            </div>
          )}

          {/* Active Editing Currency Selector */}
          {onCurrencyChange && currencyChoices.length > 0 && (
            <div
              className="asaas-bulk-filter-pill"
              title="Switch active pricing currency for bulk editing"
            >
              <Coins style={{ width: '15px', height: '15px', color: '#8b5cf6' }} />
              <select
                aria-label="Bulk editor active currency"
                value={resolvedCurrency}
                onChange={(e) => onCurrencyChange(normalizeBulkCurrencyCode(e.target.value))}
                className="asaas-bulk-filter-select"
                style={{ fontWeight: 700 }}
              >
                {currencyChoices.map((code) => {
                  const meta = getCurrencyMeta(code)
                  const symbol = meta?.symbol || code
                  return (
                    <option key={code} value={code}>
                      {symbol !== code ? `${code} (${symbol})` : code}
                    </option>
                  )
                })}
              </select>
            </div>
          )}

          {/* Category Filter */}
          <div className="asaas-bulk-filter-pill">
            <Tag
              style={{ width: '15px', height: '15px', color: 'var(--theme-primary-500, #3b82f6)' }}
            />
            <select
              value={filters.categoryId}
              onChange={(e) => onFilterChange({ categoryId: e.target.value, page: 1 })}
              className="asaas-bulk-filter-select"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.title}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="asaas-bulk-filter-pill">
            <Globe style={{ width: '15px', height: '15px', color: '#10b981' }} />
            <select
              value={filters.status}
              onChange={(e) =>
                onFilterChange({
                  status: e.target.value as BulkFilterState['status'],
                  page: 1,
                })
              }
              className="asaas-bulk-filter-select"
            >
              <option value="all">All Statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </div>

          {/* Stock Filter */}
          <div className="asaas-bulk-filter-pill">
            <Package style={{ width: '15px', height: '15px', color: '#f59e0b' }} />
            <select
              value={filters.stockStatus}
              onChange={(e) =>
                onFilterChange({
                  stockStatus: e.target.value as BulkFilterState['stockStatus'],
                  page: 1,
                })
              }
              className="asaas-bulk-filter-select"
            >
              <option value="all">All Stock Levels</option>
              <option value="in_stock">In Stock (&gt; 0)</option>
              <option value="low_stock">Low Stock (≤ 5)</option>
              <option value="out_of_stock">Out of Stock (0)</option>
            </select>
          </div>

          {/* Server-Side Sort Selector */}
          <div className="asaas-bulk-filter-pill" title="Sort products list">
            <ArrowUpDown style={{ width: '15px', height: '15px', color: '#6366f1' }} />
            <select
              value={filters.sort || '-createdAt'}
              onChange={(e) =>
                onFilterChange({
                  sort: e.target.value,
                  page: 1,
                })
              }
              className="asaas-bulk-filter-select"
              aria-label="Sort products by"
            >
              <option value="-createdAt">Newest First</option>
              <option value="createdAt">Oldest First</option>
              <option value="title">Title: A to Z</option>
              <option value="-title">Title: Z to A</option>
              <option value="-inventory">Stock: High to Low</option>
              <option value="inventory">Stock: Low to High</option>
              <option value={`priceIn${resolvedCurrency}`}>Price: Low to High</option>
              <option value={`-priceIn${resolvedCurrency}`}>Price: High to Low</option>
            </select>
          </div>

          {/* Column Visibility Selector Dropdown */}
          <div ref={columnDropdownRef} style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setIsColumnDropdownOpen(!isColumnDropdownOpen)}
              className="asaas-bulk-btn"
              style={{
                padding: '6px 12px',
                fontSize: '13px',
                background: isColumnDropdownOpen ? '#eff6ff' : 'var(--theme-elevation-0, #ffffff)',
                border: '1px solid var(--theme-elevation-250, #cbd5e1)',
                color: isColumnDropdownOpen ? '#1d4ed8' : 'inherit',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <SlidersHorizontal style={{ width: '14px', height: '14px' }} />
              <span>Columns ({visibleColumns.length})</span>
            </button>

            {isColumnDropdownOpen && (
              <div
                className="asaas-bulk-popover"
                style={{
                  top: '100%',
                  right: 0,
                  marginTop: '6px',
                  width: '240px',
                  padding: '10px',
                }}
              >
                <div
                  style={{
                    padding: '0 4px 6px 4px',
                    borderBottom: '1px solid var(--theme-elevation-150, #f1f5f9)',
                    marginBottom: '6px',
                  }}
                >
                  <p
                    style={{
                      margin: 0,
                      fontSize: '11px',
                      fontWeight: 700,
                      color: '#64748b',
                      textTransform: 'uppercase',
                    }}
                  >
                    Columns Config
                  </p>
                </div>

                {/* Permanent Title Column */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '6px 8px',
                    borderRadius: '6px',
                    fontSize: '13px',
                    background: 'var(--theme-elevation-100, #f1f5f9)',
                    color: 'var(--theme-elevation-700, #334155)',
                    marginBottom: '4px',
                  }}
                >
                  <span style={{ fontWeight: 600 }}>Product Title</span>
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '3px',
                      fontSize: '11px',
                      color: '#64748b',
                    }}
                  >
                    <Lock style={{ width: '11px', height: '11px' }} />
                    <span>Always On</span>
                  </span>
                </div>

                {/* Optional Columns */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  {optionalColumns.map((col) => {
                    const isChecked = visibleColumns.includes(col.id)
                    return (
                      <label
                        key={col.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '6px 8px',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '13px',
                          background: isChecked
                            ? 'var(--theme-elevation-50, #f8fafc)'
                            : 'transparent',
                          userSelect: 'none',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => onToggleColumn(col.id)}
                          style={{ cursor: 'pointer' }}
                        />
                        <span style={{ fontWeight: isChecked ? 600 : 400 }}>{col.label}</span>
                      </label>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Collapse / Expand Variations Button */}
          {hasProductsWithVariants && onCollapseAllVariations && onExpandAllVariations && (
            <button
              type="button"
              onClick={allVariationsCollapsed ? onExpandAllVariations : onCollapseAllVariations}
              className="asaas-bulk-btn"
              style={{
                padding: '6px 12px',
                fontSize: '13px',
                background: 'var(--theme-elevation-0, #ffffff)',
                border: '1px solid var(--theme-elevation-250, #cbd5e1)',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
              title={
                allVariationsCollapsed
                  ? 'Expand all product variations'
                  : 'Collapse all product variations'
              }
            >
              {allVariationsCollapsed ? (
                <>
                  <ChevronDown style={{ width: '14px', height: '14px', color: '#2563eb' }} />
                  <span>Expand Variations</span>
                </>
              ) : (
                <>
                  <ChevronUp style={{ width: '14px', height: '14px', color: '#64748b' }} />
                  <span>Collapse Variations</span>
                </>
              )}
            </button>
          )}

          {/* Refresh Button */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="asaas-bulk-btn asaas-bulk-btn-icon"
            title="Refresh product list"
          >
            <RefreshCw
              style={{ width: '16px', height: '16px' }}
              className={isLoading ? 'animate-spin' : ''}
            />
          </button>
        </div>
      </div>

      {/* Bottom Info Row */}
      <div className="asaas-bulk-toolbar-info">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span>
            Total: <strong>{totalDocs}</strong> {totalDocs === 1 ? 'product' : 'products'}
          </span>
          <span
            style={{
              fontSize: '11px',
              fontWeight: 600,
              padding: '2px 8px',
              borderRadius: '999px',
              background: 'var(--theme-elevation-100, #f1f5f9)',
              color: 'var(--theme-elevation-700, #334155)',
            }}
          >
            Editing prices in <strong>{resolvedCurrency}</strong>
          </span>
          {dirtyCount > 0 && (
            <span className="asaas-bulk-dirty-badge">
              <span className="asaas-bulk-dirty-dot" />
              <span>
                {dirtyCount} unsaved change{dirtyCount > 1 ? 's' : ''}
              </span>
            </span>
          )}
        </div>

        {/* Pagination */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span>Per page:</span>
            <select
              value={filters.limit}
              onChange={(e) => onFilterChange({ limit: Number(e.target.value), page: 1 })}
              style={{
                background: 'transparent',
                border: '1px solid var(--theme-elevation-200, #e2e8f0)',
                borderRadius: '6px',
                padding: '4px 6px',
                fontSize: '13px',
                color: 'inherit',
                cursor: 'pointer',
              }}
            >
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span>
              Page {filters.page} of {totalPages || 1}
            </span>
            <button
              type="button"
              disabled={filters.page <= 1 || isLoading}
              onClick={() => onFilterChange({ page: filters.page - 1 })}
              style={{
                background: 'none',
                border: 'none',
                cursor: filters.page <= 1 ? 'not-allowed' : 'pointer',
                opacity: filters.page <= 1 ? 0.4 : 1,
                padding: '3px',
                color: 'inherit',
              }}
            >
              <ChevronLeft style={{ width: '18px', height: '18px' }} />
            </button>
            <button
              type="button"
              disabled={filters.page >= totalPages || isLoading}
              onClick={() => onFilterChange({ page: filters.page + 1 })}
              style={{
                background: 'none',
                border: 'none',
                cursor: filters.page >= totalPages ? 'not-allowed' : 'pointer',
                opacity: filters.page >= totalPages ? 0.4 : 1,
                padding: '3px',
                color: 'inherit',
              }}
            >
              <ChevronRight style={{ width: '18px', height: '18px' }} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export const BulkEditorToolbar = React.memo(BulkEditorToolbarComponent)
