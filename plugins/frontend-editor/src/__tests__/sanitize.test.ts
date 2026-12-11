import { describe, it, expect } from 'vitest'
import { sanitizeText } from '../utils/sanitize'

// ── stripHtml mode (default) ─────────────────────────────────────────────────

describe('sanitizeText – stripHtml mode', () => {
  it('strips all HTML tags', () => {
    expect(sanitizeText('<b>Hello</b>')).toBe('Hello')
    expect(sanitizeText('<p>Paragraph</p>')).toBe('Paragraph')
    expect(sanitizeText('<em>italic</em>')).toBe('italic')
  })

  it('removes script tags and their content', () => {
    expect(sanitizeText('<script>alert(1)</script>Hello')).toBe('Hello')
    expect(sanitizeText('<script type="text/javascript">evil()</script>text')).toBe('text')
  })

  it('removes style tags and their content', () => {
    expect(sanitizeText('<style>body{color:red}</style>text')).toBe('text')
  })

  it('decodes common HTML entities', () => {
    expect(sanitizeText('&amp;')).toBe('&')
    expect(sanitizeText('&lt;')).toBe('<')
    expect(sanitizeText('&gt;')).toBe('>')
    expect(sanitizeText('&quot;')).toBe('"')
    // &nbsp; decodes to a regular space; trimmed when it's the only content
    expect(sanitizeText('Hello&nbsp;World')).toBe('Hello World')
    expect(sanitizeText('a &amp; b')).toBe('a & b')
  })

  it('handles plain text without modification', () => {
    expect(sanitizeText('Hello, World!')).toBe('Hello, World!')
    expect(sanitizeText('No tags here 123')).toBe('No tags here 123')
  })

  it('trims surrounding whitespace', () => {
    expect(sanitizeText('  hello  ')).toBe('hello')
  })

  it('returns empty string for non-string input', () => {
    // @ts-expect-error — testing runtime guard
    expect(sanitizeText(null)).toBe('')
    // @ts-expect-error
    expect(sanitizeText(undefined)).toBe('')
    // @ts-expect-error
    expect(sanitizeText(42)).toBe('')
  })

  it('handles XSS attempt with event handler', () => {
    expect(sanitizeText('<img src=x onerror=alert(1)>')).toBe('')
  })

  it('strips entity-encoded HTML tags rather than decoding them into live tags', () => {
    expect(sanitizeText('&lt;script&gt;alert(1)&lt;/script&gt;Hello')).toBe('Hello')
    expect(sanitizeText('&amp;lt;script&amp;gt;alert(1)&amp;lt;/script&amp;gt;')).toBe(
      '&lt;script&gt;alert(1)&lt;/script&gt;',
    )
  })

  it('strips nested and unclosed script tags', () => {
    expect(sanitizeText('<scr<script>ipt>alert(1)</scr</script>ipt>Safe')).toBe('Safe')
    expect(sanitizeText('Safe<script>alert(1)')).toBe('Safealert(1)')
    expect(sanitizeText('Safe<script src="x"')).toBe('Safe')
  })
})

// ── allowBasic mode ──────────────────────────────────────────────────────────

describe('sanitizeText – allowBasic mode', () => {
  it('keeps safe inline formatting tags', () => {
    expect(sanitizeText('<b>Bold</b>', 'allowBasic')).toBe('<b>Bold</b>')
    expect(sanitizeText('<i>Italic</i>', 'allowBasic')).toBe('<i>Italic</i>')
    expect(sanitizeText('<em>em</em>', 'allowBasic')).toBe('<em>em</em>')
    expect(sanitizeText('<strong>strong</strong>', 'allowBasic')).toBe('<strong>strong</strong>')
    expect(sanitizeText('<br>', 'allowBasic')).toBe('<br>')
    expect(sanitizeText('<code>code</code>', 'allowBasic')).toBe('<code>code</code>')
  })

  it('strips dangerous block tags', () => {
    expect(sanitizeText('<script>evil()</script>safe', 'allowBasic')).toBe('safe')
    expect(sanitizeText('<iframe src="x"></iframe>text', 'allowBasic')).toBe('text')
    expect(sanitizeText('<object>data</object>after', 'allowBasic')).toBe('after')
  })

  it('strips event handler attributes cleanly from allowed tags without dangling quotes', () => {
    expect(sanitizeText('<b onclick="evil()">text</b>', 'allowBasic')).toBe('<b>text</b>')
    expect(sanitizeText('<b class="highlight" onclick="evil()">text</b>', 'allowBasic')).toBe(
      '<b class="highlight">text</b>',
    )
  })

  it('strips unknown tags and nested script payloads', () => {
    expect(sanitizeText('<custom-tag>text</custom-tag>', 'allowBasic')).toBe('text')
    expect(sanitizeText('<div>content</div>', 'allowBasic')).toBe('content')
    expect(sanitizeText('<scr<script>ipt>evil()</scr</script>ipt><b>ok</b>', 'allowBasic')).toBe(
      '<b>ok</b>',
    )
  })

  it('handles mixed safe and unsafe content', () => {
    const input = '<b>Bold</b><script>evil()</script><em>italic</em>'
    const result = sanitizeText(input, 'allowBasic')
    expect(result).toContain('<b>Bold</b>')
    expect(result).toContain('<em>italic</em>')
    expect(result).not.toContain('<script>')
    expect(result).not.toContain('evil()')
  })
})
