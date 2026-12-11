'use client'

import React, { useEffect, useRef, useState } from 'react'
import {
  FileSpreadsheet,
  Presentation,
  FileText,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  Download,
  ExternalLink,
  Maximize2,
  Minimize2,
  RefreshCw,
  AlertCircle,
  Table,
  Layers,
} from 'lucide-react'
import { getOfficeSubtype, formatFileSize, type OfficeSubtype } from './types'

export interface OfficeDocumentViewerProps {
  fileUrl: string
  filename: string
  mimeType?: string
  filesize?: number
  isArabic?: boolean
  height?: string | number
  onDownload?: () => void
  onOpenNewTab?: () => void
}

interface ParsedSlide {
  slideNumber: number
  title: string
  paragraphs: { text: string; level: number }[]
  images: string[]
}

interface ParsedSheet {
  name: string
  rows: string[][]
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') return resolve()
    const existing = document.querySelector(`script[src="${src}"]`) as HTMLScriptElement | null
    if (existing) {
      if ((existing as any)._loaded) return resolve()
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', (e) => reject(e))
      return
    }
    const script = document.createElement('script')
    script.src = src
    script.async = true
    script.onload = () => {
      ;(script as any)._loaded = true
      resolve()
    }
    script.onerror = (e) => reject(e)
    document.head.appendChild(script)
  })
}

function normalizeSearchText(str: string): string {
  if (!str) return ''
  return String(str)
    .toLowerCase()
    .trim()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
}

const actionIconBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '28px',
  height: '28px',
  borderRadius: '4px',
  border: '1px solid var(--theme-elevation-200, #cbd5e1)',
  background: 'var(--theme-elevation-0, #ffffff)',
  color: 'var(--theme-elevation-700, #475569)',
  cursor: 'pointer',
}

interface WordViewerProps {
  buffer: ArrayBuffer
  filename: string
  filesize?: number
  isArabic?: boolean
  isFullscreen?: boolean
  onToggleFullscreen?: () => void
}

const WordViewer: React.FC<WordViewerProps> = ({
  buffer,
  filename,
  filesize,
  isArabic = false,
  isFullscreen = false,
  onToggleFullscreen,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [rendering, setRendering] = useState(true)
  const [renderError, setRenderError] = useState<string | null>(null)
  const [fallbackParagraphs, setFallbackParagraphs] = useState<string[]>([])

  useEffect(() => {
    let active = true

    async function renderDoc() {
      if (!containerRef.current || !buffer) return
      setRendering(true)
      setRenderError(null)

      try {
        await loadScript('https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js')
        await loadScript('https://cdn.jsdelivr.net/npm/docx-preview@0.3.5/dist/docx-preview.js')

        const docx = (window as any).docx
        if (docx && containerRef.current) {
          containerRef.current.innerHTML = ''
          await docx.renderAsync(buffer, containerRef.current, undefined, {
            inWrapper: true,
            ignoreWidth: false,
            ignoreHeight: false,
            ignoreFonts: false,
            breakPages: true,
          })
          if (active) {
            setRendering(false)
            return
          }
        }
      } catch (e) {
        console.warn('docx-preview failed, attempting XML text parser fallback:', e)
      }

      // Fallback: JSZip + DOMParser on word/document.xml
      try {
        const JSZip = (window as any).JSZip
        if (!JSZip) throw new Error('JSZip library not loaded')
        const zip = await JSZip.loadAsync(buffer)
        const xmlStr = await zip.file('word/document.xml')?.async('string')
        if (!xmlStr) throw new Error('word/document.xml not found')

        const parser = new DOMParser()
        const xmlDoc = parser.parseFromString(xmlStr, 'application/xml')
        const pEls = xmlDoc.getElementsByTagName('w:p')
        const extracted: string[] = []

        for (let i = 0; i < pEls.length; i++) {
          const tEls = pEls[i].getElementsByTagName('w:t')
          let line = ''
          for (let j = 0; j < tEls.length; j++) {
            line += tEls[j].textContent || ''
          }
          if (line.trim()) {
            extracted.push(line.trim())
          }
        }

        if (active) {
          if (extracted.length === 0) {
            setRenderError('Document contains no readable text.')
          } else {
            setFallbackParagraphs(extracted)
          }
          setRendering(false)
        }
      } catch (fallbackErr: any) {
        if (active) {
          setRenderError(fallbackErr.message || 'Failed to render Word document.')
          setRendering(false)
        }
      }
    }

    renderDoc()

    return () => {
      active = false
    }
  }, [buffer])

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        flex: 1,
        minHeight: 0,
        background: '#f8fafc',
        borderRadius: '8px',
        overflow: 'hidden',
      }}
    >
      {/* Word Toolbar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 16px',
          background: '#ffffff',
          borderBottom: '1px solid #e2e8f0',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <FileText size={18} style={{ color: '#2563eb' }} />
          <span style={{ fontWeight: 600, fontSize: '0.9rem', color: '#1e293b' }}>
            {filename}
          </span>
          {filesize && (
            <span
              style={{
                fontSize: '0.75rem',
                color: '#64748b',
                background: '#f1f5f9',
                padding: '2px 8px',
                borderRadius: '12px',
              }}
            >
              {formatFileSize(filesize)}
            </span>
          )}
        </div>

        {onToggleFullscreen && (
          <button
            type="button"
            onClick={onToggleFullscreen}
            style={actionIconBtnStyle}
            title={isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        )}
      </div>

      {/* Word Page Content Area */}
      <div
        style={{
          flex: 1,
          overflow: 'auto',
          padding: '20px',
          background: '#cbd5e1',
          display: 'flex',
          justifyContent: 'center',
          position: 'relative',
        }}
      >
        {rendering && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '3rem',
              gap: '10px',
              color: '#475569',
            }}
          >
            <RefreshCw
              size={24}
              style={{ color: '#2563eb', animation: 'spin 1s linear infinite' }}
            />
            <span>{isArabic ? 'جاري تجهيز مستند الوورد...' : 'Rendering Word document...'}</span>
          </div>
        )}

        {!rendering && renderError && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '3rem',
              gap: '12px',
              color: '#ef4444',
            }}
          >
            <AlertCircle size={36} />
            <p style={{ margin: 0, fontWeight: 500 }}>{renderError}</p>
          </div>
        )}

        {/* Primary Container for docx-preview */}
        <div
          ref={containerRef}
          style={{
            width: '100%',
            maxWidth: '850px',
            display: rendering || renderError || fallbackParagraphs.length > 0 ? 'none' : 'block',
          }}
        />

        {/* Fallback clean paragraphs if docx-preview couldn't format */}
        {!rendering && fallbackParagraphs.length > 0 && (
          <div
            style={{
              width: '100%',
              maxWidth: '820px',
              background: '#ffffff',
              padding: '48px',
              borderRadius: '8px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
              lineHeight: '1.7',
              color: '#1e293b',
              fontSize: '1rem',
            }}
          >
            {fallbackParagraphs.map((para, pIdx) => (
              <p key={pIdx} style={{ margin: 0 }}>
                {para}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export const OfficeDocumentViewer: React.FC<OfficeDocumentViewerProps> = ({
  fileUrl,
  filename,
  mimeType = '',
  filesize,
  isArabic = false,
  height = '560px',
  onDownload,
  onOpenNewTab,
}) => {
  const subtype: OfficeSubtype = getOfficeSubtype(filename, mimeType)
  const isPptx = subtype === 'powerpoint'
  const isExcel = subtype === 'excel'
  const isWord = subtype === 'word'

  const [viewerMode, setViewerMode] = useState<'builtin' | 'google' | 'office'>('builtin')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)

  // PPTX State
  const [slides, setSlides] = useState<ParsedSlide[]>([])
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0)

  // Excel State
  const [sheets, setSheets] = useState<ParsedSheet[]>([])
  const [activeSheetIndex, setActiveSheetIndex] = useState(0)
  const [searchFilter, setSearchFilter] = useState('')

  // Word DOCX Buffer State
  const [wordBuffer, setWordBuffer] = useState<ArrayBuffer | null>(null)

  // Load and Parse Document
  useEffect(() => {
    let active = true

    async function parseDocument() {
      if (!fileUrl) return
      setLoading(true)
      setError(null)

      try {
        const response = await fetch(fileUrl)
        if (!response.ok) {
          throw new Error(`Failed to fetch file (HTTP ${response.status})`)
        }
        const arrayBuffer = await response.arrayBuffer()
        if (!active) return

        if (isPptx) {
          await parsePptx(arrayBuffer)
        } else if (isExcel) {
          await parseExcel(arrayBuffer)
        } else if (isWord) {
          await parseWord(arrayBuffer)
        } else {
          // Unknown office format fallback
          setLoading(false)
        }
      } catch (err: any) {
        if (!active) return
        console.error('Office document parse error:', err)
        setError(err.message || 'Failed to preview document.')
        setLoading(false)
      }
    }

    async function parsePptx(buffer: ArrayBuffer) {
      await loadScript('https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js')
      const JSZip = (window as any).JSZip
      if (!JSZip) throw new Error('JSZip library could not be loaded.')

      const zip = await JSZip.loadAsync(buffer)
      const slideFiles: string[] = []

      zip.forEach((relativePath: string) => {
        if (/^ppt\/slides\/slide\d+\.xml$/i.test(relativePath)) {
          slideFiles.push(relativePath)
        }
      })

      // Sort slide1, slide2, ..., slide10 numerically
      slideFiles.sort((a, b) => {
        const numA = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || '0', 10)
        const numB = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || '0', 10)
        return numA - numB
      })

      if (slideFiles.length === 0) {
        throw new Error('No presentation slides found in PPTX file.')
      }

      const parsed: ParsedSlide[] = []
      const parser = new DOMParser()

      for (let i = 0; i < slideFiles.length; i++) {
        const slidePath = slideFiles[i]
        const slideXmlStr = await zip.file(slidePath)?.async('string')
        if (!slideXmlStr) continue

        const xmlDoc = parser.parseFromString(slideXmlStr, 'application/xml')

        // Slide Relationships for images
        const relsPath = slidePath.replace('ppt/slides/', 'ppt/slides/_rels/') + '.rels'
        const relsMap: Record<string, string> = {}
        const relsStr = await zip.file(relsPath)?.async('string')
        if (relsStr) {
          const relsDoc = parser.parseFromString(relsStr, 'application/xml')
          const relEls = relsDoc.getElementsByTagName('Relationship')
          for (let r = 0; r < relEls.length; r++) {
            const id = relEls[r].getAttribute('Id')
            const target = relEls[r].getAttribute('Target')
            if (id && target) {
              const normalized = target.replace(/^\.\.\//, 'ppt/')
              relsMap[id] = normalized
            }
          }
        }

        // Extract Images
        const slideImages: string[] = []
        const blipEls = xmlDoc.getElementsByTagName('a:blip')
        for (let b = 0; b < blipEls.length; b++) {
          const embedId = blipEls[b].getAttribute('r:embed')
          if (embedId && relsMap[embedId]) {
            const imgPath = relsMap[embedId]
            const imgFile = zip.file(imgPath)
            if (imgFile) {
              const blob = await imgFile.async('blob')
              slideImages.push(URL.createObjectURL(blob))
            }
          }
        }

        // Extract text body paragraphs
        let slideTitle = ''
        const paragraphs: { text: string; level: number }[] = []

        const spEls = xmlDoc.getElementsByTagName('p:sp')
        for (let s = 0; s < spEls.length; s++) {
          const sp = spEls[s]
          const ph = sp.getElementsByTagName('p:ph')[0]
          const phType = ph ? ph.getAttribute('type') : null
          const isTitleShape = phType === 'title' || phType === 'ctrTitle'

          const pEls = sp.getElementsByTagName('a:p')
          for (let p = 0; p < pEls.length; p++) {
            const pEl = pEls[p]
            const tEls = pEl.getElementsByTagName('a:t')
            let text = ''
            for (let t = 0; t < tEls.length; t++) {
              text += tEls[t].textContent || ''
            }
            text = text.trim()
            if (!text) continue

            const pPr = pEl.getElementsByTagName('a:pPr')[0]
            const lvl = pPr ? parseInt(pPr.getAttribute('lvl') || '0', 10) : 0

            if (isTitleShape && !slideTitle) {
              slideTitle = text
            } else {
              paragraphs.push({ text, level: lvl })
            }
          }
        }

        if (!slideTitle && paragraphs.length > 0) {
          slideTitle = paragraphs[0].text
        }

        parsed.push({
          slideNumber: i + 1,
          title: slideTitle || (isArabic ? `شريحة ${i + 1}` : `Slide ${i + 1}`),
          paragraphs,
          images: slideImages,
        })
      }

      if (!active) return
      setSlides(parsed)
      setCurrentSlideIndex(0)
      setLoading(false)
    }

    async function parseExcel(buffer: ArrayBuffer) {
      try {
        await loadScript('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js')
        const XLSX = (window as any).XLSX
        if (!XLSX) throw new Error('XLSX library could not be loaded.')

        const wb = XLSX.read(buffer, { type: 'array' })
        const parsedSheets: ParsedSheet[] = []

        for (const sheetName of wb.SheetNames) {
          const sheet = wb.Sheets[sheetName]
          const json = XLSX.utils.sheet_to_json(sheet, {
            header: 1,
            raw: false,
            defval: '',
          }) as any[][]

          const stringRows: string[][] = json.map((row) =>
            Array.isArray(row) ? row.map((c) => (c === null || c === undefined ? '' : String(c))) : [],
          )

          parsedSheets.push({
            name: sheetName,
            rows: stringRows,
          })
        }

        if (!active) return
        setSheets(parsedSheets)
        setActiveSheetIndex(0)
        setLoading(false)
      } catch (err) {
        // Fallback for CSV or if SheetJS fails
        if (filename.toLowerCase().endsWith('.csv')) {
          const decoder = new TextDecoder('utf-8')
          const text = decoder.decode(buffer)
          const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0)
          const rows = lines.map((line) => line.split(','))
          if (!active) return
          setSheets([{ name: 'Sheet1', rows }])
          setLoading(false)
        } else {
          throw err
        }
      }
    }

    async function parseWord(buffer: ArrayBuffer) {
      if (!active) return
      setWordBuffer(buffer)
      setLoading(false)
    }

    parseDocument()

    return () => {
      active = false
    }
  }, [fileUrl, isPptx, isExcel, isWord, filename])

  // Fullscreen toggle handler
  const handleToggleFullscreen = () => {
    if (!containerRef.current) return
    if (!document.fullscreenElement) {
      containerRef.current
        .requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch(() => {})
    } else {
      document
        .exitFullscreen()
        .then(() => setIsFullscreen(false))
        .catch(() => {})
    }
  }

  // Keyboard navigation for PPTX
  useEffect(() => {
    if (!isPptx || slides.length === 0) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault()
        setCurrentSlideIndex((prev) => Math.min(prev + 1, slides.length - 1))
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault()
        setCurrentSlideIndex((prev) => Math.max(prev - 1, 0))
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isPptx, slides.length])

  // Clean up Object URLs when slides unmount
  useEffect(() => {
    return () => {
      slides.forEach((s) => {
        s.images.forEach((imgUrl) => {
          if (imgUrl.startsWith('blob:')) {
            URL.revokeObjectURL(imgUrl)
          }
        })
      })
    }
  }, [slides])

  // Public Viewer URLs
  const absoluteUrl =
    typeof window !== 'undefined' && fileUrl.startsWith('/')
      ? `${window.location.origin}${fileUrl}`
      : fileUrl

  const isPublicUrl =
    absoluteUrl.startsWith('http://') || absoluteUrl.startsWith('https://')
  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.endsWith('.local'))

  const googleViewerUrl = `https://docs.google.com/gview?url=${encodeURIComponent(absoluteUrl)}&embedded=true`
  const officeOnlineViewerUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(absoluteUrl)}`

  // ==========================================
  // RENDER PPTX VIEWER
  // ==========================================
  const renderPptxViewer = () => {
    const currentSlide = slides[currentSlideIndex]
    if (!currentSlide) return null

    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          height: '100%',
          flex: 1,
          minHeight: 0,
          background: '#0f172a',
          color: '#f8fafc',
          borderRadius: '8px',
          overflow: 'hidden',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        {/* Presentation Top Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 16px',
            background: 'rgba(15, 23, 42, 0.95)',
            borderBottom: '1px solid #1e293b',
            fontSize: '0.875rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Presentation size={16} style={{ color: '#f59e0b' }} />
            <span style={{ fontWeight: 600, color: '#f1f5f9' }}>{filename}</span>
            <span
              style={{
                background: '#334155',
                color: '#cbd5e1',
                padding: '2px 8px',
                borderRadius: '12px',
                fontSize: '0.75rem',
                fontWeight: 500,
              }}
            >
              {isArabic ? `شريحة ${currentSlideIndex + 1} من ${slides.length}` : `Slide ${currentSlideIndex + 1} of ${slides.length}`}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={() => setCurrentSlideIndex((prev) => Math.max(prev - 1, 0))}
              disabled={currentSlideIndex === 0}
              style={{
                ...navBtnStyle,
                opacity: currentSlideIndex === 0 ? 0.4 : 1,
                cursor: currentSlideIndex === 0 ? 'not-allowed' : 'pointer',
              }}
              title="Previous Slide"
            >
              <ChevronLeft size={16} />
              <span>{isArabic ? 'السابقة' : 'Prev'}</span>
            </button>
            <button
              type="button"
              onClick={() => setCurrentSlideIndex((prev) => Math.min(prev + 1, slides.length - 1))}
              disabled={currentSlideIndex === slides.length - 1}
              style={{
                ...navBtnStyle,
                opacity: currentSlideIndex === slides.length - 1 ? 0.4 : 1,
                cursor: currentSlideIndex === slides.length - 1 ? 'not-allowed' : 'pointer',
              }}
              title="Next Slide"
            >
              <span>{isArabic ? 'التالية' : 'Next'}</span>
              <ChevronRight size={16} />
            </button>
            <button
              type="button"
              onClick={handleToggleFullscreen}
              style={navBtnStyle}
              title={isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
            >
              {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
          </div>
        </div>

        {/* Main Presentation Stage & Thumbnail Rail */}
        <div
          style={{
            display: 'flex',
            flex: 1,
            overflow: 'hidden',
            position: 'relative',
          }}
        >
          {/* Thumbnails Sidebar */}
          <div
            style={{
              width: '180px',
              borderRight: '1px solid #1e293b',
              background: '#090d16',
              overflowY: 'auto',
              padding: '12px 8px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div
              style={{
                fontSize: '0.75rem',
                color: '#94a3b8',
                fontWeight: 600,
                textTransform: 'uppercase',
                padding: '0 4px 6px',
                letterSpacing: '0.5px',
              }}
            >
              {isArabic ? 'الشرائح' : 'Slides'} ({slides.length})
            </div>
            {slides.map((s, idx) => {
              const isActive = idx === currentSlideIndex
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrentSlideIndex(idx)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    padding: '8px',
                    borderRadius: '6px',
                    background: isActive ? '#1e293b' : 'transparent',
                    border: isActive ? '1px solid #3b82f6' : '1px solid transparent',
                    cursor: 'pointer',
                    textAlign: 'left',
                    color: isActive ? '#fff' : '#94a3b8',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 600, color: isActive ? '#60a5fa' : '#64748b' }}>
                      #{idx + 1}
                    </span>
                    {s.images.length > 0 && (
                      <span style={{ fontSize: '0.68rem', color: '#64748b' }}>📷 {s.images.length}</span>
                    )}
                  </div>
                  <div
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 500,
                      lineHeight: '1.2',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {s.title}
                  </div>
                </button>
              )
            })}
          </div>

          {/* Current Slide Display Canvas (16:9 Aspect Ratio Container) */}
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '24px',
              background: '#020617',
              overflow: 'auto',
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: '820px',
                aspectRatio: '16 / 9',
                background: '#ffffff',
                color: '#0f172a',
                borderRadius: '10px',
                padding: '36px 42px',
                boxShadow: '0 12px 32px rgba(0,0,0,0.5)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-start',
                overflow: 'auto',
                position: 'relative',
              }}
            >
              {/* Slide Header / Title */}
              <div
                style={{
                  borderBottom: '3px solid #3b82f6',
                  paddingBottom: '12px',
                  marginBottom: '20px',
                }}
              >
                <h2
                  style={{
                    margin: 0,
                    fontSize: '1.65rem',
                    fontWeight: 700,
                    color: '#1e293b',
                    lineHeight: '1.3',
                  }}
                >
                  {currentSlide.title}
                </h2>
              </div>

              {/* Slide Body: Text Content & Extracted Images */}
              <div
                style={{
                  display: 'flex',
                  flex: 1,
                  gap: '24px',
                  overflow: 'auto',
                }}
              >
                {/* Paragraphs and Bullets */}
                <div style={{ flex: 2, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {currentSlide.paragraphs.length > 0 ? (
                    currentSlide.paragraphs.map((p, pIdx) => {
                      if (p.text === currentSlide.title && pIdx === 0) return null
                      const indent = p.level * 20
                      return (
                        <div
                          key={pIdx}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '8px',
                            marginLeft: `${indent}px`,
                            fontSize: '0.98rem',
                            lineHeight: '1.5',
                            color: '#334155',
                          }}
                        >
                          <span style={{ color: '#3b82f6', fontWeight: 'bold' }}>•</span>
                          <span>{p.text}</span>
                        </div>
                      )
                    })
                  ) : (
                    <div style={{ color: '#94a3b8', fontStyle: 'italic', padding: '10px 0' }}>
                      {isArabic ? 'هذه الشريحة لا تحتوي على نصوص تفصيلية.' : 'This slide does not contain bullet text.'}
                    </div>
                  )}
                </div>

                {/* Embedded Images */}
                {currentSlide.images.length > 0 && (
                  <div
                    style={{
                      flex: 1.2,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {currentSlide.images.map((imgUrl, imgIdx) => (
                      <img
                        key={imgIdx}
                        src={imgUrl}
                        alt={`Slide Image ${imgIdx + 1}`}
                        style={{
                          maxWidth: '100%',
                          maxHeight: '220px',
                          objectFit: 'contain',
                          borderRadius: '6px',
                          border: '1px solid #e2e8f0',
                          boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Slide Footer */}
              <div
                style={{
                  marginTop: 'auto',
                  paddingTop: '12px',
                  borderTop: '1px solid #f1f5f9',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '0.75rem',
                  color: '#94a3b8',
                }}
              >
                <span>{filename}</span>
                <span>
                  {currentSlideIndex + 1} / {slides.length}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ==========================================
  // RENDER EXCEL VIEWER
  // ==========================================
  const renderExcelViewer = () => {
    const currentSheet = sheets[activeSheetIndex]
    if (!currentSheet) return null

    const allRows = currentSheet.rows
    const headerRow = allRows[0] || []
    const bodyRows = allRows.slice(1)

    // Filter rows by search keyword with Arabic and case-insensitive normalization
    const normalizedQuery = normalizeSearchText(searchFilter)
    const filteredBodyRows = normalizedQuery
      ? bodyRows.filter((row) =>
          row.some((cell) =>
            normalizeSearchText(String(cell || '')).includes(normalizedQuery),
          ),
        )
      : bodyRows

    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          height: '100%',
          minHeight: '480px',
          background: 'var(--theme-elevation-0, #ffffff)',
          border: '1px solid var(--theme-elevation-150, #e2e8f0)',
          borderRadius: '8px',
          overflow: 'hidden',
        }}
      >
        {/* Spreadsheet Toolbar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 16px',
            background: 'var(--theme-elevation-50, #f8fafc)',
            borderBottom: '1px solid var(--theme-elevation-150, #e2e8f0)',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileSpreadsheet size={18} style={{ color: '#10b981' }} />
            <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{filename}</span>
            <span
              style={{
                fontSize: '0.75rem',
                color: 'var(--theme-elevation-600, #64748b)',
                background: 'var(--theme-elevation-100, #f1f5f9)',
                padding: '2px 8px',
                borderRadius: '12px',
              }}
            >
              {allRows.length} {isArabic ? 'صفوف' : 'rows'} × {headerRow.length} {isArabic ? 'أعمدة' : 'cols'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {/* Search Filter */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                background: '#ffffff',
                border: '1px solid var(--theme-elevation-250, #cbd5e1)',
                borderRadius: '6px',
                padding: '4px 10px',
              }}
            >
              <Search size={14} style={{ color: '#64748b', flexShrink: 0 }} />
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder={isArabic ? 'بحث في الجدول...' : 'Search spreadsheet...'}
                style={{
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                  color: '#0f172a',
                  WebkitTextFillColor: '#0f172a',
                  caretColor: '#2563eb',
                  fontSize: '0.85rem',
                  fontWeight: 500,
                  width: '180px',
                }}
              />
              {searchFilter && (
                <button
                  type="button"
                  onClick={() => setSearchFilter('')}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    padding: 0,
                    color: '#64748b',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  title={isArabic ? 'مسح البحث' : 'Clear search'}
                >
                  <X size={14} />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={handleToggleFullscreen}
              style={actionIconBtnStyle}
              title={isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          </div>
        </div>

        {/* Scrollable Table Grid */}
        <div
          style={{
            flex: 1,
            overflow: 'auto',
            maxHeight: '440px',
            background: '#ffffff',
          }}
        >
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '0.82rem',
              textAlign: isArabic ? 'right' : 'left',
              fontFamily: 'system-ui, -apple-system, sans-serif',
            }}
          >
            <thead
              style={{
                position: 'sticky',
                top: 0,
                background: '#f1f5f9',
                zIndex: 2,
                boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
              }}
            >
              <tr>
                <th
                  style={{
                    padding: '8px 12px',
                    border: '1px solid #cbd5e1',
                    background: '#e2e8f0',
                    width: '45px',
                    textAlign: 'center',
                    color: '#64748b',
                    fontWeight: 600,
                  }}
                >
                  #
                </th>
                {headerRow.map((cell, cIdx) => (
                  <th
                    key={cIdx}
                    style={{
                      padding: '8px 14px',
                      border: '1px solid #cbd5e1',
                      color: '#1e293b',
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {cell || String.fromCharCode(65 + (cIdx % 26))}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredBodyRows.length > 0 ? (
                filteredBodyRows.slice(0, 200).map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    style={{
                      background: rIdx % 2 === 0 ? '#ffffff' : '#f8fafc',
                      transition: 'background 0.1s',
                    }}
                  >
                    <td
                      style={{
                        padding: '6px 10px',
                        border: '1px solid #e2e8f0',
                        background: '#f8fafc',
                        textAlign: 'center',
                        color: '#94a3b8',
                        fontWeight: 500,
                        fontSize: '0.75rem',
                      }}
                    >
                      {rIdx + 1}
                    </td>
                    {headerRow.map((_, cIdx) => (
                      <td
                        key={cIdx}
                        style={{
                          padding: '6px 14px',
                          border: '1px solid #e2e8f0',
                          color: '#334155',
                          whiteSpace: 'nowrap',
                          maxWidth: '280px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {row[cIdx] !== undefined ? row[cIdx] : ''}
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={headerRow.length + 1}
                    style={{
                      padding: '2.5rem 1rem',
                      textAlign: 'center',
                      color: 'var(--theme-elevation-500, #64748b)',
                    }}
                  >
                    <p style={{ margin: '0 0 10px', fontSize: '0.9rem', fontWeight: 500 }}>
                      {isArabic
                        ? `لا توجد نتائج مطابقة لـ "${searchFilter}"`
                        : `No matching rows found for "${searchFilter}".`}
                    </p>
                    <button
                      type="button"
                      onClick={() => setSearchFilter('')}
                      style={{
                        padding: '4px 12px',
                        background: 'var(--theme-elevation-150, #f1f5f9)',
                        border: '1px solid var(--theme-elevation-250, #cbd5e1)',
                        borderRadius: '4px',
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                        color: 'var(--theme-elevation-800, #1e293b)',
                        fontWeight: 500,
                      }}
                    >
                      {isArabic ? 'إعادة ضبط البحث وعرض الكل' : 'Reset search & show all'}
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {filteredBodyRows.length > 200 && (
            <div
              style={{
                padding: '8px 16px',
                textAlign: 'center',
                background: '#f8fafc',
                borderTop: '1px solid #e2e8f0',
                color: '#64748b',
                fontSize: '0.78rem',
              }}
            >
              {isArabic
                ? `عرض أول 200 صف من إجمالي ${filteredBodyRows.length} صف`
                : `Showing first 200 of ${filteredBodyRows.length} rows`}
            </div>
          )}
        </div>

        {/* Sheet Tabs Bar */}
        {sheets.length > 1 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '6px 12px',
              background: 'var(--theme-elevation-100, #f1f5f9)',
              borderTop: '1px solid var(--theme-elevation-200, #cbd5e1)',
              gap: '6px',
              overflowX: 'auto',
            }}
          >
            {sheets.map((s, idx) => {
              const isActive = idx === activeSheetIndex
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveSheetIndex(idx)}
                  style={{
                    padding: '4px 12px',
                    borderRadius: '4px',
                    fontSize: '0.78rem',
                    fontWeight: isActive ? 600 : 500,
                    background: isActive ? '#ffffff' : 'transparent',
                    color: isActive ? '#10b981' : '#64748b',
                    border: isActive ? '1px solid #cbd5e1' : '1px solid transparent',
                    cursor: 'pointer',
                    boxShadow: isActive ? '0 1px 2px rgba(0,0,0,0.05)' : 'none',
                  }}
                >
                  <Table size={12} style={{ display: 'inline', marginRight: '4px' }} />
                  {s.name}
                </button>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  // ==========================================
  // WORD DOCX VIEWER COMPONENT
  // ==========================================
  const renderWordViewer = () => {
    if (!wordBuffer) return null
    return (
      <WordViewer
        buffer={wordBuffer}
        filename={filename}
        filesize={filesize}
        isArabic={isArabic}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
      />
    )
  }

  // ==========================================
  // MAIN COMPONENT RENDER
  // ==========================================
  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: isFullscreen ? '100vh' : height || '500px',
        maxHeight: isFullscreen ? '100vh' : height || '500px',
        minHeight: 0,
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        borderRadius: '8px',
        overflow: 'hidden',
        background: 'var(--theme-elevation-50, #f8fafc)',
        border: '1px solid var(--theme-elevation-150, #e2e8f0)',
        boxShadow: isFullscreen ? 'none' : '0 1px 3px rgba(0,0,0,0.04)',
      }}
    >
      {/* Main Content Area */}
      <div
        style={{
          flex: 1,
          height: '100%',
          minHeight: 0,
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {viewerMode === 'google' ? (
          <iframe
            src={googleViewerUrl}
            title={filename}
            style={{ width: '100%', height: '100%', minHeight: height, border: 'none' }}
          />
        ) : viewerMode === 'office' ? (
          <iframe
            src={officeOnlineViewerUrl}
            title={filename}
            style={{ width: '100%', height: '100%', minHeight: height, border: 'none' }}
          />
        ) : (
          /* Built-in Preview */
          <>
            {loading && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minHeight: height,
                  gap: '12px',
                  color: 'var(--theme-elevation-600)',
                }}
              >
                <RefreshCw
                  size={32}
                  style={{
                    color: '#3b82f6',
                    animation: 'spin 1s linear infinite',
                  }}
                />
                <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>
                  {isArabic ? 'جاري تجهيز معاينة الملف...' : 'Parsing document for preview...'}
                </span>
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
                  padding: '3rem 2rem',
                  minHeight: height,
                  gap: '14px',
                  textAlign: 'center',
                }}
              >
                <AlertCircle size={48} style={{ color: '#ef4444' }} />
                <div style={{ maxWidth: '420px' }}>
                  <p style={{ margin: '0 0 6px', fontWeight: 600, fontSize: '1rem' }}>
                    {isArabic ? 'تعذر إتمام المعاينة المباشرة' : 'Could not parse document preview'}
                  </p>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>{error}</p>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {onOpenNewTab && (
                    <button type="button" onClick={onOpenNewTab} style={secondaryBtnStyle}>
                      <ExternalLink size={14} />
                      <span>{isArabic ? 'فتح في نافذة جديدة' : 'Open in New Tab'}</span>
                    </button>
                  )}
                  {onDownload && (
                    <button type="button" onClick={onDownload} style={primaryBtnStyle}>
                      <Download size={14} />
                      <span>{isArabic ? 'تنزيل الملف' : 'Download File'}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {!loading && !error && (
              <>
                {isPptx && renderPptxViewer()}
                {isExcel && renderExcelViewer()}
                {isWord && renderWordViewer()}
                {!isPptx && !isExcel && !isWord && (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '3rem 2rem',
                      minHeight: height,
                      gap: '12px',
                    }}
                  >
                    <FileText size={48} style={{ color: '#f59e0b' }} />
                    <p style={{ margin: 0, fontWeight: 600 }}>{filename}</p>
                    <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
                      {formatFileSize(filesize)}
                    </p>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}

const tabBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '4px 10px',
  borderRadius: '4px',
  border: 'none',
  fontSize: '0.78rem',
  cursor: 'pointer',
  transition: 'all 0.15s ease',
}

const navBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  padding: '4px 10px',
  background: '#1e293b',
  border: '1px solid #334155',
  borderRadius: '4px',
  color: '#f8fafc',
  fontSize: '0.78rem',
  fontWeight: 500,
}

const primaryBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '8px 16px',
  background: '#2563eb',
  color: '#ffffff',
  border: 'none',
  borderRadius: '6px',
  fontSize: '0.85rem',
  fontWeight: 600,
  cursor: 'pointer',
}

const secondaryBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '8px 16px',
  background: 'var(--theme-elevation-100, #f1f5f9)',
  color: 'var(--theme-elevation-800, #1e293b)',
  border: '1px solid var(--theme-elevation-250, #cbd5e1)',
  borderRadius: '6px',
  fontSize: '0.85rem',
  fontWeight: 500,
  cursor: 'pointer',
}
