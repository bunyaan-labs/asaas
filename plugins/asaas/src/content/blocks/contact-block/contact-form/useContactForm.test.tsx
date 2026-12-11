import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { useContactForm } from './useContactForm'

vi.mock('@/auth/client', () => ({
  useSession: () => ({ data: null, isPending: false }),
}))

vi.mock('@/essentials/providers/Recaptcha.provider', () => ({
  useReCaptcha: () => ({
    executeRecaptcha: vi.fn().mockResolvedValue('test-token'),
  }),
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    locale: 'en',
    t: (key: string) => key,
  }),
}))

function TestFormConsumer({
  onRender,
}: {
  onRender: (hook: ReturnType<typeof useContactForm>) => void
}) {
  const hook = useContactForm()
  onRender(hook)
  return <div>Contact Form Hook</div>
}

describe('useContactForm hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('initializes cleanly without infinite render loop', () => {
    let capturedHook: ReturnType<typeof useContactForm> | null = null
    let renderCount = 0

    renderToStaticMarkup(
      <TestFormConsumer
        onRender={(hook) => {
          renderCount++
          capturedHook = hook
        }}
      />,
    )

    expect(renderCount).toBe(1)
    expect(capturedHook).not.toBeNull()
    expect(capturedHook!.loading).toBe(false)
    expect(capturedHook!.success).toBe(false)
    expect(capturedHook!.error).toBeNull()
    expect(capturedHook!.mediaIds).toEqual([])
  })

  it('handles media attachments change', () => {
    let capturedHook: ReturnType<typeof useContactForm> | null = null

    renderToStaticMarkup(
      <TestFormConsumer
        onRender={(hook) => {
          capturedHook = hook
        }}
      />,
    )

    expect(capturedHook).not.toBeNull()
    expect(typeof capturedHook!.handleMediaChange).toBe('function')
    expect(typeof capturedHook!.onSubmit).toBe('function')
  })
})
