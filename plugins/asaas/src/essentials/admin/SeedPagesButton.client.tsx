'use client'

import React, { useState } from 'react'
import { Button, toast, useTranslation } from '@payloadcms/ui'
import { invalidatePagesCache } from './PageSlugStatus'

interface SeedPagesResponse {
  success: boolean
  created: string[]
  skipped: string[]
  errors: string[]
  message: string
}

export const SeedPagesButton: React.FC = () => {
  const { i18n: payloadI18n } = useTranslation()
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<SeedPagesResponse | null>(null)

  const isArabic =
    payloadI18n?.language === 'ar' ||
    (typeof document !== 'undefined' &&
      (document.documentElement.lang?.startsWith('ar') || document.documentElement.dir === 'rtl'))

  const labels = isArabic
    ? {
        heading: 'تهيئة الصفحات الأساسية',
        description:
          'يُنشئ جميع الصفحات الأساسية المفقودة مع مكوّناتها الافتراضية (Blocks) والقوالب وإعدادات الروابط والتنقل الناقصة لتصبح جاهزة للاستخدام. يتم تخطي أي صفحة موجودة بأمان دون استبدال محتواها (لاستبدال الصفحات، استخدم الطرفية: pnpm seed --pages --override).',
        button: 'Seed Pages — تهيئة الصفحات',
        seeding: 'جاري تهيئة الصفحات...',
        created: 'تم الإنشاء / التهيئة',
        skipped: 'تم التخطي (موجودة مسبقاً)',
        errors: 'أخطاء',
        details: 'عرض التفاصيل',
        toastSuccess: 'اكتملت تهيئة الصفحات بأمان!',
        toastPartial: 'اكتملت تهيئة الصفحات مع وجود بعض الأخطاء.',
        toastError: 'تعذر تهيئة الصفحات.',
      }
    : {
        heading: 'Seed Pages',
        description:
          'Creates missing essential pages with their default blocks, templates, and missing slug/navigation setup data so they are ready to use. Existing pages are always skipped safely without overwriting. To overwrite existing pages, developers can run `pnpm seed --pages --override` in the terminal.',
        button: 'Seed Pages',
        seeding: 'Seeding pages...',
        created: 'Created / populated',
        skipped: 'Skipped (already exist)',
        errors: 'Errors',
        details: 'View details',
        toastSuccess: 'Pages seeded safely!',
        toastPartial: 'Page seeding completed with some errors.',
        toastError: 'Failed to seed pages.',
      }

  const handleSeedPages = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/asaas/seed-pages', {
        method: 'POST',
        credentials: 'same-origin',
      })

      const data = (await res.json().catch(() => null)) as SeedPagesResponse | null

      if (!res.ok || !data) {
        toast.error(data?.message || labels.toastError)
        return
      }

      const normalized: SeedPagesResponse = {
        success: Boolean(data.success),
        created: Array.isArray(data.created) ? data.created : [],
        skipped: Array.isArray(data.skipped) ? data.skipped : [],
        errors: Array.isArray(data.errors) ? data.errors : [],
        message: data.message || '',
      }

      setResult(normalized)
      await invalidatePagesCache()

      if (normalized.errors.length > 0) {
        toast.warning(normalized.message || labels.toastPartial)
      } else {
        toast.success(normalized.message || labels.toastSuccess)
      }
    } catch {
      toast.error(labels.toastError)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      dir={isArabic ? 'rtl' : 'ltr'}
      style={{
        padding: '16px',
        marginBottom: '20px',
        borderRadius: '6px',
        border: '1px solid var(--theme-elevation-150)',
        backgroundColor: 'var(--theme-elevation-50)',
        textAlign: 'start',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '16px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ flex: '1 1 320px' }}>
          <h4 style={{ margin: '0 0 6px 0', fontSize: '14px', fontWeight: 600 }}>
            {labels.heading}
          </h4>
          <p
            style={{
              margin: 0,
              fontSize: '13px',
              lineHeight: 1.5,
              color: 'var(--theme-elevation-600)',
            }}
          >
            {labels.description}
          </p>
        </div>

        <div style={{ flexShrink: 0 }}>
          <Button
            type="button"
            buttonStyle="primary"
            size="small"
            onClick={handleSeedPages}
            disabled={loading}
            margin={false}
          >
            {loading ? labels.seeding : labels.button}
          </Button>
        </div>
      </div>

      {result && (
        <div
          style={{
            marginTop: '14px',
            paddingTop: '12px',
            borderTop: '1px solid var(--theme-elevation-150)',
            fontSize: '13px',
          }}
        >
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ color: 'var(--theme-success-600)', fontWeight: 500 }}>
              {labels.created}: {result.created.length}
            </span>
            <span style={{ color: 'var(--theme-elevation-600)', fontWeight: 500 }}>
              {labels.skipped}: {result.skipped.length}
            </span>
            {result.errors.length > 0 && (
              <span style={{ color: 'var(--theme-error-600)', fontWeight: 500 }}>
                {labels.errors}: {result.errors.length}
              </span>
            )}
          </div>

          {result.errors.length > 0 && (
            <ul
              style={{
                margin: '8px 0 0 0',
                paddingInlineStart: '18px',
                color: 'var(--theme-error-600)',
                fontSize: '12px',
              }}
            >
              {result.errors.map((err, idx) => (
                <li key={`${err}-${idx}`}>{err}</li>
              ))}
            </ul>
          )}

          {(result.created.length > 0 || result.skipped.length > 0) && (
            <details style={{ marginTop: '8px' }}>
              <summary
                style={{
                  cursor: 'pointer',
                  fontSize: '12px',
                  color: 'var(--theme-elevation-600)',
                }}
              >
                {labels.details}
              </summary>
              <div
                style={{
                  marginTop: '8px',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '12px',
                  fontSize: '12px',
                  color: 'var(--theme-elevation-700)',
                }}
              >
                {result.created.length > 0 && (
                  <div>
                    <strong style={{ display: 'block', marginBottom: '4px' }}>
                      {labels.created} ({result.created.length})
                    </strong>
                    <ul style={{ margin: 0, paddingInlineStart: '16px' }}>
                      {result.created.map((item, idx) => (
                        <li key={`c-${idx}`}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {result.skipped.length > 0 && (
                  <div>
                    <strong style={{ display: 'block', marginBottom: '4px' }}>
                      {labels.skipped} ({result.skipped.length})
                    </strong>
                    <ul style={{ margin: 0, paddingInlineStart: '16px' }}>
                      {result.skipped.map((item, idx) => (
                        <li key={`s-${idx}`}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  )
}
