'use client'

import React, { useEffect, useState, useMemo } from 'react'
import {
  FileCode,
  Copy,
  Check,
  Search,
  Maximize2,
  Minimize2,
  Download,
  ExternalLink,
  RefreshCw,
  AlertCircle,
  X,
} from 'lucide-react'
import { formatFileSize } from './types'

export interface TextCodeViewerProps {
  fileUrl: string
  filename: string
  mimeType?: string
  filesize?: number
  isArabic?: boolean
  height?: string | number
  onDownload?: () => void
  onOpenNewTab?: () => void
}

export const TextCodeViewer: React.FC<TextCodeViewerProps> = ({
  fileUrl,
  filename,
  mimeType = '',
  filesize,
  isArabic = false,
  height = '520px',
  onDownload,
  onOpenNewTab,
}) => {
  const [content, setContent] = useState<string>('')
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<boolean>(false)
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false)
  const containerRef = React.useRef<HTMLDivElement | null>(null)

  const isJson =
    filename.toLowerCase().endsWith('.json') ||
    filename.toLowerCase().endsWith('.geojson') ||
    mimeType.toLowerCase().includes('json')

  useEffect(() => {
    let active = true

    async function fetchText() {
      if (!fileUrl) return
      setLoading(true)
      setError(null)

      try {
        const res = await fetch(fileUrl)
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}: Failed to load file`)
        }
        const text = await res.text()
        if (!active) return

        if (isJson) {
          try {
            const parsed = JSON.parse(text)
            setContent(JSON.stringify(parsed, null, 2))
          } catch {
            setContent(text)
          }
        } else {
          setContent(text)
        }
        setLoading(false)
      } catch (err: any) {
        if (!active) return
        console.error('Failed to load text file:', err)
        setError(err.message || 'Failed to load text content')
        setLoading(false)
      }
    }

    fetchText()

    return () => {
      active = false
    }
  }, [fileUrl, isJson])

  const handleCopy = () => {
    if (!content) return
    navigator.clipboard.writeText(content).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  const handleToggleFullscreen = () => {
    if (!containerRef.current) return
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {})
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {})
    }
  }

  const lines = useMemo(() => {
    if (!content) return []
    return content.split(/\r?\n/)
  }, [content])

  const filteredLines = useMemo(() => {
    if (!searchQuery.trim()) {
      return lines.map((text, idx) => ({ text, lineNum: idx + 1 }))
    }
    const q = searchQuery.toLowerCase()
    return lines
      .map((text, idx) => ({ text, lineNum: idx + 1 }))
      .filter(({ text }) => text.toLowerCase().includes(q))
  }, [lines, searchQuery])

  // Simple syntax highlighter for JSON
  const renderHighlightedLine = (text: string) => {
    if (!isJson) {
      return text
    }

    // Match JSON keys: "key":
    const parts = []
    let remaining = text

    // Quick regex coloring
    const keyMatch = remaining.match(/^(\s*)(".*?")(\s*:\s*)(.*)$/)
    if (keyMatch) {
      const [, indent, key, colon, value] = keyMatch
      return (
        <span>
          <span>{indent}</span>
          <span style={{ color: '#60a5fa', fontWeight: 600 }}>{key}</span>
          <span style={{ color: '#94a3b8' }}>{colon}</span>
          {renderJsonValue(value)}
        </span>
      )
    }

    return renderJsonValue(remaining)
  }

  const renderJsonValue = (val: string) => {
    // Strings in green
    if (/^".*?"[,\s]*$/.test(val.trim())) {
      return <span style={{ color: '#34d399' }}>{val}</span>
    }
    // Numbers in amber
    if (/^-?\d+(\.\d+)?[,\s]*$/.test(val.trim())) {
      return <span style={{ color: '#fbbf24' }}>{val}</span>
    }
    // Booleans / null in purple
    if (/^(true|false|null)[,\s]*$/.test(val.trim())) {
      return <span style={{ color: '#c084fc', fontWeight: 600 }}>{val}</span>
    }
    // Punctuation braces/brackets
    return <span style={{ color: '#e2e8f0' }}>{val}</span>
  }

  return (
    <div
      ref={containerRef}
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: isFullscreen ? '100vh' : height || '420px',
        maxHeight: isFullscreen ? '100vh' : height || '420px',
        minHeight: 0,
        borderRadius: '8px',
        overflow: 'hidden',
        background: '#090d16',
        color: '#f8fafc',
        border: '1px solid #1e293b',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
      }}
    >
      {/* Header Toolbar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 16px',
          background: '#0f172a',
          borderBottom: '1px solid #1e293b',
          fontSize: '0.85rem',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <FileCode size={18} style={{ color: '#60a5fa' }} />
          <span style={{ fontWeight: 600, color: '#f1f5f9' }}>{filename}</span>
          <span
            style={{
              background: '#1e293b',
              color: '#94a3b8',
              padding: '2px 8px',
              borderRadius: '12px',
              fontSize: '0.75rem',
            }}
          >
            {isJson ? 'JSON' : 'TEXT'} • {lines.length} {isArabic ? 'سطر' : 'lines'}
            {filesize ? ` • ${formatFileSize(filesize)}` : ''}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {/* Search Input */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              background: '#1e293b',
              border: '1px solid #334155',
              borderRadius: '6px',
              padding: '4px 10px',
            }}
          >
            <Search size={14} style={{ color: '#94a3b8' }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isArabic ? 'بحث في النص...' : 'Search in code...'}
              style={{
                border: 'none',
                outline: 'none',
                background: 'transparent',
                color: '#f8fafc',
                fontSize: '0.8rem',
                width: '140px',
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: 0,
                  display: 'flex',
                }}
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Copy Button */}
          <button
            type="button"
            onClick={handleCopy}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '5px 12px',
              background: copied ? '#059669' : '#1e293b',
              border: '1px solid #334155',
              borderRadius: '6px',
              color: '#f8fafc',
              fontSize: '0.8rem',
              cursor: 'pointer',
              fontWeight: 500,
              transition: 'all 0.15s ease',
            }}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? (isArabic ? 'تم النسخ!' : 'Copied!') : (isArabic ? 'نسخ' : 'Copy')}</span>
          </button>

          {/* Fullscreen Button */}
          <button
            type="button"
            onClick={handleToggleFullscreen}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '28px',
              height: '28px',
              background: '#1e293b',
              border: '1px solid #334155',
              borderRadius: '6px',
              color: '#f8fafc',
              cursor: 'pointer',
            }}
            title={isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>

          {onOpenNewTab && (
            <button
              type="button"
              onClick={onOpenNewTab}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '28px',
                height: '28px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '6px',
                color: '#f8fafc',
                cursor: 'pointer',
              }}
              title="Open in new tab"
            >
              <ExternalLink size={14} />
            </button>
          )}

          {onDownload && (
            <button
              type="button"
              onClick={onDownload}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '28px',
                height: '28px',
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '6px',
                color: '#f8fafc',
                cursor: 'pointer',
              }}
              title="Download file"
            >
              <Download size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Code Editor / Viewer Body */}
      <div
        style={{
          flex: 1,
          height: '100%',
          minHeight: 0,
          overflowY: 'auto',
          overflowX: 'auto',
          padding: '16px 0',
          position: 'relative',
          fontSize: '0.86rem',
          lineHeight: '1.6',
        }}
      >
        {loading && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              minHeight: '260px',
              gap: '10px',
              color: '#94a3b8',
            }}
          >
            <RefreshCw
              size={24}
              style={{ color: '#60a5fa', animation: 'spin 1s linear infinite' }}
            />
            <span>{isArabic ? 'جاري تحميل الملف...' : 'Loading text content...'}</span>
            <style>{`@keyframes spin { 100% { transform: rotate(360deg); } }`}</style>
          </div>
        )}

        {!loading && error && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              minHeight: '260px',
              gap: '12px',
              color: '#ef4444',
            }}
          >
            <AlertCircle size={36} />
            <p style={{ margin: 0, fontWeight: 500 }}>{error}</p>
          </div>
        )}

        {!loading && !error && filteredLines.length === 0 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              minHeight: '200px',
              color: '#64748b',
              fontSize: '0.9rem',
            }}
          >
            {isArabic ? 'لا توجد نتائج مطابقة للبحث' : 'No matching lines found.'}
          </div>
        )}

        {!loading && !error && filteredLines.length > 0 && (
          <div style={{ display: 'table', width: '100%' }}>
            {filteredLines.map(({ text, lineNum }) => (
              <div
                key={lineNum}
                style={{
                  display: 'table-row',
                  transition: 'background 0.1s ease',
                }}
              >
                {/* Line number gutter */}
                <div
                  style={{
                    display: 'table-cell',
                    width: '50px',
                    padding: '0 16px 0 12px',
                    textAlign: 'right',
                    color: '#475569',
                    userSelect: 'none',
                    verticalAlign: 'top',
                    fontSize: '0.78rem',
                  }}
                >
                  {lineNum}
                </div>

                {/* Line text */}
                <div
                  style={{
                    display: 'table-cell',
                    paddingRight: '20px',
                    whiteSpace: 'pre',
                    wordBreak: 'break-all',
                    verticalAlign: 'top',
                  }}
                >
                  {renderHighlightedLine(text)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
