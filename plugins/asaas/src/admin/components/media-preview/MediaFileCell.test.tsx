import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const drawerContextRef = vi.hoisted(() => ({
  current: {} as {
    drawerSlug?: string
    onSelect?: (args: { collectionSlug: string; doc: any; docID: string }) => void
  },
}))

const hookHarness = vi.hoisted(() => ({
  active: false,
  index: 0,
  slots: [] as any[],
}))

vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return {
    ...actual,
    useState: (initial: any) => {
      if (!hookHarness.active) {
        return actual.useState(initial)
      }
      const idx = hookHarness.index++
      if (!(idx in hookHarness.slots)) {
        hookHarness.slots[idx] = typeof initial === 'function' ? initial() : initial
      }
      const setState = (next: any) => {
        hookHarness.slots[idx] = typeof next === 'function' ? next(hookHarness.slots[idx]) : next
      }
      return [hookHarness.slots[idx], setState]
    },
  }
})

vi.mock('@payloadcms/ui', () => ({
  useListDrawerContext: () => drawerContextRef.current,
}))

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

import { MediaFileCell } from './MediaFileCell'

const sampleRow = {
  id: 42,
  filename: 'shirt-blue.jpg',
  mimeType: 'image/jpeg',
  url: 'https://cloud.bunyaan.co.uk/shirt-blue.jpg',
  thumbnailURL: 'https://cloud.bunyaan.co.uk/shirt-blue-thumb.jpg',
}

function renderCellElement(props: React.ComponentProps<typeof MediaFileCell>) {
  hookHarness.active = true
  hookHarness.index = 0
  hookHarness.slots = []
  try {
    return MediaFileCell(props) as React.ReactElement<any>
  } finally {
    hookHarness.active = false
  }
}

describe('MediaFileCell', () => {
  beforeEach(() => {
    drawerContextRef.current = {}
  })

  it('selects media via ListDrawer onSelect button instead of linking when inside an upload/relation drawer', () => {
    const onSelect = vi.fn()
    drawerContextRef.current = {
      drawerSlug: 'list-drawer_1_product-media',
      onSelect,
    }

    const html = renderToStaticMarkup(
      <MediaFileCell
        cellData="shirt-blue.jpg"
        collectionSlug="product-media"
        link={true}
        rowData={sampleRow}
      />,
    )

    expect(html).toContain('<button type="button"')
    expect(html).not.toContain('<a ')
    expect(html).toContain('shirt-blue.jpg')

    const element = renderCellElement({
      cellData: 'shirt-blue.jpg',
      collectionSlug: 'product-media',
      link: true,
      rowData: sampleRow,
    })

    expect(element.type).toBe('button')
    element.props.onClick()

    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith({
      collectionSlug: 'product-media',
      doc: sampleRow,
      docID: '42',
    })
  })

  it('still allows ListDrawer selection without navigating even if link is false (reordered column)', () => {
    const onSelect = vi.fn()
    drawerContextRef.current = {
      drawerSlug: 'list-drawer_2_gallery',
      onSelect,
    }

    const html = renderToStaticMarkup(
      <MediaFileCell
        cellData="shirt-blue.jpg"
        collectionSlug="product-media"
        link={false}
        rowData={sampleRow}
      />,
    )

    expect(html).toContain('<button type="button"')
    expect(html).not.toContain('<a ')

    const element = renderCellElement({
      cellData: 'shirt-blue.jpg',
      collectionSlug: 'product-media',
      link: false,
      rowData: sampleRow,
    })
    element.props.onClick()

    expect(onSelect).toHaveBeenCalledWith({
      collectionSlug: 'product-media',
      doc: sampleRow,
      docID: '42',
    })
  })

  it('invokes explicit onClick prop with DefaultCell payload before ListDrawer/Link', () => {
    const onClick = vi.fn()
    drawerContextRef.current = {
      drawerSlug: 'list-drawer_1_product-media',
      onSelect: vi.fn(),
    }

    const element = renderCellElement({
      cellData: 'shirt-blue.jpg',
      collectionSlug: 'product-media',
      onClick,
      rowData: sampleRow,
    })

    expect(element.type).toBe('button')
    element.props.onClick()

    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onClick).toHaveBeenCalledWith({
      cellData: 'shirt-blue.jpg',
      collectionSlug: 'product-media',
      rowData: sampleRow,
    })
  })

  it('never renders a navigation link inside a ListDrawer even when onSelect is absent or onClick is null', () => {
    drawerContextRef.current = {
      drawerSlug: 'list-drawer_bulk_only',
    }

    const html = renderToStaticMarkup(
      <MediaFileCell
        cellData="shirt-blue.jpg"
        collectionSlug="product-media"
        link={true}
        rowData={sampleRow}
      />,
    )

    expect(html).not.toContain('<a ')
    expect(html).not.toContain('<button ')
    expect(html).toContain('shirt-blue.jpg')
  })

  it('navigates to the media edit page in normal collection list views', () => {
    const html = renderToStaticMarkup(
      <MediaFileCell
        cellData="shirt-blue.jpg"
        collectionSlug="product-media"
        link={true}
        rowData={sampleRow}
      />,
    )

    expect(html).toContain('<a href="/admin/collections/product-media/42"')
    expect(html).not.toContain('<button ')
  })

  it('renders plain cell content outside drawers when link is explicitly false', () => {
    const html = renderToStaticMarkup(
      <MediaFileCell
        cellData="shirt-blue.jpg"
        collectionSlug="product-media"
        link={false}
        rowData={sampleRow}
      />,
    )

    expect(html).not.toContain('<a ')
    expect(html).not.toContain('<button ')
    expect(html).toContain('shirt-blue.jpg')
  })
})
