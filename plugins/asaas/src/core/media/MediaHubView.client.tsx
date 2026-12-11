'use client'

import React, { useMemo, useState } from 'react'
import {
  FolderOpen,
  Image as ImageIcon,
  FileText,
  Video,
  Music,
  Plus,
  ArrowRight,
  ArrowLeft,
  Search,
  Maximize2,
  Download,
  X,
  Layers,
  HardDrive,
} from 'lucide-react'
import './media-hub.scss'

export interface MediaHubFileItem {
  id: string
  filename: string
  url?: string
  thumbnailURL?: string
  mimeType: string
  filesize?: number
  alt?: string
  createdAt?: string
}

export interface MediaHubCollectionCard {
  slug: string
  label: string
  totalFiles: number
  recentFiles: MediaHubFileItem[]
  listUrl: string
  createUrl: string
}

export interface MediaHubViewClientProps {
  collections: MediaHubCollectionCard[]
  totalCollections: number
  totalFiles: number
  locale?: 'en' | 'ar'
}

export const MediaHubViewClient: React.FC<MediaHubViewClientProps> = ({
  collections,
  totalCollections,
  totalFiles,
  locale = 'en',
}) => {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedFile, setSelectedFile] = useState<MediaHubFileItem | null>(null)

  const isRtl = locale === 'ar'

  const t = useMemo(() => {
    return isRtl
      ? {
          badge: 'إدارة الوسائط والملفات',
          title: 'مركز الوسائط',
          subtitle:
            'تصفح وأدر جميع مجموعات الوسائط والملفات المرفوعة عبر المنصة في مكان واحد مركزي ومنظم.',
          totalCollectionsLabel: 'مجموعات الوسائط',
          totalFilesLabel: 'إجمالي الملفات',
          searchPlaceholder: 'البحث عن مجموعة وسائط...',
          showing: 'عرض',
          of: 'من أصل',
          collectionsWord: 'مجموعات',
          filesWord: 'ملف',
          recentFiles: 'أحدث الملفات المرفوعة',
          noFiles: 'لا توجد ملفات مرفوعة بعد',
          uploadFirst: 'رفع ملف الآن',
          uploadNew: 'رفع جديد',
          browse: 'تصفح المجموعة',
          noResultsTitle: 'لم يتم العثور على مجموعات مطابقة',
          noResultsText: 'يرجى تجربة كلمة بحث مختلفة.',
          download: 'تنزيل',
          close: 'إغلاق',
        }
      : {
          badge: 'Media & File Manager',
          title: 'Media Hub',
          subtitle:
            'Explore, monitor, and manage all media and upload collections across your platform from a single unified hub.',
          totalCollectionsLabel: 'Media Collections',
          totalFilesLabel: 'Total Uploaded Files',
          searchPlaceholder: 'Search media collections by name or slug...',
          showing: 'Showing',
          of: 'of',
          collectionsWord: 'collections',
          filesWord: 'files',
          recentFiles: 'Recent Uploads',
          noFiles: 'No files uploaded yet',
          uploadFirst: 'Upload a file',
          uploadNew: '+ Upload',
          browse: 'Browse Collection',
          noResultsTitle: 'No collections found',
          noResultsText: 'Try searching with a different term.',
          download: 'Download',
          close: 'Close',
        }
  }, [isRtl])

  // Filter collections by search query
  const filteredCollections = useMemo(() => {
    if (!searchQuery.trim()) return collections
    const q = searchQuery.toLowerCase().trim()
    return collections.filter(
      (col) => col.label.toLowerCase().includes(q) || col.slug.toLowerCase().includes(q),
    )
  }, [collections, searchQuery])

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return ''
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const getFileCategoryIcon = (mimeType = '') => {
    if (mimeType.startsWith('image/')) return <ImageIcon size={22} className="file-icon" />
    if (mimeType.startsWith('video/')) return <Video size={22} className="file-icon" />
    if (mimeType.startsWith('audio/')) return <Music size={22} className="file-icon" />
    return <FileText size={22} className="file-icon" />
  }

  const getFileExtension = (filename = '', mimeType = '') => {
    const ext = filename.split('.').pop()
    if (ext && ext.length <= 4) return ext.toUpperCase()
    if (mimeType.includes('/')) return mimeType.split('/')[1]?.toUpperCase() || 'FILE'
    return 'FILE'
  }

  const handleDownload = (file: MediaHubFileItem, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!file.url) return
    const link = document.createElement('a')
    link.href = file.url
    link.download = file.filename || 'download'
    link.target = '_blank'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="media-hub" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* ── Banner Header ── */}
      <header className="media-hub__header">
        <div className="media-hub__header-top">
          <div className="media-hub__header-title-wrap">
            <span className="media-hub__badge">
              <Layers size={13} />
              {t.badge}
            </span>
            <h1 className="media-hub__title">
              <FolderOpen size={30} className="text-primary" />
              {t.title}
            </h1>
            <p className="media-hub__subtitle">{t.subtitle}</p>
          </div>

          {/* ── Quick Stats Pill Cards ── */}
          <div className="media-hub__stats-bar">
            <div className="media-hub__stat-card">
              <div className="media-hub__stat-card-icon media-hub__stat-card-icon--purple">
                <FolderOpen size={20} />
              </div>
              <div className="media-hub__stat-card-info">
                <span className="media-hub__stat-card-value">
                  {totalCollections.toLocaleString(locale)}
                </span>
                <span className="media-hub__stat-card-label">{t.totalCollectionsLabel}</span>
              </div>
            </div>

            <div className="media-hub__stat-card">
              <div className="media-hub__stat-card-icon media-hub__stat-card-icon--blue">
                <HardDrive size={20} />
              </div>
              <div className="media-hub__stat-card-info">
                <span className="media-hub__stat-card-value">
                  {totalFiles.toLocaleString(locale)}
                </span>
                <span className="media-hub__stat-card-label">{t.totalFilesLabel}</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ── Search Toolbar ── */}
      <div className="media-hub__toolbar">
        <div className="media-hub__search">
          <Search size={16} className="media-hub__search-icon" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
          />
        </div>

        <span className="media-hub__count-indicator">
          {t.showing} {filteredCollections.length} {t.of} {collections.length} {t.collectionsWord}
        </span>
      </div>

      {/* ── Collections Grid ── */}
      {filteredCollections.length > 0 ? (
        <div className="media-hub__grid">
          {filteredCollections.map((col) => {
            const hasFiles = col.recentFiles.length > 0
            const previewSlots = [0, 1, 2]

            return (
              <div key={col.slug} className="media-hub__card">
                {/* Full card background click link to list view */}
                <a
                  href={col.listUrl}
                  className="media-hub__card-overlay-link"
                  aria-label={col.label}
                />

                <div>
                  {/* Card Header */}
                  <div className="media-hub__card-header">
                    <div className="media-hub__card-title-group">
                      <div className="media-hub__card-icon">
                        <FolderOpen size={20} />
                      </div>
                      <div className="media-hub__card-info">
                        <h2 className="media-hub__card-title">{col.label}</h2>
                        <span className="media-hub__card-slug">/{col.slug}</span>
                      </div>
                    </div>

                    <span className="media-hub__card-badge">
                      {col.totalFiles.toLocaleString(locale)} {t.filesWord}
                    </span>
                  </div>

                  {/* 3 Recent Files Preview Strip */}
                  <div className="media-hub__card-previews">
                    <div className="media-hub__card-preview-label">
                      <span>{t.recentFiles}</span>
                      {hasFiles && <span>({col.recentFiles.length}/3)</span>}
                    </div>

                    {hasFiles ? (
                      <div className="media-hub__card-preview-grid">
                        {previewSlots.map((slotIdx) => {
                          const file = col.recentFiles[slotIdx]
                          if (!file) {
                            return (
                              <div
                                key={slotIdx}
                                className="media-hub__card-preview-slot media-hub__card-preview-slot--placeholder"
                              >
                                <Plus size={16} />
                              </div>
                            )
                          }

                          const isImg = file.mimeType.startsWith('image/')
                          const previewSrc = file.thumbnailURL || file.url

                          return (
                            <div key={file.id} className="media-hub__card-preview-slot">
                              {isImg && previewSrc ? (
                                <img
                                  src={previewSrc}
                                  alt={file.alt || file.filename}
                                  loading="lazy"
                                />
                              ) : (
                                <div className="non-img-preview">
                                  {getFileCategoryIcon(file.mimeType)}
                                  <span className="file-tag">
                                    {getFileExtension(file.filename, file.mimeType)}
                                  </span>
                                </div>
                              )}

                              {/* Hover actions overlay */}
                              <div className="slot-overlay">
                                <button
                                  type="button"
                                  className="slot-btn"
                                  title="Inspect Preview"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setSelectedFile(file)
                                  }}
                                >
                                  <Maximize2 size={13} />
                                </button>
                                {file.url && (
                                  <button
                                    type="button"
                                    className="slot-btn"
                                    title="Download"
                                    onClick={(e) => handleDownload(file, e)}
                                  >
                                    <Download size={13} />
                                  </button>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="media-hub__card-empty">
                        <p>{t.noFiles}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Footer */}
                <div className="media-hub__card-footer">
                  <a
                    href={col.listUrl}
                    className="media-hub__card-action-link"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span>{t.browse}</span>
                    {isRtl ? (
                      <ArrowLeft size={14} className="media-hub__card-arrow" />
                    ) : (
                      <ArrowRight size={14} className="media-hub__card-arrow" />
                    )}
                  </a>

                  <a
                    href={col.createUrl}
                    className="media-hub__card-create-btn"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Plus size={12} strokeWidth={2.5} />
                    <span>{t.uploadNew}</span>
                  </a>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="media-hub__no-match">
          <FolderOpen size={48} className="text-muted-foreground" />
          <h3>{t.noResultsTitle}</h3>
          <p>{t.noResultsText}</p>
        </div>
      )}

      {/* ── Lightbox Modal ── */}
      {selectedFile && (
        <div className="media-hub-lightbox" onClick={() => setSelectedFile(null)}>
          <div className="media-hub-lightbox__content" onClick={(e) => e.stopPropagation()}>
            <div className="media-hub-lightbox__header">
              <h4>{selectedFile.filename}</h4>
              <div className="media-hub-lightbox__actions">
                {selectedFile.filesize && (
                  <span className="text-xs text-muted-foreground">
                    {formatFileSize(selectedFile.filesize)}
                  </span>
                )}
                {selectedFile.url && (
                  <button
                    type="button"
                    className="media-hub__card-create-btn"
                    onClick={(e) => handleDownload(selectedFile, e)}
                  >
                    <Download size={14} />
                    <span>{t.download}</span>
                  </button>
                )}
                <button
                  type="button"
                  className="slot-btn"
                  onClick={() => setSelectedFile(null)}
                  title={t.close}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="media-hub-lightbox__body">
              {selectedFile.mimeType.startsWith('image/') && selectedFile.url ? (
                <img
                  src={selectedFile.url}
                  alt={selectedFile.alt || selectedFile.filename}
                />
              ) : selectedFile.mimeType.includes('pdf') && selectedFile.url ? (
                <iframe src={selectedFile.url} title={selectedFile.filename} />
              ) : (
                <div className="flex flex-col items-center gap-2 p-8">
                  {getFileCategoryIcon(selectedFile.mimeType)}
                  <p className="text-sm text-muted-foreground">{selectedFile.filename}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default MediaHubViewClient
