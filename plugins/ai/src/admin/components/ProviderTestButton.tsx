'use client'
import { useState } from 'react'
import { useFormFields } from '@payloadcms/ui'

interface TestResult {
  ok: boolean
  latencyMs: number
  supportsTools: boolean
  error?: string
}

/** Default test model per adapter — used so the admin never has to type anything. */
const DEFAULT_MODELS: Record<string, string> = {
  openai: 'gpt-4o-mini',
  anthropic: 'claude-haiku-20240307',
  google: 'gemini-2.0-flash',
  groq: 'llama-3.3-70b-versatile',
  deepseek: 'deepseek-chat',
  openrouter: 'openai/gpt-4o-mini',
  ollama: 'llama3.2',
  'openai-compatible': '',
}

interface Props {
  /**
   * Payload injects the full dot-notation path of this UI field,
   * e.g. "providers.2.testConnection".
   * Strip the last segment to get the parent row path "providers.2".
   */
  path?: string
}

export function ProviderTestButton({ path }: Props) {
  const [result, setResult] = useState<TestResult | null>(null)
  const [loading, setLoading] = useState(false)

  // Derive the parent row path: "providers.2.testConnection" → "providers.2"
  const rowPath = path ? path.split('.').slice(0, -1).join('.') : ''

  // Read sibling fields from the live form state using the corrected row path.
  const providerKey = useFormFields(([fields]) => {
    const f = rowPath ? fields[`${rowPath}.providerKey`] : undefined
    return typeof f?.value === 'string' ? f.value.trim() : ''
  })

  const adapter = useFormFields(([fields]) => {
    const f = rowPath ? fields[`${rowPath}.adapter`] : undefined
    return typeof f?.value === 'string' ? f.value.trim() : ''
  })

  const liveApiKey = useFormFields(([fields]) => {
    const f = rowPath ? fields[`${rowPath}.apiKey`] : undefined
    return typeof f?.value === 'string' ? f.value.trim() : ''
  })

  const liveBaseUrl = useFormFields(([fields]) => {
    const f = rowPath ? fields[`${rowPath}.baseUrl`] : undefined
    return typeof f?.value === 'string' ? f.value.trim() : ''
  })

  const chatSlotProvider = useFormFields(([fields]) => {
    const f = fields['slots.chat.providerId']
    return typeof f?.value === 'string' ? f.value.trim() : ''
  })

  const chatSlotModel = useFormFields(([fields]) => {
    const f = fields['slots.chat.modelId']
    return typeof f?.value === 'string' ? f.value.trim() : ''
  })

  // The provider identity used for the test — providerKey if set, otherwise adapter name.
  const effectiveProvider = providerKey || adapter

  // Use configured Chat slot model if it matches this provider, otherwise adapter default
  const testModel =
    (chatSlotProvider === effectiveProvider && chatSlotModel ? chatSlotModel : '') ||
    DEFAULT_MODELS[adapter] ||
    ''

  const canTest = Boolean(effectiveProvider && testModel)

  const runTest = async () => {
    if (!canTest) return
    setLoading(true)
    setResult(null)
    try {
      const payload: { providerId: string; modelId: string; apiKey?: string; baseUrl?: string } = {
        providerId: effectiveProvider,
        modelId: testModel,
      }
      // If user typed an unmasked API key in the form, send it so it can be tested live
      if (liveApiKey && !liveApiKey.includes('•') && !liveApiKey.includes('…')) {
        payload.apiKey = liveApiKey
      }
      if (liveBaseUrl) {
        payload.baseUrl = liveBaseUrl
      }

      const res = await fetch('/api/ai/settings/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = (await res.json()) as TestResult
      setResult(data)
    } catch (err) {
      setResult({ ok: false, latencyMs: 0, supportsTools: false, error: String(err) })
    } finally {
      setLoading(false)
    }
  }

  // Inform the admin if they haven't configured the adapter yet.
  const notReady = !adapter
  const noApiKey = adapter && !effectiveProvider

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        padding: '10px 0 4px',
        borderTop: '1px solid var(--theme-elevation-100)',
        marginTop: '4px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => void runTest()}
          disabled={loading || !canTest}
          style={{
            padding: '6px 16px',
            borderRadius: '4px',
            border: 'none',
            background: canTest
              ? 'var(--theme-success-500, #16a34a)'
              : 'var(--theme-elevation-150, #e5e7eb)',
            color: canTest ? '#fff' : 'var(--theme-elevation-400, #9ca3af)',
            fontSize: '13px',
            fontWeight: 500,
            cursor: canTest ? 'pointer' : 'not-allowed',
            whiteSpace: 'nowrap',
            transition: 'background 0.15s',
          }}
        >
          {loading ? '⏳ Testing…' : '🔌 Test connection'}
        </button>

        {notReady && (
          <span style={{ fontSize: '12px', color: 'var(--theme-elevation-400)' }}>
            Select a Provider Type above to enable.
          </span>
        )}
        {!notReady && !canTest && (
          <span style={{ fontSize: '12px', color: 'var(--theme-elevation-400)' }}>
            {`Using ${adapter} default model (${testModel || 'none — set a Base URL for OpenAI-Compatible'})`}
          </span>
        )}
        {canTest && !loading && !result && (
          <span style={{ fontSize: '12px', color: 'var(--theme-elevation-400)' }}>
            {`Will test with: ${testModel}`}
          </span>
        )}
      </div>

      {result && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            padding: '10px 12px',
            borderRadius: '6px',
            fontSize: '13px',
            lineHeight: 1.5,
            background: result.ok
              ? 'var(--theme-success-50, #f0fdf4)'
              : 'var(--theme-error-50, #fef2f2)',
            color: result.ok
              ? 'var(--theme-success-700, #15803d)'
              : 'var(--theme-error-700, #b91c1c)',
            border: `1px solid ${result.ok ? 'var(--theme-success-200, #bbf7d0)' : 'var(--theme-error-200, #fecaca)'}`,
          }}
        >
          {result.ok ? (
            <span>
              ✅ <strong>Connected</strong> — {result.latencyMs}ms
              {' · '}
              {result.supportsTools
                ? 'Tool calling ✓ (suitable for Chat slot)'
                : 'Tool calling ✗ (use for Fast / STT / TTS slots only)'}
            </span>
          ) : (
            <>
              <span>
                ❌ <strong>Connection failed</strong>
              </span>
              <span
                style={{
                  fontSize: '12px',
                  whiteSpace: 'pre-wrap',
                  color: 'var(--theme-error-600, #dc2626)',
                }}
              >
                {result.error ?? 'Unknown error — check your API key and network.'}
              </span>
            </>
          )}
        </div>
      )}
    </div>
  )
}
