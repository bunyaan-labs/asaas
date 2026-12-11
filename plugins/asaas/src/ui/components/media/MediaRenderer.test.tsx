import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/image', () => ({
  default: ({ src, alt, unoptimized, ...rest }: any) => (
    <img src={src} alt={alt || ''} data-unoptimized={String(Boolean(unoptimized))} {...rest} />
  ),
}))

vi.mock('@bunyaan/payload-frontend-editor/client', () => ({
  EditableImage: () => null,
}))

vi.mock('./BasicVideoPlayer', () => ({
  BasicVideoPlayer: () => null,
}))

import { MediaRenderer } from './MediaRenderer'

describe('MediaRenderer URL resolution', () => {
  it('resolves thumbnailURL, sizes.thumbnail.url, filename collection, and avoids undefined image wrappers', () => {
    const htmlThumbUrl = renderToStaticMarkup(
      <MediaRenderer src={{ id: 'm1', thumbnailURL: '/api/product-media/file/thumb.jpg' }} />,
    )
    expect(htmlThumbUrl).toContain('src="/api/product-media/file/thumb.jpg"')

    const htmlSizesUrl = renderToStaticMarkup(
      <MediaRenderer
        src={{ id: 'm2', sizes: { thumbnail: { url: '/api/product-media/file/size-thumb.jpg' } } }}
      />,
    )
    expect(htmlSizesUrl).toContain('src="/api/product-media/file/size-thumb.jpg"')

    const htmlFilenameCol = renderToStaticMarkup(
      <MediaRenderer src={{ id: 'm3', filename: 'shoe.jpg' }} collection="product-media" />,
    )
    expect(htmlFilenameCol).toContain('src="/api/product-media/file/shoe.jpg"')

    const htmlUndefinedImageKey = renderToStaticMarkup(
      <MediaRenderer
        src={{ id: 'm4', url: '/api/product-media/file/direct.jpg', image: undefined } as any}
      />,
    )
    expect(htmlUndefinedImageKey).toContain('src="/api/product-media/file/direct.jpg"')
    expect(htmlUndefinedImageKey).not.toContain('/default/no_image.jpg')
  })
})
