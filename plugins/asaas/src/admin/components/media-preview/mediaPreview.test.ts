import { describe, it, expect } from 'vitest'
import {
  getMediaType,
  getOfficeSubtype,
  resolveMediaUrl,
  resolvePreviewMediaUrl,
  formatFileSize,
} from './types'
import {
  withMediaPreview,
  createMediaPreviewField,
  createMediaFilenameField,
} from './withMediaPreview'
import type { CollectionConfig } from 'payload'

describe('Media Preview Admin Components & Utilities', () => {
  describe('getMediaType', () => {
    it('detects video mime types and extensions', () => {
      expect(getMediaType('video/mp4', 'clip.mp4')).toBe('video')
      expect(getMediaType('video/webm', 'video.webm')).toBe('video')
      expect(getMediaType('video/quicktime', 'recording.mov')).toBe('video')
      expect(getMediaType('', 'uhd_2160_3840_25fps.mp4')).toBe('video')
      expect(getMediaType(undefined, 'trailer.mkv')).toBe('video')
    })

    it('detects image mime types and extensions', () => {
      expect(getMediaType('image/png', '1.png')).toBe('image')
      expect(getMediaType('image/jpeg', 'photo.jpg')).toBe('image')
      expect(getMediaType('image/webp', 'logo.webp')).toBe('image')
      expect(getMediaType('image/svg+xml', 'icon.svg')).toBe('image')
      expect(getMediaType('', 'image.avif')).toBe('image')
    })

    it('detects audio mime types and extensions', () => {
      expect(getMediaType('audio/mpeg', 'song.mp3')).toBe('audio')
      expect(getMediaType('audio/wav', 'voice.wav')).toBe('audio')
      expect(getMediaType('', 'podcast.m4a')).toBe('audio')
    })

    it('detects PDF mime types and extensions', () => {
      expect(getMediaType('application/pdf', 'doc.pdf')).toBe('pdf')
      expect(getMediaType('', 'invoice.pdf')).toBe('pdf')
    })

    it('detects Office documents (Word, Excel, PowerPoint)', () => {
      expect(
        getMediaType(
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'report.docx',
        ),
      ).toBe('office')
      expect(getMediaType('application/msword', 'letter.doc')).toBe('office')
      expect(
        getMediaType(
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'sheet.xlsx',
        ),
      ).toBe('office')
      expect(getMediaType('', 'presentation.pptx')).toBe('office')
      expect(getMediaType('', 'data.csv')).toBe('office')
    })

    it('correctly identifies office subtypes (excel, powerpoint, word)', () => {
      expect(getOfficeSubtype('asad-safwat.pptx')).toBe('powerpoint')
      expect(getOfficeSubtype('slides.ppt')).toBe('powerpoint')
      expect(getOfficeSubtype('sheet.xlsx')).toBe('excel')
      expect(getOfficeSubtype('data.csv')).toBe('excel')
      expect(getOfficeSubtype('table.ods')).toBe('excel')
      expect(getOfficeSubtype('document.docx')).toBe('word')
      expect(getOfficeSubtype('notes.doc')).toBe('word')
      expect(getOfficeSubtype('other.bin')).toBe('other')
    })

    it('detects text and archive formats', () => {
      expect(getMediaType('text/plain', 'notes.txt')).toBe('text')
      expect(getMediaType('application/json', 'config.json')).toBe('text')
      expect(getMediaType('application/zip', 'archive.zip')).toBe('archive')
      expect(getMediaType('', 'backup.tar.gz')).toBe('archive')
    })

    it('falls back to other for unknown types', () => {
      expect(getMediaType('application/octet-stream', 'unknown.bin')).toBe('other')
      expect(getMediaType('', 'noextension')).toBe('other')
    })
  })

  describe('resolveMediaUrl', () => {
    it('returns direct http/https url', () => {
      expect(resolveMediaUrl({ url: 'https://cdn.example.com/media/test.mp4' })).toBe(
        'https://cdn.example.com/media/test.mp4',
      )
      expect(resolveMediaUrl({ url: 'http://localhost:3000/media/1.png' })).toBe(
        'http://localhost:3000/media/1.png',
      )
    })

    it('normalizes relative urls without leading slash', () => {
      expect(resolveMediaUrl({ url: 'media/test.mp4' })).toBe('/media/test.mp4')
      expect(resolveMediaUrl({ url: '/media/test.mp4' })).toBe('/media/test.mp4')
    })

    it('falls back to thumbnailURL if url is absent', () => {
      expect(resolveMediaUrl({ thumbnailURL: '/media/thumb.jpg' })).toBe(
        '/media/thumb.jpg',
      )
      expect(resolveMediaUrl({ thumbnailURL: 'https://cdn.example.com/thumb.jpg' })).toBe(
        'https://cdn.example.com/thumb.jpg',
      )
    })

    it('falls back to /media/<filename> if url and thumbnailURL are absent', () => {
      expect(resolveMediaUrl({ filename: '7646829-uhd.mp4' })).toBe(
        '/media/7646829-uhd.mp4',
      )
      expect(resolveMediaUrl({ filename: '/custom/path/1.png' })).toBe(
        '/custom/path/1.png',
      )
    })

    it('returns empty string when doc is null or empty', () => {
      expect(resolveMediaUrl(null)).toBe('')
      expect(resolveMediaUrl(undefined)).toBe('')
      expect(resolveMediaUrl({})).toBe('')
    })
  })

  describe('formatFileSize', () => {
    it('formats bytes into readable units', () => {
      expect(formatFileSize(0)).toBe('0 B')
      expect(formatFileSize(512)).toBe('512 B')
      expect(formatFileSize(1024)).toBe('1.00 KB')
      expect(formatFileSize(1048576)).toBe('1.00 MB')
      expect(formatFileSize(2551392)).toBe('2.43 MB')
      expect(formatFileSize(86555116)).toBe('82.55 MB')
      expect(formatFileSize(1073741824)).toBe('1.00 GB')
    })

    it('returns empty string for invalid inputs', () => {
      expect(formatFileSize(null)).toBe('')
      expect(formatFileSize(undefined)).toBe('')
      expect(formatFileSize(-10)).toBe('')
    })
  })

  describe('withMediaPreview collection enhancer', () => {
    it('returns non-upload collection unchanged', () => {
      const nonUploadCol: CollectionConfig = {
        slug: 'articles',
        fields: [{ name: 'title', type: 'text' }],
      }
      const enhanced = withMediaPreview(nonUploadCol)
      expect(enhanced).toEqual(nonUploadCol)
    })

    it('injects mediaPreview UI field and MediaFileCell into upload collection', () => {
      const uploadCol: CollectionConfig = {
        slug: 'page-media',
        upload: {
          staticDir: 'media/page-media',
        },
        fields: [
          { name: 'alt', type: 'text' },
          { name: 'caption', type: 'richText' },
        ],
      }

      const enhanced = withMediaPreview(uploadCol)

      // 1. mediaPreview field injected
      const previewField = enhanced.fields.find(
        (f: any) => f.name === 'mediaPreview',
      ) as any
      expect(previewField).toBeDefined()
      expect(previewField.type).toBe('ui')
      expect(previewField.admin.components.Cell).toBe(
        '@bunyaan/asaas/admin/MediaPreviewCell#MediaPreviewCell',
      )
      expect(previewField.admin.components.Field).toBe(
        '@bunyaan/asaas/admin/MediaPreviewField#MediaPreviewField',
      )

      // 2. filename field injected with MediaFileCell
      const filenameField = enhanced.fields.find(
        (f: any) => f.name === 'filename',
      ) as any
      expect(filenameField).toBeDefined()
      expect(filenameField.admin.components.Cell).toBe(
        '@bunyaan/asaas/admin/MediaFileCell#MediaFileCell',
      )

      // 3. defaultColumns has filename at index 0 and mediaPreview at index 1
      expect(enhanced.admin?.defaultColumns).toBeDefined()
      expect(enhanced.admin?.defaultColumns?.[0]).toBe('filename')
      expect(enhanced.admin?.defaultColumns?.[1]).toBe('mediaPreview')
      expect(enhanced.admin?.defaultColumns).toContain('mimeType')
    })

    it('preserves existing custom filename field and attaches MediaFileCell', () => {
      const uploadCol: CollectionConfig = {
        slug: 'custom-media',
        upload: true,
        fields: [
          {
            name: 'filename',
            type: 'text',
            label: 'Custom Filename Label',
          },
        ],
      }

      const enhanced = withMediaPreview(uploadCol)
      const filenameField = enhanced.fields.find(
        (f: any) => f.name === 'filename',
      ) as any
      expect(filenameField.label).toBe('Custom Filename Label')
      expect(filenameField.admin.components.Cell).toBe(
        '@bunyaan/asaas/admin/MediaFileCell#MediaFileCell',
      )
    })

    it('configures video-friendly adminThumbnail fallback', () => {
      const uploadCol: CollectionConfig = {
        slug: 'videos-media',
        upload: {
          adminThumbnail: 'thumbnail',
        },
        fields: [],
      }

      const enhanced = withMediaPreview(uploadCol)
      expect(typeof enhanced.upload).toBe('object')
      const adminThumb = (enhanced.upload as any).adminThumbnail
      expect(typeof adminThumb).toBe('function')

      // Should return video url or thumbnailURL or sizes
      expect(adminThumb({ doc: { url: '/media/video.mp4' } })).toBe('/media/video.mp4')
      expect(
        adminThumb({
          doc: {
            sizes: { thumbnail: { url: '/media/thumb.jpg' } },
            url: '/media/video.mp4',
          },
        }),
      ).toBe('/media/thumb.jpg')
    })
  })

  describe('createMediaPreviewField & createMediaFilenameField', () => {
    it('creates mediaPreview UI field with proper bilingual labels and components', () => {
      const field = createMediaPreviewField() as any
      expect(field.name).toBe('mediaPreview')
      expect(field.type).toBe('ui')
      expect(field.label).toEqual({ en: 'Preview', ar: 'معاينة' })
      expect(field.admin.components.Cell).toBe('@bunyaan/asaas/admin/MediaPreviewCell#MediaPreviewCell')
      expect(field.admin.components.Field).toBe('@bunyaan/asaas/admin/MediaPreviewField#MediaPreviewField')
    })

    it('creates filename field with MediaFileCell component', () => {
      const field = createMediaFilenameField() as any
      expect(field.name).toBe('filename')
      expect(field.type).toBe('text')
      expect(field.admin.components.Cell).toBe('@bunyaan/asaas/admin/MediaFileCell#MediaFileCell')
    })
  })
})
