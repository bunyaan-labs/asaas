'use client'

import React, { useState } from 'react'
import { toast, useTranslation } from '@payloadcms/ui'
import { i18n } from '@/essentials/i18n'

export const FaviconUploader: React.FC = () => {
  const [isUploading, setIsUploading] = useState(false)
  const [version, setVersion] = useState<number>(0)
  const { i18n: payloadI18n } = useTranslation()
  const locale = payloadI18n?.language === 'ar' ? 'ar' : 'en'
  const dict = (i18n as any)[locale] ?? (i18n as any).en
  const labels = dict?.faviconUploader ?? (i18n as any).en.faviconUploader

  // Avoid hydration mismatch by only setting version timestamp on the client after mount
  React.useEffect(() => {
    setVersion(Date.now())
  }, [])

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const validExtensions = ['.ico', '.png', '.svg', '.webp', '.jpg', '.jpeg']
    const isImage =
      file.type.startsWith('image/') ||
      validExtensions.some((ext) => file.name.toLowerCase().endsWith(ext))

    if (!isImage) {
      toast.error(labels.invalidFormat || 'Please upload a valid image (.ico, .png, or .svg)')
      return
    }

    setIsUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch('/api/upload-favicon', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      })

      if (response.ok) {
        const data = await response.json().catch(() => ({}))
        const newVersion = data.faviconUpdatedAt || Date.now()
        setVersion(newVersion)

        // Dynamically update document icon in current browser session
        if (typeof document !== 'undefined') {
          const iconLinks = document.querySelectorAll<HTMLLinkElement>(
            "link[rel*='icon'], link[rel*='apple-touch-icon']",
          )
          iconLinks.forEach((link) => {
            const cleanHref = link.href.split('?')[0]
            link.href = `${cleanHref}?v=${newVersion}`
          })
        }

        toast.success(labels.uploadSuccess || 'Favicon updated successfully')
      } else {
        const errorText = await response.text().catch(() => '')
        console.error('[FaviconUploader] Upload failed:', response.status, errorText)
        toast.error(labels.uploadFailed || 'Failed to upload favicon')
      }
    } catch (error) {
      console.error('[FaviconUploader] Upload error:', error)
      toast.error(labels.unexpectedError || 'An error occurred while uploading favicon')
    } finally {
      setIsUploading(false)
      // Reset input value so same file can be re-selected if needed
      event.target.value = ''
    }
  }

  return (
    <div style={{ marginBottom: '1.5rem' }}>
      <label
        style={{
          display: 'block',
          marginBottom: '0.5rem',
          color: 'var(--theme-elevation-800)',
          fontWeight: 600,
        }}
      >
        {labels.label || 'Website Favicon'}
      </label>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <div
          style={{
            width: '36px',
            height: '36px',
            borderRadius: '6px',
            border: '1px solid var(--theme-elevation-200)',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--theme-elevation-50)',
            flexShrink: 0,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={version}
            src={`/favicon.ico?v=${version}`}
            alt="Current Favicon"
            style={{ width: '20px', height: '20px', objectFit: 'contain' }}
            onError={(e) => {
              ;(e.target as HTMLImageElement).style.opacity = '0.3'
            }}
          />
        </div>
        <div>
          <input
            type="file"
            accept=".ico,.png,.svg,.webp,.jpg,.jpeg,image/*"
            id="favicon-upload"
            style={{ display: 'none' }}
            onChange={handleFileChange}
            disabled={isUploading}
          />
          <label
            htmlFor="favicon-upload"
            style={{
              cursor: isUploading ? 'not-allowed' : 'pointer',
              display: 'inline-block',
              padding: '0.5rem 1rem',
              background: 'var(--theme-elevation-100)',
              color: 'var(--theme-elevation-800)',
              border: '1px solid var(--theme-elevation-200)',
              borderRadius: '6px',
              fontSize: '0.875rem',
              fontWeight: 500,
              opacity: isUploading ? 0.7 : 1,
              transition: 'background 0.2s ease',
            }}
            onMouseEnter={(e) => {
              if (!isUploading) {
                e.currentTarget.style.background = 'var(--theme-elevation-200)'
              }
            }}
            onMouseLeave={(e) => {
              if (!isUploading) {
                e.currentTarget.style.background = 'var(--theme-elevation-100)'
              }
            }}
          >
            {isUploading ? labels.uploading || 'Uploading...' : labels.uploadNew || 'Upload Favicon'}
          </label>
        </div>
      </div>
      <p style={{ marginTop: '0.5rem', fontSize: '0.8125rem', color: 'var(--theme-elevation-500)' }}>
        Supports .ico, .png, and .svg images (recommended 32x32px or 64x64px).
      </p>
    </div>
  )
}

export default FaviconUploader
