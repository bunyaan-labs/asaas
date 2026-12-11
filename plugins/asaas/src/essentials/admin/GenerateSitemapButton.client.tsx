'use client'

import React, { useState, useEffect } from 'react'
import { Button, toast } from '@payloadcms/ui'
import { useAdminDateDisplay } from '@/essentials/admin/AdminDateDisplay.provider'

export const GenerateSitemapButton: React.FC = () => {
  const { formatDateTime } = useAdminDateDisplay()
  const [loading, setLoading] = useState(false)
  const [lastGenerated, setLastGenerated] = useState<string | null>(null)
  const [exists, setExists] = useState<boolean>(false)

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const res = await fetch('/api/sitemap/status')
        if (res.ok) {
          const data = await res.json()
          setExists(data.exists)
          if (data.exists && data.lastGenerated) {
            setLastGenerated(data.lastGenerated)
          }
        }
      } catch (error) {
        console.error('Error fetching sitemap status:', error)
      }
    }
    fetchStatus()
  }, [])

  const handleGenerate = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/sitemap/generate', {
        method: 'POST',
      })
      if (res.ok) {
        const data = await res.json()
        toast.success('Sitemap generated successfully!')
        setExists(true)
        if (data.lastGenerated) {
          setLastGenerated(data.lastGenerated)
        }
      } else {
        const data = await res.json()
        toast.error(data.error || 'Failed to generate sitemap')
      }
    } catch (error) {
      toast.error('An error occurred while generating sitemap')
    }
    setLoading(false)
  }

  return (
    <div
      style={{
        padding: '20px 0',
        borderTop: '1px solid var(--theme-elevation-150)',
        marginTop: '20px',
      }}
    >
      <h4>Generate Sitemap</h4>
      <p style={{ marginBottom: '10px', color: 'var(--theme-elevation-500)' }}>
        Generate or renew the physical sitemap.xml file based on Payload Pages and Next.js App
        routes.
      </p>

      <div style={{ display: 'flex', alignItems: 'center', gap: '15px', flexWrap: 'wrap' }}>
        <Button onClick={handleGenerate} disabled={loading}>
          {loading ? 'Generating...' : 'Generate Sitemap'}
        </Button>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {exists && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <a
                href="/sitemap.xml"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: 'var(--theme-elevation-800)',
                  textDecoration: 'underline',
                  fontWeight: '500',
                  fontSize: '13px',
                }}
              >
                View physical sitemap.xml
              </a>
              {lastGenerated && (
                <span style={{ fontSize: '12px', color: 'var(--theme-elevation-500)' }}>
                  ({formatDateTime(lastGenerated)})
                </span>
              )}
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '13px' }}>
            <span style={{ color: 'var(--theme-elevation-500)' }}>Dynamic XML Sitemaps:</span>
            <a
              href="/pages-sitemap.xml"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: 'var(--theme-elevation-800)',
                textDecoration: 'underline',
                fontWeight: '500',
              }}
            >
              pages-sitemap.xml
            </a>
            <span style={{ color: 'var(--theme-elevation-400)' }}>•</span>
            <a
              href="/posts-sitemap.xml"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: 'var(--theme-elevation-800)',
                textDecoration: 'underline',
                fontWeight: '500',
              }}
            >
              posts-sitemap.xml
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
