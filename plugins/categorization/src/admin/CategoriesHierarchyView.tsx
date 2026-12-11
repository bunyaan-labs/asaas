'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import Link from 'next/link'
import './categories-admin.css'
import {
  getCategoriesHierarchyAdminAction as getCategoriesHierarchyAdminActionIcon,
  createCategoryAdminAction as createCategoryAdminActionIcon,
  updateCategoryAdminAction as updateCategoryAdminActionIcon,
  deleteCategoryAdminAction as deleteCategoryAdminActionIcon,
  } from '../categoryAdmin.action'
import type { CategoryAdminData,
  CategoryTreeItem } from '../types'
import {
  FolderTree as FolderTreeIcon,
  Folder as FolderIcon,
  FolderPlus,
  Plus as PlusIcon,
  Pencil,
  Trash2 as Trash2Icon,
  ChevronRight,
  ChevronDown,
  Search as SearchIcon,
  ExternalLink,
  Layers as LayersIcon,
  Tag as TagIcon,
  Boxes as BoxesIcon,
  Package as PackageIcon,
  ShoppingBag,
  Smartphone,
  Laptop as LaptopIcon,
  Shirt,
  Coffee,
  Globe as GlobeIcon,
  Sparkles,
  Bookmark as BookmarkIcon,
  Heart as HeartIcon,
  Star as StarIcon,
} from 'lucide-react'

// Icon preset options for easy 1-click selection in admin
const ICON_PRESETS = [
  { name: 'FolderIcon', icon: FolderIcon, label: 'Folder' },
  { name: 'PackageIcon', icon: PackageIcon, label: 'Package' },
  { name: 'ShoppingBag', icon: ShoppingBag, label: 'Shop' },
  { name: 'BoxesIcon', icon: BoxesIcon, label: 'Boxes' },
  { name: 'Smartphone', icon: Smartphone, label: 'Phone' },
  { name: 'LaptopIcon', icon: LaptopIcon, label: 'Laptop' },
  { name: 'Shirt', icon: Shirt, label: 'Apparel' },
  { name: 'Coffee', icon: Coffee, label: 'Home' },
  { name: 'TagIcon', icon: TagIcon, label: 'Tag' },
  { name: 'BookmarkIcon', icon: BookmarkIcon, label: 'Bookmark' },
  { name: 'StarIcon', icon: StarIcon, label: 'Star' },
  { name: 'HeartIcon', icon: HeartIcon, label: 'Heart' },
  { name: 'GlobeIcon', icon: GlobeIcon, label: 'Globe' },
  { name: 'Sparkles', icon: Sparkles, label: 'Sparkle' },
]

const COLOR_PRESETS = [
  '#3b82f6', // Blue
  '#6366f1', // Indigo
  '#8b5cf6', // Violet
  '#ec4899', // Pink
  '#f43f5e', // Rose
  '#ef4444', // Red
  '#f97316', // Orange
  '#eab308', // Yellow
  '#10b981', // Emerald
  '#14b8a6', // Teal
  '#06b6d4', // Cyan
  '#64748b', // Slate
]

// Render dynamic icon by name or fallback
function CategoryIcon({ icon, className }: { icon?: any; className?: string }) {
  if (!icon) return <FolderIcon className={className || ''} />

  const iconName = icon.lucide || icon.name || icon.preset
  if (iconName) {
    const normalized = String(iconName).replace(/^Lu/, '')
    const preset = ICON_PRESETS.find(
      (p) => p.name === iconName || p.name === normalized || p.name === `${normalized}Icon`,
    )
    if (preset) {
      const IconComponent = preset.icon
      return <IconComponent className={className || ''} />
    }
  }

  return <FolderIcon className={className || ''} />
}

export function CategoriesHierarchyView() {
  const [data, setData] = useState<CategoryAdminData | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedRootId, setSelectedRootId] = useState<string>('')
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({})

  // Dialog states
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState<any | null>(null)
  const [formTitle, setFormTitle] = useState('')
  const [formSlug, setFormSlug] = useState('')
  const [formParentId, setFormParentId] = useState<string>('none')
  const [formColor, setFormColor] = useState('')
  const [formIconName, setFormIconName] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  // Delete dialog state
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [categoryToDelete, setCategoryToDelete] = useState<any | null>(null)
  const [cascadeDelete, setCascadeDelete] = useState(true)

  // Load hierarchy data
  const loadData = useCallback(async (rootId?: string) => {
    setLoading(true)
    const res = await getCategoriesHierarchyAdminActionIcon(rootId)
    if (res.success && res.data) {
      setData(res.data)
      if (res.data.selectedRoot) {
        setSelectedRootId(String(res.data.selectedRoot.id))
      }
      // Auto expand all tree nodes initially
      const expandMap: Record<string, boolean> = {}
      const markExpanded = (items: CategoryTreeItem[]) => {
        items.forEach((item) => {
          expandMap[String(item.id)] = true
          if (item.children?.length) markExpanded(item.children)
        })
      }
      if (res.data.tree) markExpanded(res.data.tree)
      setExpandedNodes(expandMap)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    //eslint-disable-next-line
    loadData()
  }, [loadData])

  const handleRootChange = (rootId: string) => {
    setSelectedRootId(rootId)
    loadData(rootId)
  }

  // Toggle tree node expansion
  const toggleNode = (id: string) => {
    setExpandedNodes((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const expandAll = () => {
    if (!data?.tree) return
    const expandMap: Record<string, boolean> = {}
    const markExpanded = (items: CategoryTreeItem[]) => {
      items.forEach((item) => {
        expandMap[String(item.id)] = true
        if (item.children?.length) markExpanded(item.children)
      })
    }
    markExpanded(data.tree)
    setExpandedNodes(expandMap)
  }

  const collapseAll = () => {
    setExpandedNodes({})
  }

  // Form handlers
  const openCreateDialog = (parentId?: string | null) => {
    setEditingCategory(null)
    setFormTitle('')
    setFormSlug('')
    setFormParentId(parentId ? String(parentId) : selectedRootId || 'none')
    setFormColor('#3b82f6')
    setFormIconName('FolderIcon')
    setActionError(null)
    setIsFormOpen(true)
  }

  const openCreateRootDialog = () => {
    setEditingCategory(null)
    setFormTitle('')
    setFormSlug('')
    setFormParentId('none')
    setFormColor('#6366f1')
    setFormIconName('BoxesIcon')
    setActionError(null)
    setIsFormOpen(true)
  }

  const openEditDialog = (category: any) => {
    setEditingCategory(category)
    setFormTitle(category.title || '')
    setFormSlug(category.slug || '')
    const parentId =
      typeof category.parent === 'string'
        ? category.parent
        : category.parent?.id
          ? String(category.parent.id)
          : 'none'
    setFormParentId(parentId)
    setFormColor(category.color || '#3b82f6')
    setFormIconName(category.icon?.lucide || category.icon?.name || 'FolderIcon')
    setActionError(null)
    setIsFormOpen(true)
  }

  const openDeleteDialog = (category: any) => {
    setCategoryToDelete(category)
    setCascadeDelete(true)
    setIsDeleteOpen(true)
  }

  const handleTitleChange = (val: string) => {
    setFormTitle(val)
    if (!editingCategory) {
      setFormSlug(
        val
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, ''),
      )
    }
  }

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formTitle.trim()) {
      setActionError('Category title is required.')
      return
    }

    setIsSubmitting(true)
    setActionError(null)

    const payloadData = {
      title: formTitle.trim(),
      slug: formSlug.trim() || undefined,
      parentId: formParentId === 'none' ? null : formParentId,
      color: formColor || null,
      icon: formIconName ? { type: 'lucide', lucide: formIconName, name: formIconName } : undefined,
    }

    try {
      if (editingCategory) {
        const res = await updateCategoryAdminActionIcon(String(editingCategory.id), payloadData)
        if (!res.success) throw new Error(res.error || 'Failed to update category')
      } else {
        const res = await createCategoryAdminActionIcon(payloadData)
        if (!res.success) throw new Error(res.error || 'Failed to create category')
      }

      setIsFormOpen(false)
      await loadData(selectedRootId)
    } catch (err: any) {
      setActionError(err.message || 'An error occurred.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeleteConfirm = async () => {
    if (!categoryToDelete) return
    setIsSubmitting(true)
    try {
      const res = await deleteCategoryAdminActionIcon(String(categoryToDelete.id), {
        cascade: cascadeDelete,
      })
      if (!res.success) throw new Error(res.error || 'Failed to delete category')
      setIsDeleteOpen(false)
      await loadData(selectedRootId)
    } catch (err: any) {
      alert(`Error deleting category: ${err.message}`)
    } finally {
      setIsSubmitting(false)
    }
  }

  // Filter tree nodes by search query
  const filteredTree = useMemo(() => {
    if (!data?.tree) return []
    if (!searchQuery.trim()) return data.tree

    const q = searchQuery.toLowerCase().trim()

    const filterNode = (node: CategoryTreeItem): CategoryTreeItem | null => {
      const titleMatch = node.title.toLowerCase().includes(q)
      const slugMatch = node.slug.toLowerCase().includes(q)
      const filteredChildren = (node.children || [])
        .map(filterNode)
        .filter(Boolean) as CategoryTreeItem[]

      if (titleMatch || slugMatch || filteredChildren.length > 0) {
        return {
          ...node,
          children: filteredChildren,
        }
      }
      return null
    }

    return data.tree.map(filterNode).filter(Boolean) as CategoryTreeItem[]
  }, [data, searchQuery])

  // Flat list of parent options for the dropdown
  const availableParentOptions = useMemo(() => {
    if (!data?.allCategories) return []
    if (!editingCategory) return data.allCategories

    const editingId = String(editingCategory.id)
    return data.allCategories.filter((c) => c.id !== editingId)
  }, [data, editingCategory])

  // Recursive Tree Node Renderer
  const renderTreeNode = (node: CategoryTreeItem, index: number) => {
    const hasChildren = Boolean(node.children && node.children.length > 0)
    const isExpanded = expandedNodes[String(node.id)] ?? true
    const depth = node.depth ?? 1
    const paddingLeft = `${(depth - 1) * 28}px`

    return (
      <div key={node.id} className="cat-node-wrapper">
        {/* Tree Connector Line */}
        {depth > 1 && (
          <div className="cat-tree-connector" style={{ left: `${(depth - 1) * 28 - 14}px` }} />
        )}

        {/* Node Card Row */}
        <div className="cat-node-row" style={{ marginLeft: paddingLeft }}>
          {/* Left info */}
          <div className="cat-node-left">
            {hasChildren ? (
              <button
                type="button"
                onClick={() => toggleNode(String(node.id))}
                className="cat-node-toggle-btn"
                aria-label={isExpanded ? 'Collapse' : 'Expand'}
              >
                {isExpanded ? <ChevronDown /> : <ChevronRight />}
              </button>
            ) : (
              <div className="cat-node-dot">
                <span />
              </div>
            )}

            {/* Color Swatch & Icon */}
            <div
              className="cat-node-icon"
              style={{
                backgroundColor: node.color ? `${node.color}18` : undefined,
                borderColor: node.color ? `${node.color}50` : undefined,
                color: node.color || 'inherit',
              }}
            >
              <CategoryIcon icon={node.icon} />
            </div>

            {/* Title & Slug */}
            <div className="cat-node-content">
              <div className="cat-node-title-line">
                <span className="cat-node-title">{node.title}</span>
                <span className="cat-tag-badge cat-tag-mono">/{node.slug}</span>
                {node.color && (
                  <span
                    style={{
                      display: 'inline-block',
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      backgroundColor: node.color,
                    }}
                    title={`Color: ${node.color}`}
                  />
                )}
              </div>
              <div className="cat-node-submeta">
                <span>ID: {String(node.id).slice(-6)}</span>
                {hasChildren && (
                  <>
                    <span>•</span>
                    <strong style={{ color: 'var(--theme-primary-500, #3b82f6)' }}>
                      {node.children!.length}{' '}
                      {node.children!.length === 1 ? 'sub-item' : 'sub-items'}
                    </strong>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Actions */}
          <div className="cat-node-actions">
            {/* Add Subcategory */}
            <button
              type="button"
              onClick={() => openCreateDialog(String(node.id))}
              className="cat-btn cat-btn-ghost"
              title="Add child category under this item"
            >
              <PlusIcon />
              <span>Add Child</span>
            </button>

            {/* Edit */}
            <button
              type="button"
              onClick={() => openEditDialog(node)}
              className="cat-btn cat-btn-ghost"
              title="Edit category details"
            >
              <Pencil />
            </button>

            {/* Open in Payload standard editor */}
            <Link
              href={`/admin/collections/categories/${node.id}`}
              className="cat-btn cat-btn-ghost"
              title="Open full Payload document"
            >
              <ExternalLink />
            </Link>

            {/* Delete */}
            <button
              type="button"
              onClick={() => openDeleteDialog(node)}
              className="cat-btn cat-btn-ghost cat-btn-danger"
              title="Delete category"
            >
              <Trash2Icon />
            </button>
          </div>
        </div>

        {/* Children Subtree */}
        {hasChildren && isExpanded && (
          <div style={{ marginTop: '4px', marginBottom: '4px' }}>
            {node.children!.map((child, cIdx) => renderTreeNode(child, cIdx))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="cat-admin-container">
      {/* ── Top Header & Title ──────────────────────────────────────── */}
      <div className="cat-admin-header">
        <div className="cat-admin-header-title-group">
          <div className="cat-admin-header-icon">
            <FolderTreeIcon />
          </div>
          <div className="cat-admin-header-text">
            <h1>Category Hierarchy Manager</h1>
            <p>
              Select a root category to view, organize, and manage its nested hierarchical tree.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="cat-admin-actions">
          <button type="button" onClick={openCreateRootDialog} className="cat-btn cat-btn-primary">
            <FolderPlus />
            <span>New Root Category</span>
          </button>
        </div>
      </div>

      {/* ── Root Selector & Search Toolbar ──────────────────────────── */}
      <div className="cat-admin-toolbar">
        {/* Root Category Dropdown */}
        <div className="cat-toolbar-field">
          <label htmlFor="cat-root-select">Root Category:</label>
          <select
            id="cat-root-select"
            value={selectedRootId}
            onChange={(e) => handleRootChange(e.target.value)}
            className="cat-select"
          >
            {data?.rootCategories?.map((root) => (
              <option key={root.id} value={root.id}>
                {root.title} ({root.descendantCount} items)
              </option>
            ))}
          </select>
        </div>

        {/* Search filter in tree */}
        <div className="cat-search-box">
          <SearchIcon className="cat-search-icon" />
          <input
            type="text"
            placeholder="Filter categories by name or slug..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button type="button" onClick={() => setSearchQuery('')} className="cat-search-clear">
              Clear
            </button>
          )}
        </div>

        {/* Expand / Collapse Actions */}
        <div className="cat-toolbar-controls">
          <button
            type="button"
            onClick={expandAll}
            className="cat-btn cat-btn-ghost"
            title="Expand All"
          >
            Expand All
          </button>
          <span style={{ color: 'var(--theme-elevation-200, #cbd5e1)' }}>|</span>
          <button
            type="button"
            onClick={collapseAll}
            className="cat-btn cat-btn-ghost"
            title="Collapse All"
          >
            Collapse All
          </button>
        </div>
      </div>

      {/* ── Main Hierarchy View Content ─────────────────────────────── */}
      {loading ? (
        <div className="cat-empty-state">
          <div style={{ fontSize: '24px', marginBottom: '8px' }}>⏳</div>
          <p>Loading category hierarchy...</p>
        </div>
      ) : !data?.selectedRoot ? (
        <div className="cat-empty-state">
          <FolderIcon />
          <h4>No Root Categories Found</h4>
          <p>
            Create your first root category (e.g. Products, Posts, Services) to start building a
            hierarchy.
          </p>
          <button type="button" onClick={openCreateRootDialog} className="cat-btn cat-btn-primary">
            <FolderPlus />
            <span>Create Root Category</span>
          </button>
        </div>
      ) : (
        <div>
          {/* ── Root Item Banner Card ───────────────────────────────── */}
          <div className="cat-root-banner">
            <div className="cat-root-banner-info">
              <div
                className="cat-root-icon-badge"
                style={{
                  backgroundColor: data.selectedRoot.color
                    ? `${data.selectedRoot.color}20`
                    : undefined,
                  borderColor: data.selectedRoot.color ? `${data.selectedRoot.color}60` : undefined,
                  color: data.selectedRoot.color || 'inherit',
                }}
              >
                <CategoryIcon icon={data.selectedRoot.icon} />
              </div>
              <div>
                <div className="cat-root-title-row">
                  <h2>{data.selectedRoot.title}</h2>
                  <span className="cat-tag-badge cat-tag-root">Root Container</span>
                  <span className="cat-tag-badge cat-tag-mono">/{data.selectedRoot.slug}</span>
                </div>
                <div className="cat-root-meta">
                  Root ID: {String(data.selectedRoot.id)} • Total Subcategories:{' '}
                  {data.tree?.length || 0} direct children
                </div>
              </div>
            </div>

            {/* Root Actions */}
            <div className="cat-root-actions">
              <button
                type="button"
                onClick={() => openCreateDialog(String(data.selectedRoot!.id))}
                className="cat-btn cat-btn-outline"
              >
                <PlusIcon />
                <span>Add Subcategory</span>
              </button>
              <button
                type="button"
                onClick={() => openEditDialog(data.selectedRoot)}
                className="cat-btn cat-btn-outline"
              >
                <Pencil />
                <span>Edit Root</span>
              </button>
              <button
                type="button"
                onClick={() => openDeleteDialog(data.selectedRoot)}
                className="cat-btn cat-btn-ghost cat-btn-danger"
              >
                <Trash2Icon />
              </button>
            </div>
          </div>

          {/* ── Subcategories Tree Card ─────────────────────────────── */}
          <div className="cat-tree-card">
            <div className="cat-tree-card-header">
              <h3>
                <LayersIcon />
                <span>Hierarchical Subcategories Tree ({filteredTree.length})</span>
              </h3>
              {searchQuery && (
                <span style={{ fontSize: '12px', color: 'var(--theme-elevation-500, #64748b)' }}>
                  Matching &ldquo;{searchQuery}&rdquo;
                </span>
              )}
            </div>

            {filteredTree.length === 0 ? (
              <div className="cat-empty-state">
                <FolderIcon />
                <h4>
                  {searchQuery
                    ? 'No categories match your search filter.'
                    : 'No subcategories yet.'}
                </h4>
                <p>
                  {searchQuery
                    ? 'Try clearing the search query to view all categories.'
                    : `Add your first subcategory under "${data.selectedRoot.title}".`}
                </p>
                {!searchQuery && (
                  <button
                    type="button"
                    onClick={() => openCreateDialog(String(data.selectedRoot!.id))}
                    className="cat-btn cat-btn-outline"
                  >
                    <PlusIcon />
                    <span>Add First Subcategory</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="cat-tree-list">
                {filteredTree.map((childNode, idx) => renderTreeNode(childNode, idx))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Create / Edit Category Modal Dialog ─────────────────────── */}
      {isFormOpen && (
        <div className="cat-modal-overlay" onClick={() => setIsFormOpen(false)}>
          <div className="cat-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="cat-modal-header">
              <h3>
                {editingCategory
                  ? 'Edit Category'
                  : formParentId === 'none'
                    ? 'Create Root Category'
                    : 'Add New Subcategory'}
              </h3>
              <p>
                {editingCategory
                  ? 'Update category title, slug, parent relationship, color, and icon.'
                  : 'Fill in category details. Setting parent to None creates a top-level Root Category.'}
              </p>
            </div>

            <form onSubmit={handleSaveCategory}>
              {actionError && <div className="cat-alert-error">{actionError}</div>}

              {/* Title */}
              <div className="cat-form-group">
                <label htmlFor="modal-cat-title">
                  Title <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  id="modal-cat-title"
                  type="text"
                  placeholder="e.g. Smart Watches, Electronics"
                  value={formTitle}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  className="cat-form-input"
                  required
                />
              </div>

              {/* Slug */}
              <div className="cat-form-group">
                <label htmlFor="modal-cat-slug">
                  Slug <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  id="modal-cat-slug"
                  type="text"
                  placeholder="e.g. smart-watches"
                  value={formSlug}
                  onChange={(e) => setFormSlug(e.target.value)}
                  className="cat-form-input"
                  required
                />
              </div>

              {/* Parent Category Selector */}
              <div className="cat-form-group">
                <label htmlFor="modal-cat-parent">Parent Category</label>
                <select
                  id="modal-cat-parent"
                  value={formParentId}
                  onChange={(e) => setFormParentId(e.target.value)}
                  className="cat-select"
                >
                  <option value="none">None (Root Category)</option>
                  {availableParentOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.parentId ? `↳ ${opt.title}` : `📦 ${opt.title} (Root)`}
                    </option>
                  ))}
                </select>
              </div>

              {/* Color Picker & Presets */}
              <div className="cat-form-group">
                <label>Color Tag</label>
                <div className="cat-color-row">
                  <input
                    type="color"
                    value={formColor || '#3b82f6'}
                    onChange={(e) => setFormColor(e.target.value)}
                  />
                  <input
                    type="text"
                    value={formColor}
                    onChange={(e) => setFormColor(e.target.value)}
                    placeholder="#3b82f6"
                    className="cat-form-input"
                    style={{ fontFamily: 'monospace', textTransform: 'uppercase' }}
                  />
                </div>
                {/* Preset swatches */}
                <div className="cat-presets-wrap">
                  {COLOR_PRESETS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setFormColor(color)}
                      className="cat-color-swatch-btn"
                      style={{
                        backgroundColor: color,
                        outline:
                          formColor.toLowerCase() === color.toLowerCase()
                            ? '2px solid var(--theme-primary-500, #3b82f6)'
                            : 'none',
                        outlineOffset: '2px',
                      }}
                      aria-label={`Select color ${color}`}
                    />
                  ))}
                </div>
              </div>

              {/* Icon Picker & Presets */}
              <div className="cat-form-group">
                <label>Icon</label>
                <input
                  type="text"
                  value={formIconName}
                  onChange={(e) => setFormIconName(e.target.value)}
                  placeholder="e.g. PackageIcon, Smartphone"
                  className="cat-form-input"
                  style={{ fontFamily: 'monospace' }}
                />
                {/* Preset icons */}
                <div className="cat-presets-wrap">
                  {ICON_PRESETS.map((p) => {
                    const IconComp = p.icon
                    const isSelected = formIconName === p.name
                    return (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => setFormIconName(p.name)}
                        className={`cat-icon-btn ${isSelected ? 'cat-icon-btn-selected' : ''}`}
                        title={p.label}
                      >
                        <IconComp />
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="cat-modal-footer">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  disabled={isSubmitting}
                  className="cat-btn cat-btn-outline"
                >
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="cat-btn cat-btn-primary">
                  {isSubmitting
                    ? 'Saving...'
                    : editingCategory
                      ? 'Save Changes'
                      : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Delete Confirmation Modal Dialog ────────────────────────── */}
      {isDeleteOpen && (
        <div className="cat-modal-overlay" onClick={() => setIsDeleteOpen(false)}>
          <div
            className="cat-modal-card"
            style={{ maxWidth: '440px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cat-modal-header">
              <h3 style={{ color: '#dc2626' }}>
                Delete Category &ldquo;{categoryToDelete?.title}&rdquo;?
              </h3>
              <p>
                This action cannot be undone. Are you sure you want to remove this category from the
                database?
              </p>
            </div>

            <div
              style={{
                margin: '16px 0',
                padding: '12px',
                background: 'var(--theme-elevation-50, #f8fafc)',
                borderRadius: '8px',
                border: '1px solid var(--theme-elevation-150, #e2e8f0)',
              }}
            >
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                  cursor: 'pointer',
                  fontSize: '13px',
                }}
              >
                <input
                  type="checkbox"
                  checked={cascadeDelete}
                  onChange={(e) => setCascadeDelete(e.target.checked)}
                  style={{ marginTop: '2px' }}
                />
                <div>
                  <strong>Cascade delete all child subcategories</strong>
                  <div
                    style={{
                      fontSize: '11px',
                      color: 'var(--theme-elevation-600, #64748b)',
                      marginTop: '2px',
                    }}
                  >
                    When checked, all nested subcategories under this item will also be deleted. If
                    unchecked, children will be reparented.
                  </div>
                </div>
              </label>
            </div>

            <div className="cat-modal-footer">
              <button
                type="button"
                onClick={() => setIsDeleteOpen(false)}
                disabled={isSubmitting}
                className="cat-btn cat-btn-outline"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={isSubmitting}
                className="cat-btn cat-btn-danger-solid"
              >
                {isSubmitting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default CategoriesHierarchyView
