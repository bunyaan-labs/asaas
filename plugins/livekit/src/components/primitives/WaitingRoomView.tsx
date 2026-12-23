'use client'
import React from 'react'

export interface WaitingRoomViewProps {
  hostName?: string
  message?: string
  className?: string
  style?: React.CSSProperties
}

export function WaitingRoomView({
  hostName,
  message,
  className,
  style,
}: WaitingRoomViewProps) {
  return (
    <div
      className={className}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 320,
        padding: 40,
        backgroundColor: '#0f172a',
        borderRadius: 20,
        color: '#fff',
        textAlign: 'center',
        gap: 16,
        ...style,
      }}
    >
      {/* Animated ring */}
      <div
        style={{
          width: 80,
          height: 80,
          borderRadius: '50%',
          border: '3px solid #4f46e5',
          borderTopColor: 'transparent',
          animation: 'spin 1.2s linear infinite',
          marginBottom: 8,
        }}
      />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>
        Please wait…
      </h2>
      <p style={{ margin: 0, color: '#94a3b8', fontSize: 15, maxWidth: 320 }}>
        {message ??
          (hostName
            ? `${hostName} will admit you shortly.`
            : 'The host will admit you shortly.')}
      </p>
    </div>
  )
}
