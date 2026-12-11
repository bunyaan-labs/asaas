import React from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  FrontendEditProvider,
  useFrontendEdit,
} from '../../../../plugins/frontend-editor/src/client'
import { MediaRenderer } from '../../../../plugins/asaas/src/ui/components/media/MediaRenderer'
import { FeaturedPostBlockClient } from '../../../../plugins/asaas/src/content/blocks/featured-post/FeaturedPostBlockClient'

const refreshSpy = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: refreshSpy,
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
}))

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: any) =>
    React.createElement('a', { href, ...props }, children),
}))

vi.mock('next/image', () => ({
  default: ({ src, alt, className, style, width, height }: any) =>
    React.createElement('img', { src, alt, className, style, width, height }),
}))

vi.mock('@/core', () => ({
  cn: (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(' '),
  formatDateTime: (iso: string) => iso,
}))

vi.mock('@/essentials/providers/Locale.provider', () => ({
  useLocale: () => ({
    locale: 'en',
    dir: 'ltr',
    t: (k: string) => k,
  }),
}))

vi.mock('@/essentials/providers/AppSettings.provider', () => ({
  useAppSettings: () => ({
    settings: { postsSlug: 'posts' },
  }),
}))

vi.mock('@/ui', () => ({
  AsaasButton: ({ href, label }: any) => React.createElement('a', { href }, label),
  MediaRenderer,
}))

const ProviderComponent = FrontendEditProvider as React.ComponentType<
  Omit<React.ComponentProps<typeof FrontendEditProvider>, 'children'> & {
    children?: React.ReactNode
  }
>

function EditModeHarness({ children }: { children: React.ReactNode }) {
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

describe('FeaturedPost + EditableImage fit/sizing in Frontend Editor', () => {
  beforeEach(() => {
    refreshSpy.mockReset()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('updates FeaturedPost image fit live (Cover -> Contain -> Fill) and persists image.fit on Save even with fallback post.heroImage', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/api/users/me') {
        return {
          ok: true,
          json: async () => ({
            user: { id: 'user-admin', roles: ['admin'], email: 'admin@example.com' },
          }),
        } as Response
      }
      if (url === '/api/inline-edit') {
        return {
          ok: true,
          json: async () => ({ success: true, value: JSON.parse(String(init?.body || '{}')).value }),
        } as Response
      }
      throw new Error(`Unexpected fetch to ${url}`)
    })

    vi.stubGlobal('fetch', fetchMock)

    const { container } = render(
      React.createElement(
        ProviderComponent,
        { locale: 'en' },
        React.createElement(
          EditModeHarness,
          null,
          React.createElement(FeaturedPostBlockClient, {
            id: 'fp_block_live_1',
            pageId: 'page_home_1',
            sectionTitle: 'Featured Article',
            image: null,
            post: {
              id: 'post_1',
              slug: 'featured-article',
              title: 'Featured Article Title',
              excerpt: 'Summary',
              heroImage: {
                id: 'media_post_hero_1',
                url: '/api/post-media/file/portrait-post.jpg',
                alt: 'Portrait Post Image',
                width: 800,
                height: 1200,
              },
            },
            locale: 'en',
          }),
        ),
      ),
    )

    const toggleBtn = screen.getByTestId('toggle-edit-mode') as HTMLButtonElement
    await waitFor(() => expect(toggleBtn.disabled).toBe(false))
    fireEvent.click(toggleBtn)

    const img = container.querySelector('img[alt="Portrait Post Image"]') as HTMLImageElement
    expect(img).toBeTruthy()
    expect(img.className).toContain('h-full')
    expect(img.className).toContain('w-full')
    expect(img.style.objectFit).toBe('cover')

    const frameWrapper = img.closest('.absolute.inset-0.h-full.w-full')
    expect(frameWrapper).toBeTruthy()
    const columnContainer = frameWrapper?.parentElement
    expect(columnContainer?.className).toContain('lg:aspect-[16/10]')
    expect(columnContainer?.className).not.toContain('lg:aspect-auto')

    // Open image edit popover
    fireEvent.click(screen.getByLabelText('Edit image'))

    const fitSelect = document.getElementById('popover-img-fit') as HTMLSelectElement
    expect(fitSelect).toBeTruthy()
    expect(fitSelect.value).toBe('cover')

    // Change live preview to Contain
    fireEvent.change(fitSelect, { target: { value: 'contain' } })
    expect(img.style.objectFit).toBe('contain')

    // Change live preview to Fill
    fireEvent.change(fitSelect, { target: { value: 'fill' } })
    expect(img.style.objectFit).toBe('fill')

    // Save fit update
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    })

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/inline-edit',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            pageId: 'page_home_1',
            blockId: 'fp_block_live_1',
            field: 'image.fit',
            value: 'fill',
            locale: 'en',
          }),
        }),
      )
    })

    expect(refreshSpy).toHaveBeenCalledTimes(1)
    expect(img.style.objectFit).toBe('fill')
  })
})
