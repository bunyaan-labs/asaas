'use client'

import React, { useState, useRef } from 'react'
import {
  Upload,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Sparkles,
  ArrowRight,
  RefreshCw,
} from 'lucide-react'
import type {
  ImportPlatform,
  ImportFileFormat,
  NormalizedProductImport,
  ImportOptions,
  ImportProgressResult,
} from '@/ecommerce/services/import/types'
import {
  previewProductImportAction,
  executeProductImportAction,
} from '@/ecommerce/actions/importProducts.action'

interface ImportProductsDialogProps {
  platform: ImportPlatform
  platformName: string
  supportedFormats: ImportFileFormat[]
  isOpen: boolean
  onClose: () => void
}

export const ImportProductsDialog: React.FC<ImportProductsDialogProps> = ({
  platform,
  platformName,
  supportedFormats,
  isOpen,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [fileFormat, setFileFormat] = useState<ImportFileFormat>(supportedFormats[0])
  const [isParsing, setIsParsing] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [parseError, setParseError] = useState<string | null>(null)
  const [parsedProducts, setParsedProducts] = useState<NormalizedProductImport[]>([])
  const [importResult, setImportResult] = useState<ImportProgressResult | null>(null)

  // Options
  const [publishStatus, setPublishStatus] = useState<'published' | 'draft'>('published')
  const [autoCreateCategories, setAutoCreateCategories] = useState(true)
  const [downloadImages, setDownloadImages] = useState(true)

  if (!isOpen) return null

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setSelectedFile(file)
    setParseError(null)
    setImportResult(null)
    setParsedProducts([])

    const ext = file.name.split('.').pop()?.toLowerCase()
    let detectedFormat: ImportFileFormat = 'csv'
    if (ext === 'json') detectedFormat = 'json'
    else if (ext === 'xml') detectedFormat = 'xml'
    else detectedFormat = 'csv'

    setFileFormat(detectedFormat)

    setIsParsing(true)
    try {
      const text = await file.text()
      const previewRes = await previewProductImportAction({
        fileContent: text,
        platform,
        fileFormat: detectedFormat,
      })

      setIsParsing(false)

      if (previewRes.success && previewRes.preview) {
        const { parseProducts } = await import('@/ecommerce/services/import/parsers')
        const allProducts = parseProducts(text, platform, detectedFormat)
        setParsedProducts(allProducts)
      } else {
        setParseError(previewRes.error || 'Failed to parse the uploaded file.')
      }
    } catch (err: any) {
      setIsParsing(false)
      setParseError(err?.message || 'Error reading file.')
    }
  }

  const handleRunImport = async () => {
    if (parsedProducts.length === 0) return

    setIsImporting(true)
    setParseError(null)

    try {
      const options: ImportOptions = {
        platform,
        publishStatus,
        autoCreateCategories,
        downloadImages,
      }

      const res = await executeProductImportAction({
        products: parsedProducts,
        options,
      })

      setIsImporting(false)

      if (res.success && res.result) {
        setImportResult(res.result)
      } else {
        setParseError(res.error || 'Failed to execute import.')
      }
    } catch (err: any) {
      setIsImporting(false)
      setParseError(err?.message || 'An unexpected error occurred during import.')
    }
  }

  const handleReset = () => {
    setSelectedFile(null)
    setParsedProducts([])
    setImportResult(null)
    setParseError(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.65)',
        backdropFilter: 'blur(4px)',
        padding: '16px',
      }}
    >
      <style>{`
        .asaas-modal-card {
          width: 100%;
          max-width: 780px;
          max-height: 88vh;
          background: var(--theme-elevation-50, #ffffff);
          color: var(--theme-text, #0f172a);
          border: 1px solid var(--theme-elevation-200, var(--theme-border-color, #e2e8f0));
          border-radius: 16px;
          box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          font-family: inherit;
          animation: asaasModalPop 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes asaasModalPop {
          from { opacity: 0; transform: scale(0.95) translateY(8px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        .asaas-modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 16px 24px;
          border-bottom: 1px solid var(--theme-elevation-150, #f1f5f9);
          background: var(--theme-elevation-100, #f8fafc);
        }
        .asaas-modal-body {
          padding: 24px;
          overflow-y: auto;
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 20px;
        }
        .asaas-modal-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 16px 24px;
          border-top: 1px solid var(--theme-elevation-150, #f1f5f9);
          background: var(--theme-elevation-100, #f8fafc);
        }
        .asaas-dropzone {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 32px 24px;
          border: 2px dashed var(--theme-elevation-300, #cbd5e1);
          border-radius: 12px;
          background: var(--theme-elevation-100, #f8fafc);
          cursor: pointer;
          transition: all 0.2s ease;
          text-align: center;
        }
        .asaas-dropzone:hover {
          border-color: var(--theme-primary-500, #3b82f6);
          background: var(--theme-elevation-150, #f1f5f9);
        }
        .asaas-btn-primary {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 20px;
          font-size: 13px;
          font-weight: 600;
          border-radius: 8px;
          background: var(--theme-primary-500, #2563eb);
          color: #ffffff;
          border: none;
          cursor: pointer;
          transition: background 0.15s ease;
          font-family: inherit;
        }
        .asaas-btn-primary:hover:not(:disabled) {
          background: var(--theme-primary-600, #1d4ed8);
        }
        .asaas-btn-primary:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .asaas-btn-secondary {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 10px 18px;
          font-size: 13px;
          font-weight: 600;
          border-radius: 8px;
          background: transparent;
          color: var(--theme-text, #334155);
          border: 1px solid var(--theme-elevation-300, #cbd5e1);
          cursor: pointer;
          transition: background 0.15s ease;
          font-family: inherit;
        }
        .asaas-btn-secondary:hover {
          background: var(--theme-elevation-150, #f1f5f9);
        }
        .asaas-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 12px;
          text-align: left;
        }
        .asaas-table th {
          padding: 8px 10px;
          font-weight: 600;
          background: var(--theme-elevation-150, #f1f5f9);
          border-bottom: 1px solid var(--theme-elevation-250, #e2e8f0);
          color: var(--theme-text, #475569);
        }
        .asaas-table td {
          padding: 8px 10px;
          border-bottom: 1px solid var(--theme-elevation-150, #f1f5f9);
        }
      `}</style>

      <div className="asaas-modal-card">
        {/* Header */}
        <div className="asaas-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: 'var(--theme-primary-100, rgba(59, 130, 246, 0.1))',
                color: 'var(--theme-primary-500, #3b82f6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Upload style={{ width: '18px', height: '18px' }} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700' }}>
                Import Products from {platformName}
              </h3>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', opacity: 0.65 }}>
                Supported formats: {supportedFormats.map((f) => f.toUpperCase()).join(', ')}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              padding: '6px',
              borderRadius: '6px',
              color: 'inherit',
              opacity: 0.6,
            }}
          >
            <X style={{ width: '20px', height: '20px' }} />
          </button>
        </div>

        {/* Content Body */}
        <div className="asaas-modal-body">
          {/* Error Banner */}
          {parseError && (
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                padding: '12px 16px',
                borderRadius: '10px',
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: '#ef4444',
                fontSize: '13px',
              }}
            >
              <AlertCircle
                style={{ width: '18px', height: '18px', flexShrink: 0, marginTop: '2px' }}
              />
              <div>
                <strong>Error: </strong>
                <span>{parseError}</span>
              </div>
            </div>
          )}

          {/* Step 1: File Upload */}
          {!importResult && (
            <div>
              <div onClick={() => fileInputRef.current?.click()} className="asaas-dropzone">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={supportedFormats.map((f) => `.${f}`).join(',')}
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />

                <div
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '12px',
                    background: 'var(--theme-elevation-200, #e2e8f0)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '12px',
                    color: 'var(--theme-primary-500, #3b82f6)',
                  }}
                >
                  {isParsing ? (
                    <Loader2
                      style={{
                        width: '24px',
                        height: '24px',
                        animation: 'spin 1s linear infinite',
                      }}
                    />
                  ) : (
                    <FileText style={{ width: '24px', height: '24px' }} />
                  )}
                </div>

                <p style={{ margin: 0, fontSize: '14px', fontWeight: '600' }}>
                  {selectedFile
                    ? selectedFile.name
                    : `Click or Drag & Drop your ${platformName} export file`}
                </p>
                <p style={{ margin: '4px 0 0 0', fontSize: '12px', opacity: 0.6 }}>
                  {supportedFormats.map((f) => `.${f.toUpperCase()}`).join(' or ')}
                </p>
              </div>
            </div>
          )}

          {/* Step 2: Parsed Preview & Options */}
          {parsedProducts.length > 0 && !importResult && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '13px',
                    fontWeight: '600',
                  }}
                >
                  <Sparkles
                    style={{
                      width: '16px',
                      height: '16px',
                      color: 'var(--theme-primary-500, #3b82f6)',
                    }}
                  />
                  <span>Found {parsedProducts.length} Products to Import</span>
                </div>
                <button
                  onClick={handleReset}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '12px',
                    opacity: 0.7,
                    textDecoration: 'underline',
                    color: 'inherit',
                  }}
                >
                  Choose another file
                </button>
              </div>

              {/* Preview Table */}
              <div
                style={{
                  border: '1px solid var(--theme-elevation-200, #e2e8f0)',
                  borderRadius: '10px',
                  overflow: 'hidden',
                  maxHeight: '180px',
                  overflowY: 'auto',
                }}
              >
                <table className="asaas-table">
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Price</th>
                      <th>Original Price</th>
                      <th>Categories</th>
                      <th>Images</th>
                      <th>Stock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsedProducts.slice(0, 8).map((prod, idx) => (
                      <tr key={idx}>
                        <td
                          style={{
                            fontWeight: '500',
                            maxWidth: '200px',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {prod.title}
                        </td>
                        <td
                          style={{ fontWeight: '600', color: 'var(--theme-primary-500, #3b82f6)' }}
                        >
                          ${prod.price.toFixed(2)}
                        </td>
                        <td style={{ opacity: 0.7 }}>
                          {prod.compareAtPrice ? `$${prod.compareAtPrice.toFixed(2)}` : '—'}
                        </td>
                        <td
                          style={{
                            opacity: 0.7,
                            maxWidth: '120px',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {prod.categories?.join(', ') || '—'}
                        </td>
                        <td style={{ opacity: 0.7 }}>
                          {prod.thumbnailUrl ? '1 + Gallery' : 'None'}
                        </td>
                        <td style={{ opacity: 0.7 }}>{prod.inventory ?? 10}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Options */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                  gap: '12px',
                  padding: '14px',
                  borderRadius: '10px',
                  background: 'var(--theme-elevation-100, #f8fafc)',
                  border: '1px solid var(--theme-elevation-200, #e2e8f0)',
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                    fontSize: '12px',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={downloadImages}
                    onChange={(e) => setDownloadImages(e.target.checked)}
                    style={{ marginTop: '2px' }}
                  />
                  <div>
                    <strong>Upload Images to product-media</strong>
                    <p style={{ margin: '2px 0 0 0', opacity: 0.65, fontSize: '11px' }}>
                      Downloads external image URLs and attaches them to products
                    </p>
                  </div>
                </label>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                    fontSize: '12px',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={autoCreateCategories}
                    onChange={(e) => setAutoCreateCategories(e.target.checked)}
                    style={{ marginTop: '2px' }}
                  />
                  <div>
                    <strong>Auto-Create Missing Categories</strong>
                    <p style={{ margin: '2px 0 0 0', opacity: 0.65, fontSize: '11px' }}>
                      Creates categories under Products if they do not exist
                    </p>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* Step 3: Completed Results */}
          {importResult && (
            <div
              style={{
                textAlign: 'center',
                padding: '16px 0',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
              }}
            >
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  background: 'rgba(16, 185, 129, 0.12)',
                  color: '#10b981',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto',
                }}
              >
                <CheckCircle2 style={{ width: '32px', height: '32px' }} />
              </div>

              <div>
                <h4 style={{ margin: 0, fontSize: '18px', fontWeight: '700' }}>
                  Import Completed!
                </h4>
                <p style={{ margin: '4px 0 0 0', fontSize: '13px', opacity: 0.65 }}>
                  Successfully imported products into your store catalogue.
                </p>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: '10px',
                }}
              >
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    background: 'var(--theme-elevation-100, #f8fafc)',
                    border: '1px solid var(--theme-elevation-200, #e2e8f0)',
                  }}
                >
                  <span style={{ fontSize: '11px', opacity: 0.6 }}>Total</span>
                  <div style={{ fontSize: '20px', fontWeight: '700', marginTop: '2px' }}>
                    {importResult.total}
                  </div>
                </div>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    background: 'rgba(16, 185, 129, 0.08)',
                    border: '1px solid rgba(16, 185, 129, 0.25)',
                    color: '#10b981',
                  }}
                >
                  <span style={{ fontSize: '11px' }}>Created</span>
                  <div style={{ fontSize: '20px', fontWeight: '700', marginTop: '2px' }}>
                    {importResult.created}
                  </div>
                </div>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    background: 'rgba(59, 130, 246, 0.08)',
                    border: '1px solid rgba(59, 130, 246, 0.25)',
                    color: '#3b82f6',
                  }}
                >
                  <span style={{ fontSize: '11px' }}>Updated</span>
                  <div style={{ fontSize: '20px', fontWeight: '700', marginTop: '2px' }}>
                    {importResult.updated}
                  </div>
                </div>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    background: 'rgba(168, 85, 247, 0.08)',
                    border: '1px solid rgba(168, 85, 247, 0.25)',
                    color: '#a855f7',
                  }}
                >
                  <span style={{ fontSize: '11px' }}>Images</span>
                  <div style={{ fontSize: '20px', fontWeight: '700', marginTop: '2px' }}>
                    {importResult.importedImages}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="asaas-modal-footer">
          <button onClick={onClose} className="asaas-btn-secondary">
            {importResult ? 'Close' : 'Cancel'}
          </button>

          {parsedProducts.length > 0 && !importResult && (
            <button onClick={handleRunImport} disabled={isImporting} className="asaas-btn-primary">
              {isImporting ? (
                <>
                  <Loader2
                    style={{ width: '16px', height: '16px', animation: 'spin 1s linear infinite' }}
                  />
                  <span>Importing {parsedProducts.length} items...</span>
                </>
              ) : (
                <>
                  <span>Start Import ({parsedProducts.length} Items)</span>
                  <ArrowRight style={{ width: '16px', height: '16px' }} />
                </>
              )}
            </button>
          )}

          {importResult && (
            <button
              onClick={() => {
                onClose()
                window.location.reload()
              }}
              className="asaas-btn-primary"
            >
              <RefreshCw style={{ width: '16px', height: '16px' }} />
              <span>Refresh Products</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default ImportProductsDialog
