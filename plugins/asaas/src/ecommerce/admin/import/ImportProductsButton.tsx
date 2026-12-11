'use client'

import React, { useState, useRef, useEffect } from 'react'
import {
  UploadCloud,
  ChevronDown,
  FileSpreadsheet,
  Globe,
  ShoppingBag,
  Store,
  Layers,
  Database,
} from 'lucide-react'
import type { ImportPlatform, ImportFileFormat } from '@/ecommerce/services/import/types'
import { ImportProductsDialog } from '@/ecommerce/admin/import/ImportProductsDialog'

interface PlatformOption {
  id: ImportPlatform
  name: string
  subtitle: string
  formats: ImportFileFormat[]
  badge: string
  icon: React.ReactNode
}

const PLATFORMS: PlatformOption[] = [
  {
    id: 'payload',
    name: 'Payload CMS',
    subtitle: 'Native JSON or CSV product export',
    formats: ['json', 'csv'],
    badge: 'JSON / CSV',
    icon: <Database style={{ width: '18px', height: '18px', color: '#10b981' }} />,
  },
  {
    id: 'woocommerce',
    name: 'WP WooCommerce',
    subtitle: 'Standard WooCommerce CSV or XML (WXR)',
    formats: ['csv', 'xml'],
    badge: 'CSV / XML',
    icon: <Globe style={{ width: '18px', height: '18px', color: '#a855f7' }} />,
  },
  {
    id: 'shopify',
    name: 'Shopify',
    subtitle: 'Shopify products CSV or JSON feed',
    formats: ['csv', 'json'],
    badge: 'CSV / JSON',
    icon: <ShoppingBag style={{ width: '18px', height: '18px', color: '#059669' }} />,
  },
  {
    id: 'wix',
    name: 'Wix Stores',
    subtitle: 'Wix Stores CSV or JSON export',
    formats: ['csv', 'json'],
    badge: 'CSV / JSON',
    icon: <Store style={{ width: '18px', height: '18px', color: '#0284c7' }} />,
  },
  {
    id: 'magento',
    name: 'Magento / Adobe Commerce',
    subtitle: 'Magento 2 products CSV or XML feed',
    formats: ['csv', 'xml'],
    badge: 'CSV / XML',
    icon: <Layers style={{ width: '18px', height: '18px', color: '#ea580c' }} />,
  },
  {
    id: 'opencart',
    name: 'OpenCart',
    subtitle: 'OpenCart XML, CSV or JSON catalog',
    formats: ['xml', 'csv', 'json'],
    badge: 'XML / CSV / JSON',
    icon: <FileSpreadsheet style={{ width: '18px', height: '18px', color: '#2563eb' }} />,
  },
]

export const ImportProductsButton: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false)
  const [activePlatform, setActivePlatform] = useState<PlatformOption | null>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        position: 'relative',
        zIndex: 40,
      }}
    >
      <style>{`
        .asaas-import-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          font-size: 13px;
          font-weight: 600;
          font-family: inherit;
          border-radius: 8px;
          background: var(--theme-elevation-100, #f1f5f9);
          color: var(--theme-text, #0f172a);
          border: 1px solid var(--theme-elevation-250, var(--theme-border-color, #cbd5e1));
          cursor: pointer;
          transition: all 0.15s ease-in-out;
          box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
          outline: none;
        }
        .asaas-import-btn:hover {
          background: var(--theme-elevation-150, #e2e8f0);
          border-color: var(--theme-elevation-400, #94a3b8);
          transform: translateY(-1px);
        }
        .asaas-import-dropdown {
          position: absolute;
          top: calc(100% + 6px);
          right: 4px;
          width: 320px;
          background: var(--theme-elevation-50, #ffffff);
          color: var(--theme-text, #0f172a);
          border: 1px solid var(--theme-elevation-200, var(--theme-border-color, #e2e8f0));
          border-radius: 12px;
          padding: 8px;
          box-shadow: 0 12px 30px -4px rgba(0, 0, 0, 0.18), 0 4px 10px -2px rgba(0, 0, 0, 0.08);
          z-index: 9999;
          animation: asaasFadeIn 0.15s ease-out;
        }
        @keyframes asaasFadeIn {
          from { opacity: 0; transform: scale(0.96) translateY(-4px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        .asaas-dropdown-header {
          padding: 6px 10px 8px 10px;
          border-bottom: 1px solid var(--theme-elevation-150, #f1f5f9);
          margin-bottom: 6px;
        }
        .asaas-platform-item {
          display: flex;
          align-items: center;
          gap: 12px;
          width: 100%;
          padding: 8px 10px;
          border-radius: 8px;
          background: transparent;
          border: none;
          text-align: left;
          cursor: pointer;
          transition: background 0.12s ease;
          font-family: inherit;
        }
        .asaas-platform-item:hover {
          background: var(--theme-elevation-100, #f1f5f9);
        }
        .asaas-platform-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 32px;
          height: 32px;
          border-radius: 8px;
          background: var(--theme-elevation-100, #f8fafc);
          border: 1px solid var(--theme-elevation-200, #e2e8f0);
          flex-shrink: 0;
        }
        .asaas-platform-badge {
          display: inline-block;
          font-size: 10px;
          font-weight: 600;
          padding: 2px 6px;
          border-radius: 4px;
          background: var(--theme-elevation-150, #f1f5f9);
          color: var(--theme-elevation-700, #475569);
        }
      `}</style>

      <div style={{ position: 'relative' }} ref={dropdownRef}>
        <button type="button" onClick={() => setIsOpen(!isOpen)} className="asaas-import-btn">
          <UploadCloud
            style={{ width: '16px', height: '16px', color: 'var(--theme-primary-500, #3b82f6)' }}
          />
          <span>Import Products</span>
          <ChevronDown
            style={{
              width: '14px',
              height: '14px',
              transition: 'transform 0.2s ease',
              transform: isOpen ? 'rotate(180deg)' : 'none',
              opacity: 0.7,
            }}
          />
        </button>

        {isOpen && (
          <div className="asaas-import-dropdown">
            <div className="asaas-dropdown-header">
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: '700',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  opacity: 0.6,
                }}
              >
                Select Source Platform
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {PLATFORMS.map((platform) => (
                <button
                  key={platform.id}
                  type="button"
                  onClick={() => {
                    setActivePlatform(platform)
                    setIsOpen(false)
                  }}
                  className="asaas-platform-item"
                >
                  <div className="asaas-platform-icon">{platform.icon}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '4px',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '13px',
                          fontWeight: '600',
                          color: 'var(--theme-text, #0f172a)',
                        }}
                      >
                        {platform.name}
                      </span>
                      <span className="asaas-platform-badge">{platform.badge}</span>
                    </div>
                    <p
                      style={{
                        margin: '2px 0 0 0',
                        fontSize: '11px',
                        opacity: 0.65,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {platform.subtitle}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {activePlatform && (
        <ImportProductsDialog
          platform={activePlatform.id}
          platformName={activePlatform.name}
          supportedFormats={activePlatform.formats}
          isOpen={Boolean(activePlatform)}
          onClose={() => setActivePlatform(null)}
        />
      )}
    </div>
  )
}

export default ImportProductsButton
