import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import type { UIMessage } from 'ai'

vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('../../../actions/conversation.action', () => ({
  clearConversationAction: vi.fn(),
  getConversationHistoryAction: vi.fn(),
  loadOlderMessagesAction: vi.fn(),
}))
vi.mock('../../../actions/proposals.action', () => ({
  getProposalForInlineAction: vi.fn(),
  approveProposalAction: vi.fn(),
  rejectProposalAction: vi.fn(),
  reviseProposalAction: vi.fn(),
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/admin',
}))

import { getMessageTimestamp, parseChatErrorDisplay } from '../CopilotPanel'
import { buildLoginWelcomeKey } from '../CopilotLauncher'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '../../..')

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(srcDir, relPath), 'utf8')
}

describe('Copilot chat error visibility, clipboard UX, timestamps, and welcome popup', () => {
  it('reads message timestamps from metadata.createdAt or legacy createdAt', () => {
    const iso = '2026-12-31T10:15:30.000Z'
    const fromMeta = {
      id: 'm1',
      role: 'user',
      parts: [{ type: 'text', text: 'hi' }],
      metadata: { createdAt: iso },
    } as UIMessage
    expect(getMessageTimestamp(fromMeta)).toBe(iso)

    const fromLegacy = {
      id: 'm2',
      role: 'assistant',
      parts: [{ type: 'text', text: 'hello' }],
      createdAt: iso,
    } as unknown as UIMessage
    expect(getMessageTimestamp(fromLegacy)).toBe(iso)

    const missing = {
      id: 'm3',
      role: 'user',
      parts: [{ type: 'text', text: 'yo' }],
    } as UIMessage
    expect(getMessageTimestamp(missing)).toBeNull()
  })

  it('parses structured stream errors and replaces bare "An error occurred."', () => {
    const jsonErr = parseChatErrorDisplay(
      new Error(JSON.stringify({ error: 'API key expired', errorType: 'config' })),
    )
    expect(jsonErr).toEqual({ message: 'API key expired', errorType: 'config' })

    const generic = parseChatErrorDisplay(new Error('An error occurred.'))
    expect(generic.message).not.toBe('An error occurred.')
    expect(generic.message).toContain('AI Settings')

    const network = parseChatErrorDisplay(new Error('Failed to fetch'))
    expect(network.errorType).toBe('network')
  })

  it('builds a non-sensitive per-login welcome key from userId and token tail', () => {
    const tokenA = 'header.payload.signatureAAAAAAAAAAAAAAAAAAAAAAAA'
    const tokenB = 'header.payload.signatureBBBBBBBBBBBBBBBBBBBBBBBB'
    const keyA = buildLoginWelcomeKey('user-1', tokenA)
    const keyB = buildLoginWelcomeKey('user-1', tokenB)

    expect(keyA).not.toBe(keyB)
    expect(keyA).not.toContain('header.payload')
    expect(keyA.startsWith('user-1:')).toBe(true)
    expect(buildLoginWelcomeKey('user-1')).toBe('user-1:session')
  })

  it('wires stream error forwarding, credential guards, and createdAt metadata on the server', () => {
    const chatSrc = readSrc('endpoints/chat.ts')
    expect(chatSrc).toContain('onError:')
    expect(chatSrc).toContain('messageMetadata:')
    expect(chatSrc).toContain('existingHistory[existingHistory.length - 1]')
    expect(chatSrc).toContain('metadata?.pageContext')
    expect(chatSrc).toContain('formatChatError')

    const resolveSrc = readSrc('providers/resolveModel.service.ts')
    expect(resolveSrc).toContain('isMaskedValue(rawKey)')
    expect(resolveSrc).toContain("rawKey.startsWith('v1:')")
    expect(resolveSrc).toContain('providerEntry.baseUrl.trim()')

    const openaiSrc = readSrc('providers/builtin/openai.ts')
    expect(openaiSrc).toContain('creds.baseUrl?.trim() || undefined')

    const ollamaSrc = readSrc('providers/builtin/ollama.ts')
    expect(ollamaSrc).toContain("creds.baseUrl?.trim() || 'http://localhost:11434'")

    const convSrc = readSrc('agent/conversation.service.ts')
    expect(convSrc).toContain('createdAt')
    expect(convSrc).toContain('metadata:')
  })

  it('renders pinned error banner, copy on user & assistant messages, paste button, timestamps, and login popup', () => {
    const panelSrc = readSrc('admin/components/CopilotPanel.tsx')
    expect(panelSrc).toContain('data-testid="ai-chat-error"')
    expect(panelSrc).toContain('data-testid="ai-config-error"')
    expect(panelSrc).toContain('data-testid="ai-chat-retry-btn"')
    expect(panelSrc).toContain('data-testid="ai-paste-input-btn"')
    expect(panelSrc).toContain('ai-copy-user-msg')
    expect(panelSrc).toContain('ai-copy-assistant-msg')
    expect(panelSrc).toContain('data-testid="ai-message-timestamp"')
    expect(panelSrc).toContain('useAIDateFormat')
    expect(panelSrc).toContain(`${'${adminRoute}'}/globals/ai-settings`)

    // Error banner must appear AFTER bottomRef (outside the scrollable messages list)
    expect(panelSrc.indexOf('data-testid="ai-chat-error"')).toBeGreaterThan(
      panelSrc.indexOf('<div ref={bottomRef} />'),
    )

    const launcherSrc = readSrc('admin/components/CopilotLauncher.tsx')
    expect(launcherSrc).toContain('data-testid="ai-copilot-welcome-popup"')
    expect(launcherSrc).toContain('data-testid="ai-welcome-dismiss-btn"')
    expect(launcherSrc).toContain('data-testid="ai-welcome-open-btn"')
    expect(launcherSrc).toContain('COPILOT_WELCOME_SHOWN_KEY')

    const providerSrc = readSrc('admin/components/CopilotProvider.tsx')
    expect(providerSrc).toContain('COPILOT_WELCOME_SHOWN_KEY')
    expect(providerSrc).toContain('sessionStorage.removeItem(COPILOT_WELCOME_SHOWN_KEY)')
    expect(providerSrc).toContain('sessionStorage.removeItem(COPILOT_OPEN_STORAGE_KEY)')
  })
})
