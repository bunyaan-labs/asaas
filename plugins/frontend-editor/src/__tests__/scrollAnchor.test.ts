import { describe, expect, it } from 'vitest'
import {
  captureScrollAnchor,
  getFixedHeaderBottom,
  resolveScrollCorrection,
  type ScrollAnchorSnapshot,
} from '../utils/scrollAnchor'

interface FakeRect {
  top: number
  bottom: number
  left: number
  right: number
  width: number
  height: number
}

function makeRect(top: number, height: number, width = 400): FakeRect {
  return { top, bottom: top + height, left: 0, right: width, width, height }
}

interface FakeElOptions {
  tagName: string
  rect: FakeRect
  position?: string
  attrs?: Record<string, string>
  parent?: FakeElement | null
  isConnected?: boolean
}

class FakeElement {
  tagName: string
  rect: FakeRect
  position: string
  attrs: Record<string, string>
  parentElement: FakeElement | null
  isConnected: boolean

  constructor(opts: FakeElOptions) {
    this.tagName = opts.tagName.toUpperCase()
    this.rect = opts.rect
    this.position = opts.position ?? 'static'
    this.attrs = opts.attrs ?? {}
    this.parentElement = opts.parent ?? null
    this.isConnected = opts.isConnected ?? true
  }

  getBoundingClientRect(): FakeRect {
    return this.rect
  }

  hasAttribute(name: string): boolean {
    return name in this.attrs
  }

  getAttribute(name: string): string | null {
    return name in this.attrs ? this.attrs[name] : null
  }

  matches(selector: string): boolean {
    return selector.split(',').some((raw) => {
      const s = raw.trim()
      if (s === '[data-editable-control]') return this.hasAttribute('data-editable-control')
      if (s === '[role="toolbar"]') return this.attrs.role === 'toolbar'
      const eqMatch = s.match(/^\[([a-z-]+)="([^"]+)"\]$/)
      if (eqMatch) return this.attrs[eqMatch[1]] === eqMatch[2]
      const attrMatch = s.match(/^\[([a-z-]+)\]$/)
      if (attrMatch) return this.hasAttribute(attrMatch[1])
      return false
    })
  }

  closest(selector: string): FakeElement | null {
    let curr: FakeElement | null = this
    while (curr) {
      if (curr.matches(selector)) return curr
      curr = curr.parentElement
    }
    return null
  }
}

function makeFakeEnv(options: {
  scrollY: number
  innerHeight?: number
  innerWidth?: number
  header?: FakeElement | null
  blocks?: FakeElement[]
  elementAtPoint?: (x: number, y: number) => FakeElement | null
}) {
  const docEl = new FakeElement({ tagName: 'html', rect: makeRect(0, 5000, 1440) })
  const body = new FakeElement({ tagName: 'body', rect: makeRect(0, 5000, 1440), parent: docEl })
  const blocks = options.blocks ?? []
  const headers = options.header ? [options.header] : []

  const doc = {
    documentElement: docEl,
    body,
    elementFromPoint: options.elementAtPoint ?? (() => null),
    querySelectorAll: (selector: string) => {
      if (selector === 'header, nav') return headers
      if (selector === '[data-block-id]') return blocks
      return []
    },
  } as unknown as Document

  const win = {
    scrollY: options.scrollY,
    innerHeight: options.innerHeight ?? 900,
    innerWidth: options.innerWidth ?? 1440,
    getComputedStyle: (el: FakeElement) => ({ position: el.position }),
  } as unknown as Window

  return { doc, win, docEl, body }
}

describe('scrollAnchor', () => {
  it('detects bottom edge of a fixed/sticky header near the top of viewport', () => {
    const header = new FakeElement({
      tagName: 'header',
      rect: makeRect(0, 72, 1440),
      position: 'sticky',
    })
    const { doc, win } = makeFakeEnv({ scrollY: 500, header })
    expect(getFixedHeaderBottom(doc, win)).toBe(72)
  })

  it('ignores non-sticky headers and headers taller than 40% of viewport', () => {
    const header = new FakeElement({
      tagName: 'header',
      rect: makeRect(0, 400, 1440),
      position: 'fixed',
    })
    const { doc, win } = makeFakeEnv({ scrollY: 500, header })
    expect(getFixedHeaderBottom(doc, win)).toBe(0)
  })

  it('pins to top when scrollYBefore <= 1', () => {
    const { doc, win, docEl } = makeFakeEnv({ scrollY: 0 })
    const anchor = captureScrollAnchor(doc, win)
    expect(anchor).not.toBeNull()
    expect(anchor!.element).toBe(docEl as unknown as Element)
    expect(anchor!.scrollYBefore).toBe(0)
    expect(resolveScrollCorrection(anchor!, doc, win)).toBeNull()

    ;(win as { scrollY: number }).scrollY = 40
    expect(resolveScrollCorrection(anchor!, doc, win)).toBe(0)
  })

  it('skips EditableText/EditableImage/img nodes and anchors to their stable parent heading', () => {
    const section = new FakeElement({
      tagName: 'section',
      rect: makeRect(-120, 900, 1440),
      attrs: { 'data-block-id': 'block-abc' },
    })
    const heading = new FakeElement({
      tagName: 'h2',
      rect: makeRect(220, 48, 800),
      parent: section,
    })
    const editableSpan = new FakeElement({
      tagName: 'span',
      rect: makeRect(220, 48, 400),
      attrs: { 'data-editable': 'text' },
      parent: heading,
    })

    const { doc, win } = makeFakeEnv({
      scrollY: 1500,
      blocks: [section],
      elementAtPoint: () => editableSpan,
    })

    const anchor = captureScrollAnchor(doc, win)
    expect(anchor).not.toBeNull()
    expect(anchor!.element).toBe(heading as unknown as Element)
    expect(anchor!.blockId).toBe('block-abc')
    expect(anchor!.viewportTop).toBe(220)
  })

  it('skips toolbar/control UI and falls back to enclosing visible block when content starts above header', () => {
    const header = new FakeElement({
      tagName: 'header',
      rect: makeRect(0, 72, 1440),
      position: 'fixed',
    })
    const section = new FakeElement({
      tagName: 'section',
      rect: makeRect(-180, 1200, 1440),
      attrs: { 'data-block-id': 'block-tall' },
    })
    const toolbarBtn = new FakeElement({
      tagName: 'button',
      rect: makeRect(260, 32, 32),
      attrs: { 'data-editable-control': 'button' },
      parent: section,
    })

    const { doc, win } = makeFakeEnv({
      scrollY: 2400,
      header,
      blocks: [section],
      elementAtPoint: () => toolbarBtn,
    })

    const anchor = captureScrollAnchor(doc, win)
    expect(anchor).not.toBeNull()
    expect(anchor!.element).toBe(section as unknown as Element)
    expect(anchor!.blockId).toBe('block-tall')
    expect(anchor!.viewportTop).toBe(-180)
  })

  it('computes exact scroll correction across 0%, partial, and 100% browser scroll anchoring', () => {
    const heading = new FakeElement({
      tagName: 'h2',
      rect: makeRect(260, 48, 800),
      attrs: { 'data-block-id': 'block-2' },
    })
    const anchor: ScrollAnchorSnapshot = {
      element: heading as unknown as Element,
      blockId: 'block-2',
      viewportTop: 200,
      scrollYBefore: 1500,
    }

    // Case 1: content grew +60px above, browser did NOT anchor
    heading.rect = makeRect(260, 48, 800)
    let env = makeFakeEnv({ scrollY: 1500 })
    expect(resolveScrollCorrection(anchor, env.doc, env.win)).toBe(1560)

    // Case 2: browser partially anchored (+20px)
    heading.rect = makeRect(240, 48, 800)
    env = makeFakeEnv({ scrollY: 1520 })
    expect(resolveScrollCorrection(anchor, env.doc, env.win)).toBe(1560)

    // Case 3: browser fully anchored (+60px)
    heading.rect = makeRect(200, 48, 800)
    env = makeFakeEnv({ scrollY: 1560 })
    expect(resolveScrollCorrection(anchor, env.doc, env.win)).toBeNull()

    // Case 4: content shrank -60px above on disable edit mode
    heading.rect = makeRect(140, 48, 800)
    env = makeFakeEnv({ scrollY: 1560 })
    expect(resolveScrollCorrection(anchor, env.doc, env.win)).toBe(1500)
  })

  it('falls back to matching [data-block-id] if the original element was disconnected', () => {
    const detachedHeading = new FakeElement({
      tagName: 'h2',
      rect: makeRect(200, 48, 800),
      isConnected: false,
    })
    const remountedBlock = new FakeElement({
      tagName: 'section',
      rect: makeRect(245, 500, 1440),
      attrs: { 'data-block-id': 'block-re' },
    })
    const anchor: ScrollAnchorSnapshot = {
      element: detachedHeading as unknown as Element,
      blockId: 'block-re',
      viewportTop: 200,
      scrollYBefore: 1200,
    }
    const { doc, win } = makeFakeEnv({ scrollY: 1200, blocks: [remountedBlock] })
    expect(resolveScrollCorrection(anchor, doc, win)).toBe(1245)
  })

  it('clamps corrected scrollY to >= 0 and ignores sub-tolerance drift', () => {
    const heading = new FakeElement({
      tagName: 'h2',
      rect: makeRect(200.4, 48, 800),
    })
    const anchor: ScrollAnchorSnapshot = {
      element: heading as unknown as Element,
      blockId: null,
      viewportTop: 200,
      scrollYBefore: 50,
    }
    const { doc, win } = makeFakeEnv({ scrollY: 50 })
    expect(resolveScrollCorrection(anchor, doc, win)).toBeNull()

    heading.rect = makeRect(50, 48, 800)
    expect(resolveScrollCorrection(anchor, doc, win)).toBe(0)
  })
})
