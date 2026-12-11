'use client'

import React from 'react'
import { FileDown, FileText, FileImage, FileVideo, FileAudio, File } from 'lucide-react'
import { cn } from '@/core'

interface FileAttachmentNode {
  fields: {
    file?: {
      url?: string
      filename?: string
      mimeType?: string
      filesize?: number
    }
    title: string
    description?: string
    style?: 'card' | 'inline' | 'button'
    showFileSize?: boolean
    showFileType?: boolean
  }
}

/**
 * Formats file size in human readable format
 */
function formatFileSize(bytes?: number): string {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/**
 * Gets file type label from MIME type
 */
function getFileTypeLabel(mimeType?: string): string {
  if (!mimeType) return 'File'
  if (mimeType.startsWith('image/')) return 'Image'
  if (mimeType.startsWith('video/')) return 'Video'
  if (mimeType.startsWith('audio/')) return 'Audio'
  if (mimeType.includes('pdf')) return 'PDF'
  if (mimeType.includes('word') || mimeType.includes('document')) return 'Document'
  if (mimeType.includes('sheet') || mimeType.includes('excel')) return 'Spreadsheet'
  if (mimeType.includes('presentation') || mimeType.includes('powerpoint')) return 'Presentation'
  if (mimeType.includes('zip') || mimeType.includes('archive')) return 'Archive'
  return 'File'
}

/**
 * Gets appropriate icon for file type
 */
function FileIcon({ mimeType, className }: { mimeType?: string; className?: string }) {
  if (!mimeType) return <File className={className} />
  if (mimeType.startsWith('image/')) return <FileImage className={className} />
  if (mimeType.startsWith('video/')) return <FileVideo className={className} />
  if (mimeType.startsWith('audio/')) return <FileAudio className={className} />
  if (mimeType.includes('pdf') || mimeType.includes('document') || mimeType.includes('word')) {
    return <FileText className={className} />
  }
  return <File className={className} />
}

export const FileAttachmentConverter = ({ node }: { node: FileAttachmentNode }) => {
  const { file, title, description, style = 'card', showFileSize = true, showFileType = true } = node.fields

  if (!file?.url) {
    return null
  }

  const fileSize = formatFileSize(file.filesize)
  const fileType = getFileTypeLabel(file.mimeType)
  const metaItems = [
    showFileType && fileType,
    showFileSize && fileSize,
  ].filter(Boolean)

  // Inline link style
  if (style === 'inline') {
    return (
      <span className="not-prose inline-flex items-center gap-1.5">
        <a
          href={file.url}
          download={file.filename || title}
          className="inline-flex items-center gap-1.5 text-primary hover:underline font-medium"
        >
          <FileDown className="h-4 w-4" />
          {title}
        </a>
        {metaItems.length > 0 && (
          <span className="text-muted-foreground text-sm">
            ({metaItems.join(' · ')})
          </span>
        )}
      </span>
    )
  }

  // Button style
  if (style === 'button') {
    return (
      <div className="not-prose my-4">
        <a
          href={file.url}
          download={file.filename || title}
          className={cn(
            'inline-flex items-center gap-2 px-4 py-2.5 rounded-lg',
            'bg-primary text-primary-foreground hover:bg-primary/90',
            'font-medium transition-colors'
          )}
        >
          <FileDown className="h-5 w-5" />
          <span>{title}</span>
          {metaItems.length > 0 && (
            <span className="text-primary-foreground/70 text-sm">
              ({metaItems.join(' · ')})
            </span>
          )}
        </a>
        {description && (
          <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        )}
      </div>
    )
  }

  // Card style (default)
  return (
    <div className="not-prose my-4">
      <a
        href={file.url}
        download={file.filename || title}
        className={cn(
          'flex items-center gap-4 p-4 rounded-xl border border-border',
          'bg-card hover:bg-muted/50 transition-colors group'
        )}
      >
        <div className="flex-shrink-0 p-3 rounded-lg bg-primary/10 text-primary">
          <FileIcon mimeType={file.mimeType} className="h-6 w-6" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-foreground group-hover:text-primary transition-colors truncate">
              {title}
            </span>
            <FileDown className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0" />
          </div>
          {description && (
            <p className="text-sm text-muted-foreground mt-0.5 line-clamp-1">{description}</p>
          )}
          {metaItems.length > 0 && (
            <p className="text-xs text-muted-foreground mt-1">
              {metaItems.join(' · ')}
            </p>
          )}
        </div>
      </a>
    </div>
  )
}
