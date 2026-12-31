'use client'

import type React from 'react'
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useChat } from '@ai-sdk/react'
import { useConfig } from '@payloadcms/ui'
import { DefaultChatTransport } from 'ai'
import type { UIMessage } from 'ai'
import {
  clearConversationAction,
  getConversationHistoryAction,
  loadOlderMessagesAction,
} from '../../actions/conversation.action'
import type { PageContext } from './CopilotProvider'
import { useCopilotActions } from './CopilotProvider'
import { InlineProposalActions } from './InlineProposalActions'
import { NavigationCard } from './NavigationCard'
import { MarkdownContent } from './MarkdownContent'
import { partitionAssistantParts } from './messageParts'
import { emitProposalUpdated } from './proposalEvents'
import { ChartCard } from './insights/ChartCard'
import { useAIDateFormat } from '../hooks/useAIDateFormat'

const GENERIC_ERROR_FALLBACK = 'The AI request failed. Please check your AI Settings or try again.'

/**
 * Reads an ISO timestamp from a UIMessage's metadata (or legacy createdAt field).
 */
export function getMessageTimestamp(message: UIMessage): string | null {
  const rec = message as unknown as {
    metadata?: { createdAt?: unknown }
    createdAt?: unknown
  }
  const candidate = rec?.metadata?.createdAt ?? rec?.createdAt
  if (typeof candidate === 'string' && candidate.trim()) {
    const parsed = new Date(candidate)
    if (!Number.isNaN(parsed.getTime())) {
      return candidate
    }
  }
  if (candidate instanceof Date && !Number.isNaN(candidate.getTime())) {
    return candidate.toISOString()
  }
  return null
}

/**
 * Parses an error surfaced by AI SDK useChat (JSON body or plain message) into
 * an actionable admin-facing message and optional errorType.
 */
export function parseChatErrorDisplay(error: unknown): {
  message: string
  errorType?: string
} {
  const rawMsg =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : error != null
          ? String(error)
          : ''

  if (rawMsg) {
    try {
      const parsed = JSON.parse(rawMsg) as { error?: unknown; errorType?: unknown }
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        return {
          message:
            parsed.error.trim() === 'An error occurred.'
              ? GENERIC_ERROR_FALLBACK
              : parsed.error.trim(),
          errorType: typeof parsed.errorType === 'string' ? parsed.errorType : undefined,
        }
      }
    } catch {
      // Not JSON — inspect raw error text below
    }
  }

  const lower = rawMsg.toLowerCase()
  if (lower.includes('econnreset') || lower.includes('econnrefused')) {
    return {
      message: 'Connection to the AI provider failed. Please try again.',
      errorType: 'network',
    }
  }
  if (lower.includes('etimedout') || lower.includes('timeout')) {
    return {
      message: 'Request timed out. Please try again.',
      errorType: 'network',
    }
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    return {
      message: 'Network error. Please check your connection and try again.',
      errorType: 'network',
    }
  }
  if (lower.includes('aborted')) {
    return {
      message: 'Request was cancelled.',
      errorType: 'cancelled',
    }
  }
  if (!rawMsg || rawMsg.trim() === 'An error occurred.') {
    return { message: GENERIC_ERROR_FALLBACK }
  }
  return { message: rawMsg.trim() }
}

/**
 * Copies text to the clipboard using the async Clipboard API with a fallback
 * hidden textarea for restricted contexts.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fall through to execCommand fallback
  }
  try {
    if (typeof document !== 'undefined') {
      const el = document.createElement('textarea')
      el.value = text
      el.setAttribute('readonly', '')
      el.style.position = 'fixed'
      el.style.opacity = '0'
      document.body.appendChild(el)
      el.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(el)
      return ok
    }
  } catch {
    // Ignore fallback failure
  }
  return false
}

interface CopilotPanelProps {
  onClose: () => void
  pageContext: PageContext
}

// ---------------------------------------------------------------------------
// CopilotPanel — loads history from DB, supports infinite scroll upward
// ---------------------------------------------------------------------------
export function CopilotPanel({ onClose, pageContext }: CopilotPanelProps) {
  const [ready, setReady] = useState(false)
  const [conversationId, setConversationId] = useState('new')
  const [storedMessages, setStoredMessages] = useState<UIMessage[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [oldestId, setOldestId] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [clearing, setClearing] = useState(false)
  // null = status check in progress; [] = configured; [...] = issues found
  const [configIssues, setConfigIssues] = useState<string[] | null>(null)

  const load = useCallback(() => {
    setReady(false)
    void getConversationHistoryAction()
      .then((res) => {
        if (res.ok && res.conversationId) {
          setConversationId(res.conversationId)
          setStoredMessages(res.messages ?? [])
          setHasMore(res.hasMore ?? false)
          setOldestId(res.oldestId ?? null)
          setLoadError(null)
        } else {
          setLoadError(res.error ?? 'Could not load history')
          setConversationId('new')
          setStoredMessages([])
          setHasMore(false)
          setOldestId(null)
        }
        setReady(true)
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : 'Could not load history')
        setConversationId('new')
        setStoredMessages([])
        setHasMore(false)
        setOldestId(null)
        setReady(true)
      })
  }, [])

  // On mount: check AI configuration before loading history.
  // If the chat model slot is not set up, show the setup screen immediately
  // rather than loading an unusable chat.
  useEffect(() => {
    let cancelled = false
    fetch('/api/ai/status')
      .then((r) => r.json() as Promise<{ configured?: boolean; issues?: string[] }>)
      .then((data) => {
        if (cancelled) return
        if (!data.configured) {
          const issues = data.issues?.length ? data.issues : ['AI is not fully configured.']
          setConfigIssues(issues)
          setReady(true) // skip history load
        } else {
          setConfigIssues([])
          load()
        }
      })
      .catch(() => {
        if (cancelled) return
        // If the status check itself fails, optimistically proceed
        setConfigIssues([])
        load()
      })
    return () => {
      cancelled = true
    }
  }, [load])

  const handleClear = async () => {
    setClearing(true)
    try {
      await clearConversationAction()
    } finally {
      setClearing(false)
    }
    load()
  }

  const handleLoadMore = useCallback(async () => {
    if (!oldestId || !hasMore) return

    const res = await loadOlderMessagesAction(oldestId)
    if (res.ok && res.messages) {
      setStoredMessages((prev) => [...res.messages!, ...prev])
      setHasMore(res.hasMore ?? false)
      setOldestId(res.oldestId ?? null)
    }
  }, [oldestId, hasMore])

  return (
    <PanelShell onClose={onClose} onClear={() => void handleClear()} clearing={clearing}>
      {configIssues === null || (!ready && configIssues.length === 0) ? (
        /* Status check or history load in progress */
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--theme-elevation-400)',
            fontSize: '13px',
          }}
        >
          Loading…
        </div>
      ) : configIssues.length > 0 ? (
        /* AI is not fully configured — show setup screen instead of chat */
        <SetupRequired issues={configIssues} />
      ) : (
        /* Ready — show the chat */
        <ChatBody
          key={conversationId}
          conversationId={conversationId}
          storedMessages={storedMessages}
          hasMore={hasMore}
          onLoadMore={handleLoadMore}
          loadError={loadError}
          pageContext={pageContext}
        />
      )}
    </PanelShell>
  )
}

// ---------------------------------------------------------------------------
// SetupRequired — shown when the AI plugin has no chat model configured
// ---------------------------------------------------------------------------

function SetupRequired({ issues }: { issues: string[] }) {
  const { config } = useConfig()
  const adminRoute = (config?.routes?.admin ?? '/admin').replace(/\/+$/, '')

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 24px',
        textAlign: 'center',
        gap: '16px',
      }}
    >
      <div style={{ fontSize: '36px', lineHeight: 1 }}>⚙️</div>
      <div style={{ fontWeight: 700, fontSize: '15px', color: 'var(--theme-text, #111)' }}>
        AI Setup Required
      </div>
      <div
        style={{ fontSize: '13px', color: 'var(--theme-elevation-600, #4b5563)', lineHeight: 1.5 }}
      >
        The AI Copilot is not ready yet. Please fix the following before using it:
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>
        {issues.map((issue, i) => (
          <div
            key={i}
            style={{
              fontSize: '13px',
              lineHeight: 1.55,
              color: 'var(--theme-elevation-700, #374151)',
              background: 'var(--theme-warning-50, #fffbeb)',
              border: '1px solid var(--theme-warning-200, #fde68a)',
              borderRadius: '8px',
              padding: '10px 14px',
              textAlign: 'left',
            }}
          >
            ⚠️ {issue}
          </div>
        ))}
      </div>

      <a
        href={`${adminRoute}/globals/ai-settings`}
        style={{
          marginTop: '4px',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '10px 20px',
          borderRadius: '8px',
          background: 'var(--theme-success-600, #16a34a)',
          color: '#fff',
          fontWeight: 600,
          fontSize: '13px',
          textDecoration: 'none',
        }}
      >
        Open AI Settings →
      </a>

      <div
        style={{
          fontSize: '11.5px',
          color: 'var(--theme-elevation-400, #9ca3af)',
          marginTop: '2px',
        }}
      >
        Close and reopen this panel after saving your settings.
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// ChatBody — infinite scroll, auto-scroll to bottom, page context aware
// ---------------------------------------------------------------------------
interface ChatBodyProps {
  conversationId: string
  storedMessages: UIMessage[]
  hasMore: boolean
  onLoadMore: () => Promise<void>
  loadError: string | null
  pageContext: PageContext
}

function ChatBody({
  conversationId,
  storedMessages,
  hasMore,
  onLoadMore,
  loadError,
  pageContext,
}: ChatBodyProps) {
  const [input, setInput] = useState('')
  const [chatError, setChatError] = useState<string | null>(null)
  const [configChatError, setConfigChatError] = useState<string | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [pasted, setPasted] = useState(false)
  const [pasteNotice, setPasteNotice] = useState<string | null>(null)
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const topSentinelRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const lastFailedPromptRef = useRef<string | null>(null)
  const fallbackTimestampsRef = useRef<Map<string, string>>(new Map())
  const pasteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pasteNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const initialScrollDone = useRef(false)
  const { setIsStreaming } = useCopilotActions()
  const { config } = useConfig()
  const { formatDateTime } = useAIDateFormat()
  const adminRoute = (config?.routes?.admin ?? '/admin').replace(/\/+$/, '')

  useEffect(() => {
    return () => {
      if (pasteTimerRef.current) clearTimeout(pasteTimerRef.current)
      if (pasteNoticeTimerRef.current) clearTimeout(pasteNoticeTimerRef.current)
    }
  }, [])

  const transport = useMemo(() => new DefaultChatTransport({ api: '/api/ai/chat' }), [])

  const {
    messages: liveMsgs,
    status,
    error: chatSdkError,
    sendMessage,
    stop,
    clearError,
  } = useChat({
    id: conversationId,
    messages: storedMessages,
    transport,
    // Throttle React state updates to at most once every 50 ms (~20 fps).
    // Without this, every streaming token triggers a full re-render of the
    // entire message tree, which saturates the main thread and freezes the UI.
    experimental_throttle: 50,
    onFinish: () => {
      setChatError(null)
      setConfigChatError(null)
      lastFailedPromptRef.current = null
      setIsStreaming(false)
    },
    onError: (error) => {
      console.error('[CopilotPanel] Chat error:', error)
      const parsed = parseChatErrorDisplay(error)
      if (parsed.errorType === 'config') {
        setConfigChatError(parsed.message)
      } else {
        setChatError(parsed.message)
      }
      setIsStreaming(false)
    },
  })

  // Keep local banner synchronized if useChat enters an error state without firing onError
  useEffect(() => {
    if (!chatSdkError) return
    if (chatError || configChatError) return
    const parsed = parseChatErrorDisplay(chatSdkError)
    if (parsed.errorType === 'config') {
      setConfigChatError(parsed.message)
    } else {
      setChatError(parsed.message)
    }
  }, [chatSdkError, chatError, configChatError])

  const allMessages = liveMsgs as UIMessage[]
  const isStreaming = status === 'streaming' || status === 'submitted'

  // Assign a stable fallback ISO timestamp for newly received messages lacking metadata.createdAt
  useEffect(() => {
    for (const msg of allMessages) {
      if (!getMessageTimestamp(msg) && !fallbackTimestampsRef.current.has(msg.id)) {
        fallbackTimestampsRef.current.set(msg.id, new Date().toISOString())
      }
    }
  }, [allMessages])
  const notifiedRevisionsRef = useRef<Set<string>>(new Set())
  // Track IDs of messages whose tool results have already been fully scanned,
  // so we don't re-run partitionAssistantParts on them on every token arrival.
  const processedMsgIdsRef = useRef<Set<string>>(new Set())

  // Prevent unbounded memory growth in long chat sessions: cap each tracking
  // Set at 500 entries, keeping only the most recent ones.
  const MAX_TRACKED_ENTRIES = 500
  useEffect(() => {
    if (notifiedRevisionsRef.current.size > MAX_TRACKED_ENTRIES) {
      const entries = Array.from(notifiedRevisionsRef.current)
      notifiedRevisionsRef.current = new Set(entries.slice(-MAX_TRACKED_ENTRIES))
    }
    if (processedMsgIdsRef.current.size > MAX_TRACKED_ENTRIES) {
      const entries = Array.from(processedMsgIdsRef.current)
      processedMsgIdsRef.current = new Set(entries.slice(-MAX_TRACKED_ENTRIES))
    }
  }, [allMessages.length])

  // Notify mounted proposal cards whenever a reviseProposal tool succeeds in chat.
  // Only scan messages that are new or still actively streaming (last message).
  useEffect(() => {
    for (let i = 0; i < allMessages.length; i++) {
      const msg = allMessages[i]
      if (msg.role !== 'assistant' || !Array.isArray(msg.parts)) continue

      const isLastMsg = i === allMessages.length - 1
      const isActive = isLastMsg && isStreaming

      // Skip already-completed messages we have fully processed before.
      if (!isActive && processedMsgIdsRef.current.has(msg.id)) continue

      const partitioned = partitionAssistantParts(msg.parts)
      for (const revisedId of partitioned.revisedProposalIds) {
        const key = `${msg.id}:${revisedId}`
        if (!notifiedRevisionsRef.current.has(key)) {
          notifiedRevisionsRef.current.add(key)
          emitProposalUpdated(revisedId)
        }
      }

      // Once a message is no longer actively streaming, mark it as done.
      if (!isActive) {
        processedMsgIdsRef.current.add(msg.id)
      }
    }
  }, [allMessages, isStreaming])

  // Update global streaming state
  useEffect(() => {
    setIsStreaming(isStreaming)
  }, [isStreaming, setIsStreaming])

  // Track whether the user is near the bottom so we don't hijack manual scrolling
  const isNearBottom = useCallback(() => {
    const container = messagesContainerRef.current
    if (!container) return true
    // Consider "near bottom" if within 120px of the end
    return container.scrollHeight - container.scrollTop - container.clientHeight < 120
  }, [])

  // Auto-scroll to bottom on initial load
  useLayoutEffect(() => {
    if (!initialScrollDone.current && allMessages.length > 0) {
      bottomRef.current?.scrollIntoView()
      initialScrollDone.current = true
    }
  }, [allMessages.length])

  // Follow new content while streaming — respects user scrolling up
  useEffect(() => {
    if (!initialScrollDone.current) return
    // Always scroll when user just sent a message (submitted state) or when near bottom
    if (status === 'submitted' || isNearBottom()) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allMessages])

  // Infinite scroll: observe the top sentinel
  useEffect(() => {
    if (!hasMore || loadingMore) return

    const sentinel = topSentinelRef.current
    if (!sentinel) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loadingMore) {
          setLoadingMore(true)
          const container = messagesContainerRef.current
          const prevScrollHeight = container?.scrollHeight ?? 0

          void onLoadMore().finally(() => {
            setLoadingMore(false)
            // Maintain scroll position after loading older messages
            if (container) {
              const newScrollHeight = container.scrollHeight
              container.scrollTop = newScrollHeight - prevScrollHeight
            }
          })
        }
      },
      { root: messagesContainerRef.current, threshold: 0.1 },
    )

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [hasMore, loadingMore, onLoadMore])

  const handleSend = (overrideText?: string) => {
    const text = (overrideText ?? input).trim()
    if (!text || isStreaming) return
    if (overrideText === undefined) {
      setInput('')
    }
    setChatError(null)
    setConfigChatError(null)
    clearError?.()
    lastFailedPromptRef.current = text

    if (process.env.NODE_ENV === 'development') {
      console.log('[CopilotPanel] Sending message', {
        text: text.slice(0, 50),
        currentMessageCount: allMessages.length,
        conversationId,
      })
    }

    // Include timestamp and page context with the message
    void sendMessage({
      text,
      metadata: {
        createdAt: new Date().toISOString(),
        pageContext: {
          collection: pageContext.collection,
          documentId: pageContext.documentId,
          global: pageContext.global,
        },
      },
    })
  }

  const handleRetry = () => {
    const prompt = lastFailedPromptRef.current
    if (!prompt || isStreaming) return
    handleSend(prompt)
  }

  const handlePasteFromClipboard = async () => {
    if (isStreaming) return
    setPasteNotice(null)
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
        throw new Error('Clipboard read API unavailable')
      }
      const clipText = await navigator.clipboard.readText()
      if (!clipText) {
        setPasteNotice('Clipboard is empty.')
        if (pasteNoticeTimerRef.current) clearTimeout(pasteNoticeTimerRef.current)
        pasteNoticeTimerRef.current = setTimeout(() => setPasteNotice(null), 3000)
        return
      }
      const ta = textareaRef.current
      if (ta && typeof ta.selectionStart === 'number' && typeof ta.selectionEnd === 'number') {
        const start = ta.selectionStart
        const end = ta.selectionEnd
        const nextValue = input.slice(0, start) + clipText + input.slice(end)
        setInput(nextValue)
        const nextCaret = start + clipText.length
        requestAnimationFrame(() => {
          textareaRef.current?.focus()
          textareaRef.current?.setSelectionRange(nextCaret, nextCaret)
        })
      } else {
        setInput((prev) => (prev ? `${prev}${clipText}` : clipText))
        requestAnimationFrame(() => {
          textareaRef.current?.focus()
        })
      }
      setPasted(true)
      if (pasteTimerRef.current) clearTimeout(pasteTimerRef.current)
      pasteTimerRef.current = setTimeout(() => setPasted(false), 1500)
    } catch {
      setPasteNotice('Clipboard access was blocked — press Ctrl+V / Cmd+V to paste.')
      if (pasteNoticeTimerRef.current) clearTimeout(pasteNoticeTimerRef.current)
      pasteNoticeTimerRef.current = setTimeout(() => setPasteNotice(null), 4000)
      textareaRef.current?.focus()
    }
  }

  return (
    <>
      {/* ── Messages ── */}
      <div
        ref={messagesContainerRef}
        style={{
          flex: 1,
          overflowY: 'auto',
          overscrollBehaviorY: 'contain',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        {/* Top sentinel for infinite scroll */}
        <div ref={topSentinelRef} style={{ height: '1px', flexShrink: 0 }} />

        {/* Loading more indicator */}
        {loadingMore && (
          <div
            style={{
              textAlign: 'center',
              padding: '8px',
              color: 'var(--theme-elevation-400)',
              fontSize: '12px',
            }}
          >
            Loading older messages…
          </div>
        )}

        {/* Has more indicator */}
        {hasMore && !loadingMore && (
          <div
            style={{
              textAlign: 'center',
              padding: '8px',
              color: 'var(--theme-elevation-400)',
              fontSize: '12px',
            }}
          >
            ↑ Scroll up to load older messages
          </div>
        )}

        {allMessages.length === 0 && (
          <div
            style={{
              textAlign: 'center',
              color: 'var(--theme-elevation-400)',
              marginTop: '40px',
              lineHeight: 1.6,
            }}
          >
            <div style={{ fontSize: '32px', marginBottom: '12px' }}>✨</div>
            <div style={{ fontWeight: 500, marginBottom: '6px' }}>Ask AI anything</div>
            <div style={{ fontSize: '13px' }}>
              Search your data, draft content, or propose changes.
            </div>
          </div>
        )}

        {loadError && (
          <div
            style={{
              fontSize: '12px',
              color: 'var(--theme-elevation-400)',
              textAlign: 'center',
              padding: '8px',
              background: 'var(--theme-elevation-50, #f9fafb)',
              borderRadius: '6px',
            }}
          >
            ⚠️ {loadError} — starting a new session
          </div>
        )}

        {allMessages.map((msg) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            timestamp={getMessageTimestamp(msg) ?? fallbackTimestampsRef.current.get(msg.id) ?? null}
            formatDateTime={formatDateTime}
          />
        ))}

        {isStreaming && (
          <div
            style={{
              alignSelf: 'flex-start',
              padding: '8px 12px',
              borderRadius: '12px',
              background: 'var(--theme-elevation-100, #f3f4f6)',
              color: 'var(--theme-elevation-500, #6b7280)',
              fontSize: '13px',
              display: 'flex',
              gap: '4px',
              alignItems: 'center',
            }}
          >
            <span>Thinking</span>
            <span style={{ letterSpacing: '2px' }}>…</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* ── Pinned Error Banner (always visible above input, never scrolled off-screen) ── */}
      {chatError && (
        <div
          role="alert"
          aria-live="assertive"
          data-testid="ai-chat-error"
          style={{
            margin: '0 12px 8px',
            padding: '10px 12px',
            fontSize: '12.5px',
            lineHeight: 1.5,
            color: 'var(--theme-error-700, #b91c1c)',
            background: 'var(--theme-error-50, #fef2f2)',
            border: '1px solid var(--theme-error-200, #fecaca)',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '8px',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0, flex: 1 }}>
            <div style={{ wordBreak: 'break-word' }}>⚠️ {chatError}</div>
            {lastFailedPromptRef.current && !isStreaming && (
              <button
                type="button"
                data-testid="ai-chat-retry-btn"
                onClick={handleRetry}
                style={{
                  alignSelf: 'flex-start',
                  padding: '3px 10px',
                  borderRadius: '5px',
                  border: '1px solid var(--theme-error-300, #fca5a5)',
                  background: 'var(--theme-elevation-0, #fff)',
                  color: 'var(--theme-error-700, #b91c1c)',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                ↻ Retry
              </button>
            )}
          </div>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => {
              setChatError(null)
              clearError?.()
            }}
            style={{
              border: 'none',
              background: 'transparent',
              color: 'var(--theme-error-500, #dc2626)',
              cursor: 'pointer',
              fontSize: '14px',
              lineHeight: 1,
              padding: '2px',
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>
      )}

      {configChatError && (
        <div
          role="alert"
          aria-live="assertive"
          data-testid="ai-config-error"
          style={{
            margin: '0 12px 8px',
            fontSize: '12.5px',
            lineHeight: 1.55,
            padding: '10px 12px',
            background: 'var(--theme-warning-50, #fffbeb)',
            border: '1px solid var(--theme-warning-300, #fcd34d)',
            borderRadius: '8px',
            color: 'var(--theme-elevation-700, #374151)',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '8px',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0, flex: 1 }}>
            <div style={{ wordBreak: 'break-word' }}>
              ⚙️ <strong>Configuration issue:</strong> {configChatError}
            </div>
            <a
              href={`${adminRoute}/globals/ai-settings`}
              style={{
                alignSelf: 'flex-start',
                fontSize: '12px',
                fontWeight: 600,
                color: 'var(--theme-success-700, #15803d)',
                textDecoration: 'underline',
                textUnderlineOffset: '2px',
              }}
            >
              Open AI Settings →
            </a>
          </div>
          <button
            type="button"
            aria-label="Dismiss configuration error"
            onClick={() => {
              setConfigChatError(null)
              clearError?.()
            }}
            style={{
              border: 'none',
              background: 'transparent',
              color: 'var(--theme-elevation-500, #6b7280)',
              cursor: 'pointer',
              fontSize: '14px',
              lineHeight: 1,
              padding: '2px',
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* ── Page Context Indicator ── */}
      {(pageContext.collection || pageContext.global) && (
        <div
          style={{
            padding: '6px 16px',
            borderTop: '1px solid var(--theme-elevation-100, #f3f4f6)',
            background: 'var(--theme-elevation-50, #f9fafb)',
            fontSize: '11px',
            color: 'var(--theme-elevation-500, #6b7280)',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <span>📍</span>
          <span>
            AI is aware of:{' '}
            {pageContext.collection && (
              <strong>
                {pageContext.collection}
                {pageContext.documentId && ` #${pageContext.documentId.slice(0, 8)}…`}
                {pageContext.isCreate && ' (new)'}
                {pageContext.isList && ' (list)'}
              </strong>
            )}
            {pageContext.global && <strong>{pageContext.global}</strong>}
          </span>
        </div>
      )}

      {/* ── Input ── */}
      <div
        style={{
          padding: '12px 16px',
          borderTop: '1px solid var(--theme-elevation-200, #e5e7eb)',
          flexShrink: 0,
          background: 'var(--theme-elevation-0, #fff)',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              handleSend()
            }
          }}
          placeholder="Ask AI… (Enter to send, Shift+Enter for new line)"
          rows={3}
          disabled={isStreaming}
          style={{
            width: '100%',
            resize: 'none',
            padding: '10px 12px',
            borderRadius: '8px',
            border: '1px solid var(--theme-elevation-200, #e5e7eb)',
            background: 'var(--theme-input-bg, #f9fafb)',
            color: 'var(--theme-text, #111)',
            fontSize: '14px',
            lineHeight: 1.5,
            outline: 'none',
            fontFamily: 'inherit',
            boxSizing: 'border-box',
          }}
        />
        {pasteNotice && (
          <div
            role="status"
            style={{
              fontSize: '11.5px',
              color: 'var(--theme-warning-700, #b45309)',
              background: 'var(--theme-warning-50, #fffbeb)',
              border: '1px solid var(--theme-warning-200, #fde68a)',
              borderRadius: '6px',
              padding: '5px 8px',
            }}
          >
            {pasteNotice}
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            data-testid="ai-paste-input-btn"
            onClick={() => void handlePasteFromClipboard()}
            disabled={isStreaming}
            title="Paste from clipboard"
            aria-label="Paste from clipboard"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '6px 10px',
              borderRadius: '6px',
              border: '1px solid var(--theme-elevation-200, #e5e7eb)',
              background: pasted
                ? 'var(--theme-success-100, #dcfce7)'
                : 'var(--theme-elevation-50, #f9fafb)',
              color: pasted
                ? 'var(--theme-success-700, #15803d)'
                : 'var(--theme-elevation-600, #4b5563)',
              fontSize: '12px',
              fontWeight: 500,
              cursor: isStreaming ? 'not-allowed' : 'pointer',
              opacity: isStreaming ? 0.5 : 1,
              transition: 'all 0.15s ease',
            }}
          >
            <span aria-hidden="true">{pasted ? '✓' : '📋'}</span>
            <span>{pasted ? 'Pasted' : 'Paste'}</span>
          </button>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            {isStreaming ? (
              <button type="button" onClick={() => void stop()} style={secondaryBtnStyle}>
                ⏹ Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSend()}
                disabled={!input.trim()}
                style={{
                  ...primaryBtnStyle,
                  opacity: input.trim() ? 1 : 0.4,
                  cursor: input.trim() ? 'pointer' : 'not-allowed',
                }}
              >
                Send ↵
              </button>
            )}
          </div>
        </div>
        <div
          style={{
            fontSize: '11px',
            color: 'var(--theme-elevation-400, #9ca3af)',
            textAlign: 'center',
          }}
        >
          AI suggestions require your approval before any change is applied.
        </div>
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------
// PanelShell
// ---------------------------------------------------------------------------
interface PanelShellProps {
  children: React.ReactNode
  onClose: () => void
  onClear: () => void
  clearing: boolean
}

function PanelShell({ children, onClose, onClear, clearing }: PanelShellProps) {
  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        right: 0,
        bottom: 0,
        width: '480px',
        maxWidth: '100vw',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--theme-bg, #fff)',
        borderLeft: '1px solid var(--theme-elevation-200, #e5e7eb)',
        boxShadow: '-4px 0 32px rgba(0,0,0,0.14)',
        fontFamily: 'var(--font-body, system-ui, sans-serif)',
        fontSize: '14px',
        color: 'var(--theme-text, #111)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 16px',
          borderBottom: '1px solid var(--theme-elevation-200, #e5e7eb)',
          flexShrink: 0,
          background: 'var(--theme-elevation-0, #fff)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontWeight: 600,
            fontSize: '15px',
          }}
        >
          <span>✨</span>
          <span>AI Copilot</span>
        </div>
        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
          <button
            type="button"
            title="Clear conversation"
            onClick={onClear}
            disabled={clearing}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '28px',
              height: '28px',
              borderRadius: '6px',
              border: 'none',
              background: 'transparent',
              color: 'var(--theme-elevation-400, #9ca3af)',
              fontSize: '14px',
              cursor: clearing ? 'not-allowed' : 'pointer',
              opacity: clearing ? 0.5 : 1,
            }}
          >
            🗑
          </button>
          <button
            type="button"
            aria-label="Close AI Copilot"
            onClick={onClose}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '28px',
              height: '28px',
              borderRadius: '6px',
              border: 'none',
              background: 'transparent',
              color: 'var(--theme-elevation-500, #6b7280)',
              fontSize: '16px',
              cursor: 'pointer',
              lineHeight: 1,
            }}
          >
            ✕
          </button>
        </div>
      </div>
      {children}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Shared styles
// ---------------------------------------------------------------------------
const primaryBtnStyle: React.CSSProperties = {
  padding: '7px 16px',
  borderRadius: '6px',
  border: 'none',
  background: 'var(--theme-success-500, #16a34a)',
  color: '#fff',
  fontSize: '13px',
  fontWeight: 500,
  cursor: 'pointer',
}
const secondaryBtnStyle: React.CSSProperties = {
  padding: '7px 16px',
  borderRadius: '6px',
  border: '1px solid var(--theme-elevation-200, #e5e7eb)',
  background: 'transparent',
  color: 'var(--theme-text, #111)',
  fontSize: '13px',
  fontWeight: 500,
  cursor: 'pointer',
}

// ---------------------------------------------------------------------------
// MessageBubble
// ---------------------------------------------------------------------------

// Regex to detect proposal IDs in AI messages (24-char hex MongoDB ObjectIds)
const PROPOSAL_ID_REGEX = /\b([a-f0-9]{24})\b/gi

const MessageBubble = memo(
  function MessageBubble({
    message,
    timestamp,
    formatDateTime,
  }: {
    message: UIMessage
    timestamp: string | null
    formatDateTime: (input: Date | string | number | null | undefined) => string
  }) {
    const isUser = message.role === 'user'
    const [copied, setCopied] = useState(false)
    const [stepsExpanded, setStepsExpanded] = useState(false)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const parts = (message.parts ?? []) as any[]

    const partitioned = useMemo(
      () => (isUser ? null : partitionAssistantParts(parts)),
      [isUser, parts],
    )

    const userText = useMemo(() => {
      if (!isUser) return ''
      return parts
        .filter((p) => p?.type === 'text' && typeof p.text === 'string' && p.text)
        .map((p) => p.text as string)
        .join('\n\n')
    }, [isUser, parts])

    const hasVisibleAssistantContent = Boolean(
      partitioned &&
      (partitioned.answerTexts.length > 0 ||
        partitioned.progressSteps.length > 0 ||
        partitioned.inlineTools.length > 0 ||
        partitioned.navCards.length > 0 ||
        partitioned.chartSpecs.length > 0 ||
        partitioned.proposalIds.length > 0),
    )

    const copyableText = isUser ? userText : (partitioned?.copyableText ?? '')
    const hasCopyableText = copyableText.trim().length > 0

    // Merge proposal IDs from tool outputs + 24-char ObjectIds mentioned in text
    const proposalIds = useMemo(() => {
      if (isUser || !partitioned) return []
      const textMatches = partitioned.allText
        ? (partitioned.allText.match(PROPOSAL_ID_REGEX) ?? [])
        : []
      return Array.from(new Set([...partitioned.proposalIds, ...textMatches]))
    }, [isUser, partitioned])

    // Memoize the bubble container style to avoid re-creating on every streaming token
    const bubbleStyle = useMemo<React.CSSProperties>(
      () => ({
        maxWidth: isUser ? '82%' : '94%',
        width: !isUser && partitioned && partitioned.chartSpecs.length > 0 ? '100%' : undefined,
        padding: isUser ? '10px 14px' : '12px 15px',
        borderRadius: isUser ? '16px 16px 4px 16px' : '14px 14px 14px 4px',
        background: isUser
          ? 'var(--theme-success-500, #16a34a)'
          : 'var(--theme-elevation-50, #f9fafb)',
        border: isUser ? 'none' : '1px solid var(--theme-elevation-150, #e5e7eb)',
        color: isUser ? '#fff' : 'var(--theme-text, #111)',
        fontSize: '13.5px',
        lineHeight: 1.6,
        wordBreak: 'break-word',
        boxSizing: 'border-box',
      }),
      [isUser, partitioned?.chartSpecs.length],
    )

    const handleCopy = async () => {
      if (!hasCopyableText) return
      const ok = await copyTextToClipboard(copyableText)
      if (ok) {
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }
    }

    const toolStepCount = partitioned
      ? partitioned.progressSteps.filter((s) => s.kind === 'tool').length
      : 0
    const progressSummary =
      toolStepCount > 0
        ? `${toolStepCount} ${toolStepCount === 1 ? 'check' : 'checks'}`
        : `${partitioned?.progressSteps.length ?? 0} ${(partitioned?.progressSteps.length ?? 0) === 1 ? 'step' : 'steps'}`

    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: isUser ? 'flex-end' : 'flex-start',
          gap: '4px',
        }}
      >
        <div style={bubbleStyle}>
          {isUser ? (
            <span style={{ whiteSpace: 'pre-wrap' }}>{userText}</span>
          ) : !hasVisibleAssistantContent ? (
            <span style={{ opacity: 0.4, fontStyle: 'italic', fontSize: '13px' }}>
              (No content stored)
            </span>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {/* Collapsible intermediate steps (narration + tool checks before final answer) */}
              {partitioned && partitioned.progressSteps.length > 0 && (
                <div
                  style={{
                    borderBottom: '1px solid var(--theme-elevation-150, #e5e7eb)',
                    paddingBottom: '8px',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setStepsExpanded((prev) => !prev)}
                    aria-expanded={stepsExpanded}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '2px 6px',
                      margin: '-2px -6px',
                      borderRadius: '6px',
                      border: 'none',
                      background: 'transparent',
                      color: 'var(--theme-elevation-500, #6b7280)',
                      fontSize: '11.5px',
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ fontSize: '10px' }}>{stepsExpanded ? '▾' : '▸'}</span>
                    <span>{stepsExpanded ? 'Hide steps' : `Show steps (${progressSummary})`}</span>
                  </button>

                  {stepsExpanded && (
                    <div
                      style={{
                        marginTop: '8px',
                        paddingInlineStart: '10px',
                        borderInlineStart: '2px solid var(--theme-elevation-200, #e5e7eb)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                      }}
                    >
                      {partitioned.progressSteps.map((step, idx) =>
                        step.kind === 'text' ? (
                          <MarkdownContent key={`step-text-${idx}`} content={step.text} compact />
                        ) : (
                          <div
                            key={`step-tool-${idx}`}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              alignSelf: 'flex-start',
                              padding: '2px 8px',
                              borderRadius: '999px',
                              background: 'var(--theme-elevation-100, #f3f4f6)',
                              color: 'var(--theme-elevation-600, #4b5563)',
                              fontSize: '11px',
                            }}
                          >
                            <span aria-hidden="true">✓</span>
                            <span>{step.label}</span>
                          </div>
                        ),
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Main formatted Markdown answer blocks */}
              {partitioned?.answerTexts.map((text, idx) => (
                <MarkdownContent key={`answer-${idx}`} content={text} />
              ))}

              {/* Live tool badges while a multi-step response is still in progress */}
              {partitioned && partitioned.inlineTools.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {partitioned.inlineTools.map((tool, idx) => (
                    <span
                      key={`live-tool-${idx}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '3px 8px',
                        borderRadius: '999px',
                        background: 'var(--theme-elevation-100, #f3f4f6)',
                        border: '1px solid var(--theme-elevation-200, #e5e7eb)',
                        color: 'var(--theme-elevation-600, #4b5563)',
                        fontSize: '11.5px',
                      }}
                    >
                      <span aria-hidden="true">
                        {tool.state === 'output-available' || tool.state === 'result' ? '✓' : '⚙'}
                      </span>
                      <span>{tool.label}</span>
                    </span>
                  ))}
                </div>
              )}

              {/* Interactive Chart cards */}
              {partitioned?.chartSpecs.map((spec, idx) => (
                <div key={`chart-${idx}`} style={{ marginTop: '2px' }}>
                  <ChartCard spec={spec} />
                </div>
              ))}

              {/* Interactive Navigation cards */}
              {partitioned?.navCards.map((card, idx) => (
                <NavigationCard
                  key={`nav-${idx}`}
                  href={card.href}
                  description={card.description}
                />
              ))}
            </div>
          )}

          {/* Inline proposal approval actions */}
          {proposalIds.length > 0 && (
            <div style={{ marginTop: '8px' }}>
              {proposalIds.map((id) => (
                <InlineProposalActions key={id} proposalId={id} />
              ))}
            </div>
          )}
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '11px',
            color: 'var(--theme-elevation-400, #9ca3af)',
            paddingInline: '4px',
            flexWrap: 'wrap',
          }}
        >
          <span>{isUser ? 'You' : 'AI'}</span>
          {timestamp && (
            <time
              dateTime={timestamp}
              title={timestamp}
              data-testid="ai-message-timestamp"
              style={{
                fontSize: '10.5px',
                color: 'var(--theme-elevation-400, #9ca3af)',
              }}
            >
              {formatDateTime(timestamp)}
            </time>
          )}
          {hasCopyableText && (
            <button
              type="button"
              data-testid={isUser ? 'ai-copy-user-msg' : 'ai-copy-assistant-msg'}
              onClick={() => void handleCopy()}
              title={copied ? 'Copied!' : isUser ? 'Copy message' : 'Copy response'}
              aria-label={isUser ? 'Copy message' : 'Copy response'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                padding: '2px 6px',
                borderRadius: '4px',
                border: 'none',
                background: copied
                  ? 'var(--theme-success-100, #dcfce7)'
                  : 'var(--theme-elevation-100, #f3f4f6)',
                color: copied
                  ? 'var(--theme-success-600, #16a34a)'
                  : 'var(--theme-elevation-500, #6b7280)',
                fontSize: '11px',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              {copied ? '✓' : '📋'}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          )}
        </div>
      </div>
    )
  },
  // Allow re-renders during streaming: compare parts by reference, not just length.
  // During streaming, the parts array itself is replaced with a new reference on each
  // token, so this comparison lets streaming updates through while still preventing
  // unnecessary re-renders when the message hasn't actually changed.
)
