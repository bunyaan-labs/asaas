import React from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  EditableText,
  FrontendEditProvider,
  useFrontendEdit,
} from '../../../../plugins/frontend-editor/src/client'

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
}))

const ProviderComponent = FrontendEditProvider as React.ComponentType<
  Omit<React.ComponentProps<typeof FrontendEditProvider>, 'children'> & {
    children?: React.ReactNode
  }
>

function EditModeHarness({
  children,
}: {
  children: React.ReactNode
}) {
  const { canEdit, editModeActive, toggleEditMode } = useFrontendEdit()
  return React.createElement(
    'div',
    null,
    React.createElement(
      'button',
      {
        type: 'button',
        'data-testid': 'toggle-edit-mode',
        disabled: !canEdit,
        onClick: toggleEditMode,
      },
      editModeActive ? 'Editing On' : 'Editing Off',
    ),
    children,
  )
}

describe('EditableText editing UX — contrast, dimensions, and copy/paste actions', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          user: { id: 'user-admin', roles: ['admin'], email: 'admin@example.com' },
        }),
      })),
    )
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('forces black text on white background, wider defaults, and Copy/Paste buttons for single-line input', async () => {
    const writeText = vi.fn(async () => {})
    const readText = vi.fn(async () => 'Copied\nSingle Line')
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText, readText },
    })

    const linkClickSpy = vi.fn((e: React.MouseEvent) => e.preventDefault())

    render(
      React.createElement(
        ProviderComponent,
        { locale: 'en' },
        React.createElement(
          EditModeHarness,
          null,
          React.createElement(
            'a',
            {
              href: '/should-not-navigate',
              onClick: linkClickSpy,
              style: { color: '#ffffff', WebkitTextFillColor: 'transparent' } as React.CSSProperties,
            },
            React.createElement(EditableText, {
              value: 'Original Heading',
              pageId: 'page_1',
              blockId: 'blk_1',
              field: 'title',
              locale: 'en',
            }),
          ),
        ),
      ),
    )

    const toggleBtn = screen.getByTestId('toggle-edit-mode') as HTMLButtonElement
    await waitFor(() => expect(toggleBtn.disabled).toBe(false))
    fireEvent.click(toggleBtn)

    const styleTag = document.getElementById('frontend-editor-overflow-styles')
    expect(styleTag?.textContent).toContain('[data-editable="text-active"] input')
    expect(styleTag?.textContent).toContain('background-color: #ffffff !important;')
    expect(styleTag?.textContent).toContain('color: #000000 !important;')
    expect(styleTag?.textContent).toContain('-webkit-text-fill-color: #000000 !important;')

    const editButton = screen.getByLabelText('Edit text')
    fireEvent.click(editButton)

    const activeContainer = document.querySelector('[data-editable="text-active"]') as HTMLElement
    expect(activeContainer).toBeTruthy()
    expect(activeContainer.style.backgroundColor).toBe('rgb(255, 255, 255)')
    expect(activeContainer.style.color).toBe('rgb(0, 0, 0)')
    expect(activeContainer.style.minWidth).toBe('min(480px, 90vw)')
    expect(activeContainer.style.width).toBe('100%')

    const input = screen.getByLabelText('Edit title') as HTMLInputElement
    expect(input.tagName).toBe('INPUT')
    expect(input.value).toBe('Original Heading')
    expect(input.style.backgroundColor).toBe('rgb(255, 255, 255)')
    expect(input.style.color).toBe('rgb(0, 0, 0)')
    expect(input.style.webkitTextFillColor).toBe('rgb(0, 0, 0)')
    expect(input.style.caretColor).toMatch(/^(#000000|rgb\(0, 0, 0\))$/)
    expect(input.style.minHeight).toBe('40px')

    const copyBtn = screen.getByLabelText('Copy text') as HTMLButtonElement
    const pasteBtn = screen.getByLabelText('Paste text') as HTMLButtonElement
    expect(copyBtn).toBeTruthy()
    expect(pasteBtn).toBeTruthy()

    await act(async () => {
      fireEvent.click(copyBtn)
    })
    expect(writeText).toHaveBeenCalledWith('Original Heading')
    expect(copyBtn.textContent).toContain('Copied')
    expect(linkClickSpy).not.toHaveBeenCalled()

    await act(async () => {
      fireEvent.click(pasteBtn)
    })
    expect(readText).toHaveBeenCalledTimes(1)
    expect(input.value).toBe('Copied Single Line')
    expect(pasteBtn.textContent).toContain('Pasted')
    expect(linkClickSpy).not.toHaveBeenCalled()
  })

  it('provides wider black-on-white textarea, preserves newlines on paste, supports Arabic labels, and handles clipboard errors cleanly', async () => {
    const writeText = vi.fn(async () => {})
    const readText = vi
      .fn()
      .mockResolvedValueOnce('Line One\nLine Two')
      .mockRejectedValueOnce(new Error('NotAllowedError'))

    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText, readText },
    })

    render(
      React.createElement(
        ProviderComponent,
        { locale: 'ar' },
        React.createElement(
          EditModeHarness,
          null,
          React.createElement(EditableText, {
            value: 'وصف مبدئي',
            pageId: 'page_1',
            blockId: 'blk_2',
            field: 'description',
            locale: 'ar',
            multiline: true,
          }),
        ),
      ),
    )

    const toggleBtn = screen.getByTestId('toggle-edit-mode') as HTMLButtonElement
    await waitFor(() => expect(toggleBtn.disabled).toBe(false))
    fireEvent.click(toggleBtn)

    fireEvent.click(screen.getByLabelText('تعديل النص'))

    const activeContainer = document.querySelector('[data-editable="text-active"]') as HTMLElement
    expect(activeContainer.getAttribute('dir')).toBe('rtl')
    expect(activeContainer.style.minWidth).toBe('min(640px, 92vw)')
    expect(activeContainer.style.width).toBe('100%')

    const textarea = screen.getByLabelText('Edit description') as HTMLTextAreaElement
    expect(textarea.tagName).toBe('TEXTAREA')
    expect(textarea.rows).toBe(5)
    expect(textarea.style.backgroundColor).toBe('rgb(255, 255, 255)')
    expect(textarea.style.color).toBe('rgb(0, 0, 0)')
    expect(textarea.style.webkitTextFillColor).toBe('rgb(0, 0, 0)')
    expect(textarea.style.minHeight).toBe('132px')

    const copyBtn = screen.getByLabelText('نسخ النص')
    const pasteBtn = screen.getByLabelText('لصق النص')
    expect(copyBtn.textContent).toContain('نسخ')
    expect(pasteBtn.textContent).toContain('لصق')

    await act(async () => {
      fireEvent.click(copyBtn)
    })
    expect(writeText).toHaveBeenCalledWith('وصف مبدئي')
    expect(copyBtn.textContent).toContain('تم النسخ')

    await act(async () => {
      fireEvent.click(pasteBtn)
    })
    expect(textarea.value).toBe('Line One\nLine Two')
    expect(pasteBtn.textContent).toContain('تم اللصق')

    await act(async () => {
      fireEvent.click(pasteBtn)
    })
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain('Ctrl+V')
    expect(textarea.value).toBe('Line One\nLine Two')
  })

  it('preserves newlines and whitespace for multiline EditableText in view mode', () => {
    const { container } = render(
      React.createElement(
        ProviderComponent,
        { locale: 'en' },
        React.createElement(EditableText, {
          value: 'First line\n  Second   indented',
          pageId: 'page_1',
          blockId: 'blk_3',
          field: 'description',
          locale: 'en',
          multiline: true,
        }),
      ),
    )

    const preWrap = container.querySelector('.whitespace-pre-wrap') as HTMLElement
    expect(preWrap).toBeTruthy()
    expect(preWrap.style.whiteSpace).toBe('pre-wrap')
    expect(preWrap.innerHTML).toContain('<br>')
    expect(preWrap.textContent).toBe('First line  Second   indented')
  })
})
