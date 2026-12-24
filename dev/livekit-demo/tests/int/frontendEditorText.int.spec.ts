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

function EditModeHarness({ children }: { children?: React.ReactNode }) {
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

describe('EditableText in-place editing UX — typography preservation and copy/paste toolbar', () => {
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

  it('edits single-line text in place via contentEditable while preserving typography and providing Copy/Paste toolbar actions', async () => {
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
              style: { color: '#112233', fontSize: '32px' } as React.CSSProperties,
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

    const editButton = screen.getByLabelText('Edit text')
    fireEvent.click(editButton)

    const activeEditor = document.querySelector('[data-editable="text-active"]') as HTMLElement
    expect(activeEditor).toBeTruthy()
    expect(activeEditor.getAttribute('role')).toBe('textbox')
    expect(activeEditor.getAttribute('aria-multiline')).toBe('false')
    expect(activeEditor.getAttribute('contenteditable')).toBe('plaintext-only')
    expect(activeEditor.textContent).toBe('Original Heading')

    const toolbar = document.querySelector('[data-editable-control="text-toolbar"]') as HTMLElement
    expect(toolbar).toBeTruthy()
    expect(toolbar.getAttribute('dir')).toBe('ltr')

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
    expect(activeEditor.textContent).toBe('Copied Single Line')
    expect(pasteBtn.textContent).toContain('Pasted')
    expect(linkClickSpy).not.toHaveBeenCalled()
  })

  it('supports multiline in-place editing, preserves newlines on paste, uses RTL Arabic toolbar, and handles clipboard errors cleanly', async () => {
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

    const activeEditor = document.querySelector('[data-editable="text-active"]') as HTMLElement
    expect(activeEditor).toBeTruthy()
    expect(activeEditor.getAttribute('role')).toBe('textbox')
    expect(activeEditor.getAttribute('aria-multiline')).toBe('true')
    expect(activeEditor.style.whiteSpace).toBe('pre-wrap')

    const toolbar = document.querySelector('[data-editable-control="text-toolbar"]') as HTMLElement
    expect(toolbar).toBeTruthy()
    expect(toolbar.getAttribute('dir')).toBe('rtl')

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
    expect(activeEditor.textContent).toBe('Line One\nLine Two')
    expect(pasteBtn.textContent).toContain('تم اللصق')

    await act(async () => {
      fireEvent.click(pasteBtn)
    })
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain('Ctrl+V')
    expect(activeEditor.textContent).toBe('Line One\nLine Two')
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
