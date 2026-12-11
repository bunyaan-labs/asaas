/**
 * MediaUploader — A reusable drag-and-drop file upload component for Payload CMS media collections.
 *
 * Supports both single and multiple file uploads with image/video/PDF previews,
 * drag-and-drop interaction, and automatic thumbnail fetching from the Payload API.
 *
 * @example Single file upload (e.g. campaign cover image):
 * ```tsx
 * <MediaUploader
 *   collection="campaigns-media"
 *   value={coverId}
 *   onChange={(id) => setCoverId(id as string)}
 *   accept="image/*"
 *   uploadLabel="Upload cover image"
 *   dragLabel="or drag and drop"
 * />
 * ```
 *
 * @example Multiple file upload (e.g. campaign update attachments):
 * ```tsx
 * <MediaUploader
 *   collection="campaigns-media"
 *   value={mediaIds}
 *   onChange={(ids) => setMediaIds(ids as string[])}
 *   multiple={true}
 *   maxFiles={4}
 *   accept="image/*"
 *   uploadLabel="Upload images"
 *   dragLabel="or drag and drop"
 * />
 * ```
 *
 * @prop {string}   collection   - Payload CMS collection slug to upload to (e.g. 'campaigns-media').
 * @prop {string | string[]} value - Current media ID(s). Single string for single mode, array for multiple.
 * @prop {function} onChange     - Callback fired with updated ID(s) after upload or removal.
 * @prop {boolean}  multiple     - Enable multi-file upload mode. Defaults to `false`.
 * @prop {number}   maxFiles     - Maximum number of files allowed in multiple mode. Defaults to `5`.
 * @prop {string}   accept       - File type filter (e.g. 'image/*', 'application/pdf'). Defaults to 'image/*'.
 * @prop {string}   label        - Optional label displayed above the uploader.
 * @prop {string}   uploadLabel  - Text shown on the upload button. Defaults to 'Click to upload'.
 * @prop {string}   dragLabel    - Text shown below the upload button. Defaults to 'or drag and drop'.
 * @prop {string}   errorLabel        - Error message shown on upload failure. Defaults to 'Upload failed'.
 * @prop {string}   className         - Additional CSS classes for the wrapper.
 * @prop {string}   endpoint          - Custom API endpoint override (defaults to `/api/{collection}`).
 * @prop {boolean}  deleteOnRemove    - Whether to send a DELETE request to the server when removing a file. Defaults to `true`.
 */
'use client'

import React, { useCallback, useState } from 'react'
import {
  Upload,
  X,
  Loader2,
  FileText,
  FileType2,
  FileJson,
  FileArchive,
  Film,
  Image as ImageIcon,
  File as FileIcon,
} from 'lucide-react'
import { cn } from '@/core'

interface MediaUploaderProps {
  collection: string
  value?: string | string[]
  onChange: (value: string | string[]) => void
  multiple?: boolean
  maxFiles?: number
  accept?: string
  label?: string
  uploadLabel?: string
  dragLabel?: string
  errorLabel?: string
  className?: string
  endpoint?: string
  deleteOnRemove?: boolean
}

// ---------------------------------------------------------------------------
// File-type helpers
// ---------------------------------------------------------------------------

type FileKind = 'image' | 'video' | 'pdf' | 'word' | 'text' | 'json' | 'archive' | 'unknown'

function getFileKind(mimeType = '', url = ''): FileKind {
  const m = mimeType.toLowerCase()
  const u = url.toLowerCase()
  if (m.startsWith('image/') || /\.(jpe?g|png|gif|webp|avif|svg|bmp|ico)$/i.test(u)) return 'image'
  if (m.startsWith('video/') || /\.(mp4|webm|ogg|mov|m4v|avi|mkv)$/i.test(u)) return 'video'
  if (m.includes('pdf') || u.endsWith('.pdf')) return 'pdf'
  if (m.includes('msword') || m.includes('wordprocessingml') || /\.(doc|docx)$/i.test(u))
    return 'word'
  if (m.includes('json') || u.endsWith('.json')) return 'json'
  if (m.startsWith('text/') || /\.(txt|md|csv|log|xml|yaml|yml)$/i.test(u)) return 'text'
  if (
    m.includes('zip') ||
    m.includes('tar') ||
    m.includes('gzip') ||
    m.includes('rar') ||
    m.includes('7z') ||
    /\.(zip|tar|gz|rar|7z|bz2)$/i.test(u)
  )
    return 'archive'
  return 'unknown'
}

const KIND_META: Record<
  FileKind,
  { label: string; Icon: React.FC<{ className?: string }>; bg: string; fg: string }
> = {
  image: { label: 'Image', Icon: ImageIcon, bg: 'bg-blue-500/10', fg: 'text-blue-600' },
  video: { label: 'Video', Icon: Film, bg: 'bg-violet-500/10', fg: 'text-violet-600' },
  pdf: { label: 'PDF Document', Icon: FileText, bg: 'bg-red-500/10', fg: 'text-red-600' },
  word: { label: 'Word Document', Icon: FileType2, bg: 'bg-blue-500/10', fg: 'text-blue-700' },
  text: { label: 'Text File', Icon: FileText, bg: 'bg-gray-500/10', fg: 'text-gray-600' },
  json: { label: 'JSON File', Icon: FileJson, bg: 'bg-yellow-500/10', fg: 'text-yellow-700' },
  archive: { label: 'Archive', Icon: FileArchive, bg: 'bg-orange-500/10', fg: 'text-orange-600' },
  unknown: { label: 'File', Icon: FileIcon, bg: 'bg-muted', fg: 'text-muted-foreground' },
}

interface UploadResponse {
  doc: {
    id: string
    url?: string
    [key: string]: any
  }
}

export const MediaUploader: React.FC<MediaUploaderProps> = ({
  collection,
  value,
  onChange,
  multiple = false,
  maxFiles = 5,
  accept = 'image/*',
  label,
  uploadLabel = 'Click to upload',
  dragLabel = 'or drag and drop',
  errorLabel = 'Upload failed',
  className,
  endpoint,
  deleteOnRemove = true,
}) => {
  const [isUploading, setIsUploading] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [previews, setPreviews] = useState<Array<{ id: string; url: string; mimeType?: string }>>(
    [],
  )

  // Resolve current values to previews
  React.useEffect(() => {
    const fetchPreviews = async () => {
      const ids = Array.isArray(value) ? value : value ? [value] : []
      if (ids.length === 0) {
        setPreviews([])
        return
      }

      try {
        const apiBase = endpoint || `/api/${collection}`
        const query = ids.map((id) => `where[id][in]=${id}`).join('&')
        const response = await fetch(`${apiBase}?${query}`)
        if (response.ok) {
          const data = await response.json()
          setPreviews(
            data.docs.map((doc: any) => ({
              id: doc.id,
              url: doc.url || doc.thumbnailURL || '',
              mimeType: doc.mimeType || '',
            })),
          )
        }
      } catch (error) {
        console.error('Failed to fetch media previews:', error)
      }
    }

    void fetchPreviews()
  }, [value, collection, endpoint])

  // Centralized upload handler
  const uploadFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return

      setIsUploading(true)
      const uploadPromises = files.map(async (file) => {
        const formData = new FormData()
        formData.append('file', file)

        const apiEndpoint = endpoint || `/api/${collection}`
        const response = await fetch(apiEndpoint, {
          method: 'POST',
          body: formData,
        })

        if (!response.ok) throw new Error('Upload failed')
        const data: UploadResponse = await response.json()
        return data.doc
      })

      try {
        const results = await Promise.all(uploadPromises)
        const newIds = results.map((r) => r.id)

        if (multiple) {
          const currentIds = Array.isArray(value) ? value : value ? [value] : []
          onChange([...currentIds, ...newIds].slice(0, maxFiles))
        } else {
          onChange(newIds[0])
        }
      } catch (error) {
        console.error('Media upload error:', error)
        alert(errorLabel)
      } finally {
        setIsUploading(false)
      }
    },
    [collection, multiple, onChange, value, maxFiles, errorLabel, endpoint],
  )

  // File Picker Change handler
  const onFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files
      if (!files || files.length === 0) return
      await uploadFiles(Array.from(files))
      if (e.target) e.target.value = ''
    },
    [uploadFiles],
  )

  // Drag and Drop handlers
  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragging(true)
    } else if (e.type === 'dragleave') {
      setIsDragging(false)
    }
  }, [])

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(false)

      const files = e.dataTransfer.files
      if (!files || files.length === 0) return

      // Validate files format matches accept string roughly if defined
      const fileList = Array.from(files)
      await uploadFiles(fileList)
    },
    [uploadFiles],
  )

  const removeMedia = useCallback(
    async (idToRemove: string) => {
      setDeletingId(idToRemove)

      if (deleteOnRemove) {
        try {
          const apiBase = endpoint || `/api/${collection}`
          const res = await fetch(`${apiBase}/${idToRemove}`, { method: 'DELETE' })
          if (!res.ok) {
            console.error(`Failed to delete media ${idToRemove} from server:`, await res.text())
          }
        } catch (err) {
          console.error(`Error deleting media ${idToRemove}:`, err)
        }
      }

      // Always update client state, even if server delete failed
      if (multiple && Array.isArray(value)) {
        onChange(value.filter((id) => id !== idToRemove))
      } else {
        onChange('')
      }

      setDeletingId(null)
    },
    [collection, deleteOnRemove, endpoint, multiple, onChange, value],
  )

  return (
    <div className={cn('space-y-3 w-full', className)}>
      {label && <label className="text-sm font-semibold text-foreground block">{label}</label>}

      {multiple ? (
        <div className="flex flex-col gap-4 w-full">
          {previews.length > 0 && (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {previews.map((media) => {
                const kind = getFileKind(media.mimeType, media.url)
                const { label, Icon, bg, fg } = KIND_META[kind]
                const fileName = media.url?.split('/').pop() || 'file'

                return (
                  <div
                    key={media.id}
                    className="group relative flex aspect-square flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-all duration-300 hover:shadow-md hover:-translate-y-1"
                  >
                    {kind === 'image' ? (
                      <img
                        src={media.url}
                        alt={fileName}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : kind === 'video' ? (
                      <video
                        src={media.url}
                        className="h-full w-full object-cover"
                        controls
                        muted
                        playsInline
                      />
                    ) : (
                      <div
                        className={cn(
                          'flex h-full w-full flex-col items-center justify-center gap-3 p-4 text-center',
                          bg,
                        )}
                      >
                        <div className={cn('rounded-2xl p-3 shadow-sm', bg, 'bg-background')}>
                          <Icon className={cn('h-8 w-8', fg)} />
                        </div>
                        <div className="flex flex-col items-center gap-0.5 w-full">
                          <span className={cn('text-xs font-semibold truncate w-full px-2', fg)}>
                            {fileName}
                          </span>
                          <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">
                            {label}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Dark gradient overlay on hover for images/videos */}
                    {(kind === 'image' || kind === 'video') && (
                      <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 pointer-events-none" />
                    )}

                    <button
                      type="button"
                      onClick={() => removeMedia(media.id)}
                      disabled={deletingId === media.id}
                      className="absolute right-2 top-2 rounded-full bg-background/80 p-1.5 text-muted-foreground backdrop-blur-md transition-all hover:bg-destructive hover:text-white shadow-sm disabled:opacity-60 disabled:pointer-events-none"
                    >
                      {deletingId === media.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <X className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                )
              })}
            </div>
          )}

          {previews.length < maxFiles && (
            <label
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              className={cn(
                'relative flex min-h-[140px] w-full cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed transition-all duration-300 px-6 py-8',
                isDragging
                  ? 'border-primary bg-primary/5 scale-[0.99] shadow-inner shadow-primary/10'
                  : 'border-muted-foreground/25 bg-muted/30 hover:border-primary/50 hover:bg-muted/50',
                isUploading && 'pointer-events-none opacity-50',
              )}
            >
              <input
                type="file"
                className="hidden"
                accept={accept}
                multiple={multiple}
                onChange={onFileChange}
                disabled={isUploading}
              />
              {isUploading ? (
                <div className="flex flex-col items-center gap-3">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  <p className="text-sm font-medium text-primary animate-pulse">
                    Uploading files...
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 text-center">
                  <div
                    className={cn(
                      'rounded-full bg-background p-3 shadow-sm border transition-all duration-500',
                      isDragging
                        ? 'scale-110 -rotate-6 border-primary/30 text-primary shadow-primary/20'
                        : 'text-muted-foreground group-hover:text-primary',
                    )}
                  >
                    <Upload
                      className={cn(
                        'h-6 w-6 transition-colors',
                        isDragging ? 'text-primary' : 'text-foreground',
                      )}
                    />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {isDragging ? 'Drop your files here!' : uploadLabel}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground max-w-xs mx-auto">
                      {isDragging ? 'Release to instantly start uploading' : dragLabel}
                    </p>
                  </div>
                </div>
              )}
            </label>
          )}
        </div>
      ) : (
        // Single upload layout: Gorgeous, spacious horizontal dropzone or preview banner
        <div className="w-full">
          {previews.length > 0 ? (
            previews.map((media) => {
              const kind = getFileKind(media.mimeType, media.url)
              const { label, Icon, bg, fg } = KIND_META[kind]
              const fileName = media.url?.split('/').pop() || 'file'

              return (
                <div
                  key={media.id}
                  className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl border bg-card p-3 shadow-sm transition-all hover:shadow-md relative group w-full"
                >
                  {/* Thumbnail / Icon area */}
                  <div className="relative h-20 w-20 sm:h-16 sm:w-16 flex-shrink-0 overflow-hidden rounded-xl border bg-muted flex items-center justify-center">
                    {kind === 'image' ? (
                      <img
                        src={media.url}
                        alt={fileName}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : kind === 'video' ? (
                      <video
                        src={media.url}
                        className="h-full w-full object-cover"
                        controls
                        muted
                        playsInline
                      />
                    ) : (
                      <div className={cn('flex h-full w-full items-center justify-center', bg)}>
                        <Icon className={cn('h-8 w-8 sm:h-6 sm:w-6', fg)} />
                      </div>
                    )}
                  </div>

                  {/* File details */}
                  <div className="flex-1 min-w-0 pr-12 text-center sm:text-left w-full sm:w-auto">
                    <p className="text-sm font-semibold text-foreground truncate">{label}</p>
                    <p className="mt-1 sm:mt-0.5 text-xs text-muted-foreground truncate font-mono bg-muted/50 px-2 py-0.5 rounded-md inline-block max-w-full">
                      {fileName}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeMedia(media.id)}
                    disabled={deletingId === media.id}
                    className="absolute right-3 top-3 sm:top-1/2 sm:-translate-y-1/2 rounded-full border bg-background p-2 text-muted-foreground shadow-sm transition-all hover:bg-destructive hover:text-destructive-foreground hover:border-destructive disabled:opacity-60 disabled:pointer-events-none"
                    title="Remove file"
                  >
                    {deletingId === media.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <X className="h-4 w-4" />
                    )}
                  </button>
                </div>
              )
            })
          ) : (
            <label
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              className={cn(
                'relative flex min-h-[140px] w-full cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed transition-all duration-300 px-6 py-8',
                isDragging
                  ? 'border-primary bg-primary/5 scale-[0.99] shadow-inner shadow-primary/10'
                  : 'border-muted-foreground/25 bg-muted/30 hover:border-primary/50 hover:bg-muted/50',
                isUploading && 'pointer-events-none opacity-50',
              )}
            >
              <input
                type="file"
                className="hidden"
                accept={accept}
                multiple={false}
                onChange={onFileChange}
                disabled={isUploading}
              />
              {isUploading ? (
                <div className="flex flex-col items-center gap-3">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  <p className="text-sm font-medium text-primary animate-pulse">Uploading...</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 text-center">
                  <div
                    className={cn(
                      'rounded-full bg-background p-3 shadow-sm border transition-all duration-500',
                      isDragging
                        ? 'scale-110 -rotate-6 border-primary/30 text-primary shadow-primary/20'
                        : 'text-muted-foreground group-hover:text-primary',
                    )}
                  >
                    <Upload
                      className={cn(
                        'h-6 w-6 transition-colors',
                        isDragging ? 'text-primary' : 'text-foreground',
                      )}
                    />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {isDragging ? 'Drop your file here!' : uploadLabel}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground max-w-xs mx-auto">
                      {isDragging ? 'Release to instantly start uploading' : dragLabel}
                    </p>
                  </div>
                </div>
              )}
            </label>
          )}
        </div>
      )}
    </div>
  )
}

export default MediaUploader
