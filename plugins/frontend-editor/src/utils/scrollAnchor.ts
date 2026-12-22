export interface ScrollAnchorSnapshot {
  element: Element
  blockId: string | null
  viewportTop: number
  scrollYBefore: number
}

const EDITABLE_SKIP_SELECTORS =
  '[data-editable-control], [role="toolbar"], [data-editable="text"], [data-editable="image"], [data-editable="text-active"]'

const PREFERRED_ANCHOR_TAGS = new Set([
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'li',
  'blockquote',
  'figure',
  'article',
])

const FALLBACK_STRUCTURAL_TAGS = new Set(['section', 'article', 'main', 'figure', 'header', 'footer'])

function isFixedOrSticky(el: Element, win: Window): boolean {
  const pos = win.getComputedStyle(el).position
  return pos === 'fixed' || pos === 'sticky'
}

function hasFixedOrStickyAncestor(el: Element, doc: Document, win: Window): boolean {
  let curr: Element | null = el
  while (curr && curr !== doc.body && curr !== doc.documentElement) {
    if (isFixedOrSticky(curr, win)) return true
    curr = curr.parentElement
  }
  return false
}

/**
 * Returns the bottom viewport edge of any visible fixed/sticky header/nav
 * pinned near the top of the viewport, so chosen anchors are visible below it.
 */
export function getFixedHeaderBottom(doc: Document, win: Window): number {
  const vh = win.innerHeight
  let bottom = 0
  const candidates = doc.querySelectorAll('header, nav')
  for (let i = 0; i < candidates.length; i++) {
    const el = candidates[i]
    if (!isFixedOrSticky(el, win)) continue
    const rect = el.getBoundingClientRect()
    if (rect.top <= 4 && rect.bottom > 0 && rect.bottom < vh * 0.4) {
      if (rect.bottom > bottom) bottom = rect.bottom
    }
  }
  return bottom
}

function isInsideSkippedUi(el: Element): boolean {
  return Boolean(el.closest('[data-editable-control], [role="toolbar"]'))
}

function isUnstableEditableNode(el: Element): boolean {
  const tag = el.tagName.toLowerCase()
  if (tag === 'img') return true
  const editableAttr = el.getAttribute('data-editable')
  return editableAttr === 'text' || editableAttr === 'image' || editableAttr === 'text-active'
}

function findBlockById(doc: Document, blockId: string): Element | null {
  const blocks = doc.querySelectorAll('[data-block-id]')
  for (let i = 0; i < blocks.length; i++) {
    if (blocks[i].getAttribute('data-block-id') === blockId) {
      return blocks[i]
    }
  }
  return null
}

/**
 * Captures a DOM element inside the currently visible viewport whose top edge
 * should stay visually pinned across a frontend edit mode toggle.
 *
 * Skips ephemeral nodes that wrap/unwrap in edit mode (EditableText spans,
 * EditableImage divs, bare <img>, toolbar/control UI) as well as fixed/sticky
 * elements whose viewportTop never moves with window scroll.
 */
export function captureScrollAnchor(
  doc: Document,
  win: Window,
): ScrollAnchorSnapshot | null {
  const vh = win.innerHeight
  const vw = win.innerWidth
  const scrollYBefore = win.scrollY

  if (scrollYBefore <= 1) {
    return {
      element: doc.documentElement,
      blockId: null,
      viewportTop: 0,
      scrollYBefore,
    }
  }

  const headerBottom = getFixedHeaderBottom(doc, win)
  const minBandY = Math.min(vh * 0.8, Math.max(headerBottom + 16, vh * 0.15))

  const samplePoints: Array<{ x: number; y: number }> = [
    { x: vw * 0.5, y: Math.max(minBandY, vh * 0.28) },
    { x: vw * 0.5, y: Math.max(minBandY, vh * 0.45) },
    { x: vw * 0.35, y: Math.max(minBandY, vh * 0.35) },
    { x: vw * 0.65, y: Math.max(minBandY, vh * 0.35) },
    { x: vw * 0.5, y: Math.min(vh - 24, Math.max(minBandY, vh * 0.6)) },
  ]

  // Pass 1: prefer a visible content element whose top edge sits inside the viewport
  // below any fixed header — this pins the exact line/card the admin is looking at
  // even if sibling elements inside the same block change height above it.
  if (typeof doc.elementFromPoint === 'function') {
    for (const point of samplePoints) {
      let el = doc.elementFromPoint(point.x, point.y)
      while (el && el !== doc.body && el !== doc.documentElement) {
        const tag = el.tagName.toLowerCase()
        if (
          !isInsideSkippedUi(el) &&
          !isUnstableEditableNode(el) &&
          !hasFixedOrStickyAncestor(el, doc, win)
        ) {
          const rect = el.getBoundingClientRect()
          const isVisibleContentTag =
            PREFERRED_ANCHOR_TAGS.has(tag) ||
            (el.hasAttribute('data-block-id') && rect.top >= headerBottom)

          if (
            isVisibleContentTag &&
            rect.top >= headerBottom &&
            rect.top <= vh * 0.85 &&
            rect.height >= 16 &&
            rect.width >= 40
          ) {
            const blockEl = el.closest('[data-block-id]')
            return {
              element: el,
              blockId: blockEl?.getAttribute('data-block-id') ?? null,
              viewportTop: rect.top,
              scrollYBefore,
            }
          }
        }
        el = el.parentElement
      }
    }

    // Pass 2: fallback to the nearest visible structural / block container
    for (const point of samplePoints) {
      let el = doc.elementFromPoint(point.x, point.y)
      while (el && el !== doc.body && el !== doc.documentElement) {
        const tag = el.tagName.toLowerCase()
        if (
          !isInsideSkippedUi(el) &&
          !isUnstableEditableNode(el) &&
          !hasFixedOrStickyAncestor(el, doc, win) &&
          (el.hasAttribute('data-block-id') || FALLBACK_STRUCTURAL_TAGS.has(tag))
        ) {
          const rect = el.getBoundingClientRect()
          if (rect.height >= 20 && rect.width >= 50 && rect.top < vh && rect.bottom > headerBottom) {
            const blockEl = el.closest('[data-block-id]')
            return {
              element: el,
              blockId: blockEl?.getAttribute('data-block-id') ?? null,
              viewportTop: rect.top,
              scrollYBefore,
            }
          }
        }
        el = el.parentElement
      }
    }
  }

  // Pass 3: scan visible blocks directly if elementFromPoint missed (e.g. gap between columns)
  const blocks = doc.querySelectorAll('[data-block-id]')
  let bestFallback: ScrollAnchorSnapshot | null = null
  for (let i = 0; i < blocks.length; i++) {
    const el = blocks[i]
    if (el.matches(EDITABLE_SKIP_SELECTORS) || hasFixedOrStickyAncestor(el, doc, win)) continue
    const rect = el.getBoundingClientRect()
    if (rect.top < vh && rect.bottom > headerBottom && rect.height >= 20) {
      const candidate: ScrollAnchorSnapshot = {
        element: el,
        blockId: el.getAttribute('data-block-id'),
        viewportTop: rect.top,
        scrollYBefore,
      }
      if (rect.top >= headerBottom) return candidate
      if (!bestFallback) bestFallback = candidate
    }
  }

  return bestFallback
}

/**
 * Computes the absolute scrollY required to keep `anchor` at its recorded
 * viewportTop after layout changes.
 *
 * Uses `win.scrollY + drift` so it remains exact whether the browser's native
 * CSS scroll anchoring performed 0%, partial, or 100% of the compensation.
 * Returns `null` when no scroll adjustment is needed.
 */
export function resolveScrollCorrection(
  anchor: ScrollAnchorSnapshot,
  doc: Document,
  win: Window,
  tolerancePx = 0.5,
): number | null {
  if (anchor.scrollYBefore <= 1) {
    return win.scrollY > tolerancePx ? 0 : null
  }

  const target = anchor.element.isConnected
    ? anchor.element
    : anchor.blockId
      ? findBlockById(doc, anchor.blockId)
      : null

  if (!target) return null

  const newRect = target.getBoundingClientRect()
  const drift = newRect.top - anchor.viewportTop

  if (!Number.isFinite(drift) || Math.abs(drift) <= tolerancePx) {
    return null
  }

  return Math.max(0, win.scrollY + drift)
}
