'use client'
import React, { useState, useRef, useEffect } from 'react'
import { useLiveChat } from '../../hooks/useLiveChat'

export interface LiveChatBoxProps {
  className?: string
  style?: React.CSSProperties
  placeholder?: string
}

export function LiveChatBox({ className, style, placeholder = 'Send a message…' }: LiveChatBoxProps) {
  const { messages, sendMessage } = useLiveChat()
  const [input, setInput] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = () => {
    if (!input.trim()) return
    sendMessage(input.trim())
    setInput('')
  }

  return (
    <div className={className} style={{ display: 'flex', flexDirection: 'column', height: '100%', ...style }}>
      {/* Messages */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {messages.map((msg) => (
          <div key={msg.id} style={{ display: 'flex', flexDirection: 'column', alignItems: msg.isLocal ? 'flex-end' : 'flex-start' }}>
            <span style={{ fontSize: 11, color: '#94a3b8', marginBottom: 2 }}>{msg.name}</span>
            <div style={{
              maxWidth: '80%', padding: '6px 10px', borderRadius: 10,
              backgroundColor: msg.isLocal ? '#4f46e5' : 'rgba(255,255,255,0.08)',
              color: '#fff', fontSize: 13, wordBreak: 'break-word',
            }}>
              {msg.text}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div style={{ padding: '8px', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', gap: 8 }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleSend() }}
          placeholder={placeholder}
          style={{
            flex: 1, padding: '8px 12px', borderRadius: 8,
            border: '1px solid rgba(255,255,255,0.12)',
            backgroundColor: 'rgba(255,255,255,0.05)',
            color: '#fff', fontSize: 13, outline: 'none',
          }}
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={!input.trim()}
          style={{
            padding: '8px 14px', backgroundColor: '#4f46e5', color: '#fff',
            border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13,
          }}
        >
          Send
        </button>
      </div>
    </div>
  )
}
