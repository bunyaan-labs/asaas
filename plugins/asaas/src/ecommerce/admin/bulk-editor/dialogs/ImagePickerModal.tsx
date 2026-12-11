'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import {
  Image as ImageIcon,
  Upload,
  Search,
  Trash2,
  Check,
  Loader2,
  X,
  Plus,
  Sparkles,
} from 'lucide-react'
import type { BulkMediaItem, MediaOption, SpreadsheetProductRow } from '../types'
import {
  getBulkProductMediaAction,
  uploadBulkProductMediaAction,
} from '../../../actions/bulkProducts.action'

const MEDIA_CACHE = new Map<string, { at: number; docs: MediaOption[] }>()
const INFLIGHT_MEDIA = new Map<string, Promise<MediaOption[]>>()
const MEDIA_CACHE_TTL_MS = 300_000 // 5 minutes

interface ImagePickerModalProps {
  isOpen: boolean
  row: SpreadsheetProductRow | null
  mode?: 'primary' | 'gallery'
  onClose: () => void
  onSelectImage: (media: BulkMediaItem | null) => void
  onSelectGallery?: (items: BulkMediaItem[]) => void
}

const ImagePickerModalComponent: React.FC<ImagePickerModalProps> = ({
  isOpen,
  row,
  mode = 'primary',
  onClose,
  onSelectImage,
  onSelectGallery,
}) => {
  const isGalleryMode = mode === 'gallery' && Boolean(row && !row.isVariant)
  const [activeTab, setActiveTab] = useState<'upload' | 'library'>('upload')
  const [mediaList, setMediaList] = useState<MediaOption[]>([])
  const [selectedMedia, setSelectedMedia] = useState<MediaOption | null>(null)
  const [galleryItems, setGalleryItems] = useState<BulkMediaItem[]>([])
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [isLoadingMedia, setIsLoadingMedia] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  // 300ms debounce on media search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    if (!isOpen || !row) {
      setPreviewUrl(null)
      setSelectedMedia(null)
      setGalleryItems([])
      return
    }
    if (isGalleryMode) {
      setPreviewUrl(null)
      setSelectedMedia(null)
      setGalleryItems(Array.isArray(row.gallery) ? [...row.gallery] : [])
      return
    }
    const primaryMedia = row.isVariant ? row.image : row.thumbnail
    if (primaryMedia) {
      setPreviewUrl(primaryMedia.thumbnailURL || primaryMedia.url || null)
      setSelectedMedia({
        id: primaryMedia.id,
        url: primaryMedia.url,
        thumbnailURL: primaryMedia.thumbnailURL,
        alt: primaryMedia.alt,
        filename: primaryMedia.filename,
      })
    } else {
      setPreviewUrl(null)
      setSelectedMedia(null)
    }
    setGalleryItems([])
  }, [isOpen, row, isGalleryMode])

  const loadMedia = useCallback(async (query: string) => {
    const cacheKey = `${query.trim()}|32`
    const cached = MEDIA_CACHE.get(cacheKey)

    if (cached && Date.now() - cached.at < MEDIA_CACHE_TTL_MS) {
      setMediaList(cached.docs)
      setIsLoadingMedia(false)
      return
    }

    setIsLoadingMedia(true)
    try {
      let pendingPromise = INFLIGHT_MEDIA.get(cacheKey)
      if (!pendingPromise) {
        pendingPromise = getBulkProductMediaAction({ search: query, limit: 32 }).then((res: any) => {
          const docs: MediaOption[] = res.success && res.media ? (res.media.docs as MediaOption[]) : []
          MEDIA_CACHE.set(cacheKey, { at: Date.now(), docs })
          INFLIGHT_MEDIA.delete(cacheKey)
          return docs
        })
        INFLIGHT_MEDIA.set(cacheKey, pendingPromise)
      }

      const docs = (await pendingPromise) || []
      setMediaList(docs)
    } catch {
      // ignore
    } finally {
      setIsLoadingMedia(false)
    }
  }, [])

  useEffect(() => {
    if (isOpen && activeTab === 'library') {
      loadMedia(debouncedSearch)
    }
  }, [isOpen, activeTab, debouncedSearch, loadMedia])

  const handleFileUpload = async (file: File) => {
    if (!file || !file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file.')
      return
    }

    setIsUploading(true)
    setUploadError(null)

    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('alt', file.name.replace(/\.[^/.]+$/, ''))

      const res = await uploadBulkProductMediaAction(formData)
      if (res.success && res.media) {
        MEDIA_CACHE.clear()
        const uploaded: BulkMediaItem = {
          id: res.media.id,
          url: res.media.url || res.media.thumbnailURL || '',
          thumbnailURL: res.media.thumbnailURL || res.media.url || '',
          alt: res.media.alt || file.name,
          filename: res.media.filename,
        }
        if (isGalleryMode) {
          setGalleryItems((prev) =>
            prev.some((item) => item.id === uploaded.id) ? prev : [...prev, uploaded],
          )
        } else {
          onSelectImage(uploaded)
          onClose()
        }
      } else {
        setUploadError(res.error || 'Failed to upload image')
      }
    } catch (err: any) {
      setUploadError(err?.message || 'Error uploading file')
    } finally {
      setIsUploading(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleFileUpload(file)
  }

  const handleToggleGalleryMedia = (item: MediaOption) => {
    setGalleryItems((prev) => {
      if (prev.some((g) => g.id === item.id)) {
        return prev.filter((g) => g.id !== item.id)
      }
      return [
        ...prev,
        {
          id: item.id,
          url: item.url || item.thumbnailURL || '',
          thumbnailURL: item.thumbnailURL || item.url || '',
          alt: item.alt || item.filename,
          filename: item.filename,
        },
      ]
    })
  }

  const handleConfirmSelect = () => {
    if (isGalleryMode) {
      onSelectGallery?.(galleryItems)
      onClose()
      return
    }
    if (selectedMedia) {
      onSelectImage({
        id: selectedMedia.id,
        url: selectedMedia.url || selectedMedia.thumbnailURL || '',
        thumbnailURL: selectedMedia.thumbnailURL || selectedMedia.url || '',
        alt: selectedMedia.alt || selectedMedia.filename,
        filename: selectedMedia.filename,
      })
    }
    onClose()
  }

  const handleRemoveImage = () => {
    if (isGalleryMode) {
      setGalleryItems([])
      onSelectGallery?.([])
      onClose()
      return
    }
    onSelectImage(null)
    onClose()
  }

  if (!isOpen || !row) return null

  return (
    <div className="asaas-bulk-overlay" style={{ zIndex: 1000000 }}>
      <div
        className="asaas-bulk-modal"
        style={{
          width: '100%',
          maxWidth: '680px',
          height: 'auto',
          maxHeight: '88vh',
          borderRadius: '16px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4)',
        }}
      >
        {/* Modal Header */}
        <div className="asaas-bulk-header" style={{ padding: '16px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: '#dbeafe',
                color: '#2563eb',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <ImageIcon style={{ width: '18px', height: '18px' }} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>
                {isGalleryMode
                  ? 'Edit Product Gallery'
                  : row.isVariant
                    ? 'Edit Variation Image'
                    : 'Edit Product Thumbnail'}
              </h3>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                {isGalleryMode
                  ? `${row.title} (gallery)`
                  : row.isVariant
                    ? `↳ Variation: ${row.optionsTitle || row.title} (image)`
                    : `${row.title} (thumbnail)`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: '#94a3b8',
              padding: '4px',
            }}
          >
            <X style={{ width: '18px', height: '18px' }} />
          </button>
        </div>

        {/* Modal Body */}
        <div
          style={{
            padding: '20px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          {/* Gallery Selected Strip */}
          {isGalleryMode && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                background: 'var(--theme-elevation-50, #f8fafc)',
                border: '1px solid var(--theme-elevation-200, #e2e8f0)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: galleryItems.length > 0 ? '8px' : 0,
                  fontSize: '12px',
                  fontWeight: 600,
                }}
              >
                <span>Selected Gallery Images ({galleryItems.length})</span>
                {galleryItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setGalleryItems([])}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#dc2626',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    Clear Selection
                  </button>
                )}
              </div>
              {galleryItems.length === 0 ? (
                <p style={{ margin: '4px 0 0 0', fontSize: '11.5px', color: '#94a3b8' }}>
                  Upload images or pick multiple items from the Media Library below.
                </p>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {galleryItems.map((item, idx) => {
                    const thumb = item.thumbnailURL || item.url
                    return (
                      <div
                        key={item.id}
                        style={{
                          position: 'relative',
                          width: '52px',
                          height: '52px',
                          borderRadius: '8px',
                          overflow: 'hidden',
                          border: '1px solid var(--theme-elevation-250, #cbd5e1)',
                          background: '#ffffff',
                        }}
                      >
                        {thumb ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={thumb}
                            alt={item.alt || `Gallery ${idx + 1}`}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : null}
                        <button
                          type="button"
                          onClick={() =>
                            setGalleryItems((prev) => prev.filter((g) => g.id !== item.id))
                          }
                          aria-label="Remove from gallery"
                          style={{
                            position: 'absolute',
                            top: '2px',
                            right: '2px',
                            width: '16px',
                            height: '16px',
                            borderRadius: '50%',
                            border: 'none',
                            background: 'rgba(15, 23, 42, 0.78)',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '10px',
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        >
                          ×
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* Tab Navigation */}
          <div
            style={{
              display: 'flex',
              gap: '6px',
              padding: '4px',
              background: 'var(--theme-elevation-100, #f1f5f9)',
              borderRadius: '10px',
            }}
          >
            <button
              type="button"
              onClick={() => setActiveTab('upload')}
              style={{
                flex: 1,
                padding: '8px 14px',
                fontSize: '13px',
                fontWeight: 600,
                borderRadius: '8px',
                border: 'none',
                cursor: 'pointer',
                background:
                  activeTab === 'upload' ? 'var(--theme-elevation-0, #ffffff)' : 'transparent',
                color:
                  activeTab === 'upload'
                    ? 'var(--theme-text, #0f172a)'
                    : 'var(--theme-elevation-600, #64748b)',
                boxShadow: activeTab === 'upload' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                transition: 'all 0.15s ease',
              }}
            >
              <Upload style={{ width: '14px', height: '14px' }} />
              <span>Upload New Image</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('library')}
              style={{
                flex: 1,
                padding: '8px 14px',
                fontSize: '13px',
                fontWeight: 600,
                borderRadius: '8px',
                border: 'none',
                cursor: 'pointer',
                background:
                  activeTab === 'library' ? 'var(--theme-elevation-0, #ffffff)' : 'transparent',
                color:
                  activeTab === 'library'
                    ? 'var(--theme-text, #0f172a)'
                    : 'var(--theme-elevation-600, #64748b)',
                boxShadow: activeTab === 'library' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                transition: 'all 0.15s ease',
              }}
            >
              <ImageIcon style={{ width: '14px', height: '14px' }} />
              <span>Choose From Media Library</span>
            </button>
          </div>

          {/* Tab 1: Upload */}
          {activeTab === 'upload' && (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) handleFileUpload(file)
                }}
              />

              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setIsDragging(true)
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                style={{
                  padding: '40px 24px',
                  border: '2px dashed var(--theme-elevation-300, #cbd5e1)',
                  borderRadius: '14px',
                  textAlign: 'center',
                  cursor: 'pointer',
                  background: isDragging ? '#eff6ff' : 'var(--theme-elevation-50, #f8fafc)',
                  borderColor: isDragging ? '#3b82f6' : undefined,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '12px',
                  transition: 'all 0.2s ease',
                }}
              >
                {isUploading ? (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <Loader2
                      style={{ width: '28px', height: '28px', color: '#2563eb' }}
                      className="animate-spin"
                    />
                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#64748b' }}>
                      Uploading and linking image...
                    </span>
                  </div>
                ) : (
                  <>
                    <div
                      style={{
                        width: '48px',
                        height: '48px',
                        borderRadius: '12px',
                        background: '#dbeafe',
                        color: '#2563eb',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Plus style={{ width: '24px', height: '24px' }} />
                    </div>
                    <div>
                      <p style={{ margin: 0, fontSize: '14px', fontWeight: 700 }}>
                        Click to browse or drag & drop image here
                      </p>
                      <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#94a3b8' }}>
                        Supports PNG, JPG, JPEG, WEBP, SVG (Up to 20MB)
                      </p>
                    </div>
                  </>
                )}
              </div>

              {uploadError && (
                <p
                  style={{
                    margin: '8px 0 0 0',
                    color: '#ef4444',
                    fontSize: '12px',
                    textAlign: 'center',
                    fontWeight: 600,
                  }}
                >
                  {uploadError}
                </p>
              )}
            </div>
          )}

          {/* Tab 2: Media Library */}
          {activeTab === 'library' && (
            <div>
              {/* Search */}
              <div style={{ position: 'relative', marginBottom: '12px' }}>
                <Search
                  style={{
                    position: 'absolute',
                    left: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: '15px',
                    height: '15px',
                    color: '#94a3b8',
                  }}
                />
                <input
                  type="text"
                  placeholder="Search product media by filename or alt..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px 8px 34px',
                    fontSize: '13px',
                    borderRadius: '8px',
                    border: '1px solid var(--theme-elevation-250, #cbd5e1)',
                    background: 'var(--theme-elevation-0, #ffffff)',
                    color: 'inherit',
                    outline: 'none',
                  }}
                />
              </div>

              {/* Gallery Grid */}
              <div
                style={{
                  maxHeight: '260px',
                  overflowY: 'auto',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(5, 1fr)',
                  gap: '8px',
                  padding: '4px',
                }}
              >
                {isLoadingMedia ? (
                  <div
                    style={{
                      gridColumn: 'span 5',
                      textAlign: 'center',
                      padding: '36px',
                      color: '#94a3b8',
                      fontSize: '13px',
                    }}
                  >
                    <Loader2
                      style={{ width: '22px', height: '22px', margin: '0 auto 6px auto' }}
                      className="animate-spin text-blue-600"
                    />
                    <span>Loading media library...</span>
                  </div>
                ) : mediaList.length === 0 ? (
                  <div
                    style={{
                      gridColumn: 'span 5',
                      textAlign: 'center',
                      padding: '32px',
                      color: '#94a3b8',
                      fontSize: '13px',
                    }}
                  >
                    No media files found. Try uploading a new image.
                  </div>
                ) : (
                  mediaList.map((item) => {
                    const galleryIndex = isGalleryMode
                      ? galleryItems.findIndex((g) => g.id === item.id)
                      : -1
                    const isSelected = isGalleryMode
                      ? galleryIndex >= 0
                      : selectedMedia?.id === item.id
                    const itemUrl = item.thumbnailURL || item.url
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          isGalleryMode ? handleToggleGalleryMedia(item) : setSelectedMedia(item)
                        }
                        style={{
                          aspectRatio: '1/1',
                          borderRadius: '8px',
                          border: isSelected
                            ? '2.5px solid #2563eb'
                            : '1px solid var(--theme-elevation-200, #e2e8f0)',
                          background: 'var(--theme-elevation-100, #f1f5f9)',
                          padding: 0,
                          cursor: 'pointer',
                          overflow: 'hidden',
                          position: 'relative',
                          transition: 'all 0.15s ease',
                          boxShadow: isSelected ? '0 0 0 3px rgba(37, 99, 235, 0.2)' : 'none',
                        }}
                        title={item.alt || item.filename}
                      >
                        {itemUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={itemUrl}
                            alt={item.alt || 'Media'}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          <div
                            style={{
                              width: '100%',
                              height: '100%',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <ImageIcon
                              style={{ width: '18px', height: '18px', color: '#94a3b8' }}
                            />
                          </div>
                        )}
                        {isSelected && (
                          <div
                            style={{
                              position: 'absolute',
                              top: '4px',
                              right: '4px',
                              width: '18px',
                              height: '18px',
                              borderRadius: '50%',
                              background: '#2563eb',
                              color: '#fff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '10px',
                              fontWeight: 700,
                              boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                            }}
                          >
                            {isGalleryMode ? (
                              galleryIndex + 1
                            ) : (
                              <Check style={{ width: '11px', height: '11px' }} />
                            )}
                          </div>
                        )}
                      </button>
                    )
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div
          style={{
            padding: '14px 20px',
            borderTop: '1px solid var(--theme-elevation-200, #e2e8f0)',
            background: 'var(--theme-elevation-50, #f8fafc)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            {(isGalleryMode ? galleryItems.length > 0 : Boolean(previewUrl)) && (
              <button
                type="button"
                onClick={handleRemoveImage}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: '8px',
                  border: '1px solid #fecaca',
                  background: '#fef2f2',
                  color: '#dc2626',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Trash2 style={{ width: '13px', height: '13px' }} />
                <span>{isGalleryMode ? 'Clear Gallery' : 'Remove Image'}</span>
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={onClose}
              className="asaas-bulk-btn asaas-bulk-btn-discard"
              style={{ color: 'inherit' }}
            >
              Cancel
            </button>
            {(isGalleryMode || activeTab === 'library') && (
              <button
                type="button"
                onClick={handleConfirmSelect}
                disabled={!isGalleryMode && !selectedMedia}
                className="asaas-bulk-btn asaas-bulk-btn-primary"
                style={{ padding: '8px 18px', fontSize: '13px' }}
              >
                <Check style={{ width: '14px', height: '14px' }} />
                <span>
                  {isGalleryMode
                    ? `Apply Gallery (${galleryItems.length})`
                    : 'Apply Selected Image'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export const ImagePickerModal = React.memo(ImagePickerModalComponent)
