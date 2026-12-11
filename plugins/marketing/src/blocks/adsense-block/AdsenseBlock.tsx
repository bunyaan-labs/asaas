'use client'

import React, { useEffect } from 'react'
import Script from 'next/script'
import { cn } from '../../utils/cn'

export interface AdsenseBlockProps {
  id?: string
  blockType?: 'adsense-block'
  dataAdSlot?: string
  dataAdFormat?: string
  dataAdLayout?: string
  dataAdLayoutCustom?: string
  adsenseId?: string
  className?: string
}

export const AdsenseBlock: React.FC<AdsenseBlockProps> = ({
  className,
  dataAdSlot,
  dataAdFormat,
  dataAdLayout,
  dataAdLayoutCustom,
  adsenseId: propsAdsenseId,
}) => {
  // Support both direct props and global app settings
  const adsenseId =
    propsAdsenseId ||
    (typeof window !== 'undefined'
      ? (window as any).__ASAAS_APP_SETTINGS__?.adsenseId || process.env.NEXT_PUBLIC_ADSENSE_ID
      : process.env.NEXT_PUBLIC_ADSENSE_ID)

  // Determine the final layout string to pass to Google
  const finalLayout = dataAdLayout === 'custom' ? dataAdLayoutCustom : dataAdLayout

  useEffect(() => {
    if (adsenseId && dataAdSlot && typeof window !== 'undefined') {
      try {
        // @ts-ignore
        ;(window.adsbygoogle = window.adsbygoogle || []).push({})
      } catch (e) {
        console.error('AdSense push error:', e)
      }
    }
  }, [adsenseId, dataAdSlot])

  // Hide the block entirely if AdSense ID or Slot is missing
  if (!adsenseId || !dataAdSlot) {
    return null
  }

  return (
    <div
      className={cn('w-full my-8 overflow-hidden relative bg-transparent border-none', className)}
    >
      <Script
        id={`adsbygoogle-script-${dataAdSlot}`}
        strategy="lazyOnload"
        crossOrigin="anonymous"
        src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseId}`}
      />
      <div className="container mx-auto flex justify-center">
        <ins
          className="adsbygoogle"
          style={{
            display: 'block',
            width: '100%',
            minHeight: '100px',
            textAlign: 'center',
          }}
          data-ad-client={adsenseId}
          data-ad-slot={dataAdSlot}
          data-ad-format={dataAdFormat || 'auto'}
          data-full-width-responsive="true"
          {...(finalLayout ? { 'data-ad-layout': finalLayout } : {})}
        ></ins>
      </div>
    </div>
  )
}

export default AdsenseBlock
