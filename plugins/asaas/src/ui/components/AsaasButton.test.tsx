import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

import { AsaasButton } from './AsaasButton'

describe('AsaasButton accessibility attributes', () => {
  it('renders dir attribute on label span without invalid lang="ltr" or lang="rtl"', () => {
    const ltrHtml = renderToStaticMarkup(
      <AsaasButton type="button" onClick={() => {}} label="Add to Cart" dir="ltr" variant="primary" />,
    )
    expect(ltrHtml).toContain('dir="ltr"')
    expect(ltrHtml).not.toContain('lang="ltr"')
    expect(ltrHtml).not.toContain('lang="rtl"')

    const rtlHtml = renderToStaticMarkup(
      <AsaasButton label="أضف إلى السلة" href="/cart" dir="rtl" variant="secondary" />,
    )
    expect(rtlHtml).toContain('dir="rtl"')
    expect(rtlHtml).not.toContain('lang="rtl"')
    expect(rtlHtml).not.toContain('lang="ltr"')
  })
})
