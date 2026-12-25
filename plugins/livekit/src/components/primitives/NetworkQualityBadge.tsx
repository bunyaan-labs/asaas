'use client'
import React from 'react'

export type NetworkQuality = 'excellent' | 'good' | 'fair' | 'poor' | 'lost'

export interface NetworkQualityBadgeProps {
  quality: NetworkQuality
  className?: string
}

const qualityConfig: Record<NetworkQuality, { bars: number; color: string; label: string }> = {
  excellent: { bars: 4, color: '#22c55e', label: 'Excellent' },
  good: { bars: 3, color: '#86efac', label: 'Good' },
  fair: { bars: 2, color: '#fbbf24', label: 'Fair' },
  poor: { bars: 1, color: '#f97316', label: 'Poor' },
  lost: { bars: 0, color: '#ef4444', label: 'No connection' },
}

export function NetworkQualityBadge({ quality, className }: NetworkQualityBadgeProps) {
  const cfg = qualityConfig[quality]
  return (
    <div className={className} title={cfg.label} style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 16 }}>
      {[1, 2, 3, 4].map((bar) => (
        <div key={bar} style={{
          width: 3,
          height: 4 + bar * 3,
          borderRadius: 1,
          backgroundColor: bar <= cfg.bars ? cfg.color : 'rgba(255,255,255,0.2)',
        }} />
      ))}
    </div>
  )
}
