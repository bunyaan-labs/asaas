'use client'

import React, { useState } from 'react'
import { Button, toast, useTranslation } from '@payloadcms/ui'

type SeedTarget = 'products' | 'services' | 'posts'

interface SeedContentResponse {
  target?: SeedTarget
  success: boolean
  created: string[]
  skipped: string[]
  errors: string[]
  message: string
}

export const SeedContentButtons: React.FC = () => {
  const { i18n: payloadI18n } = useTranslation()
  const [activeTarget, setActiveTarget] = useState<SeedTarget | null>(null)
  const [lastResult, setLastResult] = useState<SeedContentResponse | null>(null)

  const isArabic =
    payloadI18n?.language === 'ar' ||
    (typeof document !== 'undefined' &&
      (document.documentElement.lang?.startsWith('ar') || document.documentElement.dir === 'rtl'))

  const labels = isArabic
    ? {
        heading: 'تهيئة المحتوى التجريبي',
        description:
          'أضف منتجات أو خدمات أو مقالات تجريبية بأمان. لا تقوم هذه الأزرار بتحديث أو حذف أو استبدال أي عنصر موجود — بل تُضيف فقط العناصر الجديدة التي لا يوجد لها عنوان مطابق مسبقاً.',
        products: 'تهيئة المنتجات',
        services: 'تهيئة الخدمات',
        posts: 'تهيئة المقالات',
        seeding: 'جاري التهيئة...',
        created: 'تمت إضافتها',
        skipped: 'تم تخطيها (موجودة مسبقاً)',
        errors: 'أخطاء',
        details: 'عرض التفاصيل',
        toastSuccess: 'اكتملت التهيئة بأمان!',
        toastPartial: 'اكتملت التهيئة مع وجود بعض الأخطاء.',
        toastError: 'تعذر إتمام عملية التهيئة.',
      }
    : {
        heading: 'Seed Sample Content',
        description:
          'Safely add sample products, services, or posts. These buttons never update, delete, or replace any existing document — they only add new ones whose titles do not already exist.',
        products: 'Seed Products',
        services: 'Seed Services',
        posts: 'Seed Posts',
        seeding: 'Seeding...',
        created: 'Added',
        skipped: 'Skipped (already exist)',
        errors: 'Errors',
        details: 'View details',
        toastSuccess: 'Sample content seeded safely!',
        toastPartial: 'Seeding completed with some errors.',
        toastError: 'Failed to seed content.',
      }

  const targetLabelMap: Record<SeedTarget, string> = {
    products: labels.products,
    services: labels.services,
    posts: labels.posts,
  }

  const handleSeed = async (target: SeedTarget) => {
    setActiveTarget(target)
    try {
      const res = await fetch('/api/asaas/seed-content', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ target }),
      })

      const data = (await res.json().catch(() => null)) as SeedContentResponse | null

      if (!res.ok || !data) {
        toast.error(data?.message || labels.toastError)
        return
      }

      const normalized: SeedContentResponse = {
        target: data.target || target,
        success: Boolean(data.success),
        created: Array.isArray(data.created) ? data.created : [],
        skipped: Array.isArray(data.skipped) ? data.skipped : [],
        errors: Array.isArray(data.errors) ? data.errors : [],
        message: data.message || '',
      }

      setLastResult(normalized)

      if (normalized.errors.length > 0) {
        toast.warning(normalized.message || labels.toastPartial)
      } else {
        toast.success(normalized.message || labels.toastSuccess)
      }
    } catch {
      toast.error(labels.toastError)
    } finally {
      setActiveTarget(null)
    }
  }

  return (
    <div
      dir={isArabic ? 'rtl' : 'ltr'}
      style={{
        padding: '20px 0',
        borderTop: '1px solid var(--theme-elevation-150)',
        marginTop: '20px',
        textAlign: 'start',
      }}
    >
      <h4 style={{ margin: '0 0 6px 0' }}>{labels.heading}</h4>
      <p style={{ margin: '0 0 12px 0', color: 'var(--theme-elevation-500)', fontSize: '13px' }}>
        {labels.description}
      </p>

      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <Button
          type="button"
          buttonStyle="secondary"
          size="small"
          margin={false}
          onClick={() => handleSeed('products')}
          disabled={activeTarget !== null}
        >
          {activeTarget === 'products' ? labels.seeding : labels.products}
        </Button>

        <Button
          type="button"
          buttonStyle="secondary"
          size="small"
          margin={false}
          onClick={() => handleSeed('services')}
          disabled={activeTarget !== null}
        >
          {activeTarget === 'services' ? labels.seeding : labels.services}
        </Button>

        <Button
          type="button"
          buttonStyle="secondary"
          size="small"
          margin={false}
          onClick={() => handleSeed('posts')}
          disabled={activeTarget !== null}
        >
          {activeTarget === 'posts' ? labels.seeding : labels.posts}
        </Button>
      </div>

      {lastResult && (
        <div
          style={{
            marginTop: '14px',
            padding: '12px',
            borderRadius: '6px',
            border: '1px solid var(--theme-elevation-150)',
            backgroundColor: 'var(--theme-elevation-50)',
            fontSize: '13px',
          }}
        >
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
            {lastResult.target && (
              <strong style={{ color: 'var(--theme-elevation-800)' }}>
                {targetLabelMap[lastResult.target]}:
              </strong>
            )}
            <span style={{ color: 'var(--theme-success-600)', fontWeight: 500 }}>
              {labels.created}: {lastResult.created.length}
            </span>
            <span style={{ color: 'var(--theme-elevation-600)', fontWeight: 500 }}>
              {labels.skipped}: {lastResult.skipped.length}
            </span>
            {lastResult.errors.length > 0 && (
              <span style={{ color: 'var(--theme-error-600)', fontWeight: 500 }}>
                {labels.errors}: {lastResult.errors.length}
              </span>
            )}
          </div>

          {lastResult.errors.length > 0 && (
            <ul
              style={{
                margin: '8px 0 0 0',
                paddingInlineStart: '18px',
                color: 'var(--theme-error-600)',
                fontSize: '12px',
              }}
            >
              {lastResult.errors.map((err, idx) => (
                <li key={`${err}-${idx}`}>{err}</li>
              ))}
            </ul>
          )}

          {(lastResult.created.length > 0 || lastResult.skipped.length > 0) && (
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
                {lastResult.created.length > 0 && (
                  <div>
                    <strong style={{ display: 'block', marginBottom: '4px' }}>
                      {labels.created} ({lastResult.created.length})
                    </strong>
                    <ul style={{ margin: 0, paddingInlineStart: '16px' }}>
                      {lastResult.created.map((item, idx) => (
                        <li key={`c-${idx}`}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {lastResult.skipped.length > 0 && (
                  <div>
                    <strong style={{ display: 'block', marginBottom: '4px' }}>
                      {labels.skipped} ({lastResult.skipped.length})
                    </strong>
                    <ul style={{ margin: 0, paddingInlineStart: '16px' }}>
                      {lastResult.skipped.map((item, idx) => (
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
