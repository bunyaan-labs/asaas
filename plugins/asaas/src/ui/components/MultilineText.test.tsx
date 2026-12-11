import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@bunyaan/payload-frontend-editor/client', () => ({
  EditableText: ({ value }: any) => <span>{value}</span>,
  useFrontendEdit: () => ({ canEdit: false, editModeActive: false, locale: 'en' }),
}))

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

vi.mock('next/image', () => ({
  default: ({ src, alt, className }: any) => <img src={src} alt={alt} className={className} />,
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({ locale: 'en', dir: 'ltr', t: (k: string) => k }),
}))

vi.mock('@/essentials/providers/AppSettings.provider', () => ({
  useAppSettings: () => ({ settings: {} }),
}))

import { MultilineText } from './MultilineText'

describe('MultilineText textarea whitespace & newline preservation', () => {
  it('preserves Windows CRLF, Unix LF newlines, blank lines, and consecutive/leading whitespace', () => {
    const rawTextarea = 'Line 1\r\n  Indented line 2\n\nFourth   spaced line'
    const html = renderToStaticMarkup(
      <MultilineText element="p" text={rawTextarea} className="text-muted-foreground" />,
    )

    expect(html).toContain('whitespace-pre-wrap')
    expect(html).toContain('white-space:pre-wrap')
    expect(html).toContain('text-muted-foreground')
    expect(html).toContain('Line 1<br/>  Indented line 2<br/><br/>Fourth   spaced line')
  })

  it('returns empty markup when text is null, undefined, or empty string', () => {
    expect(renderToStaticMarkup(<MultilineText text={null} />)).toBe('')
    expect(renderToStaticMarkup(<MultilineText text={undefined} />)).toBe('')
    expect(renderToStaticMarkup(<MultilineText text="" />)).toBe('')
  })
})
