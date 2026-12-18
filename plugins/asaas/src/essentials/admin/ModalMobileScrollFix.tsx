'use client'

import { useEffect } from 'react'

const MODAL_ROOT_SELECTOR = '.drawer, .modal-item, [role="dialog"]'

function isScrollableY(el: HTMLElement): boolean {
  if (el.scrollHeight <= el.clientHeight) return false
  const style = window.getComputedStyle(el)
  return style.overflowY === 'auto' || style.overflowY === 'scroll' || style.overflow === 'auto' || style.overflow === 'scroll'
}

/**
 * Finds the nearest vertically-scrollable element between `target` and the
 * enclosing modal/drawer root so `body-scroll-lock` does not freeze touch
 * scrolling inside `.drawer__content-children` or nested modal scrollers on mobile.
 */
export function findScrollableInsideModal(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof HTMLElement)) return null
  const modalRoot = target.closest<HTMLElement>(MODAL_ROOT_SELECTOR)
  if (!modalRoot) return null

  let current: HTMLElement | null = target
  while (current && current !== document.body) {
    if (isScrollableY(current)) {
      return current
    }
    if (current === modalRoot) break
    current = current.parentElement
  }

  return null
}

/**
 * Global admin helper that prevents `@faceless-ui/modal` / `body-scroll-lock`
 * from calling `preventDefault()` on `touchmove` inside scrollable modal/drawer
 * content on mobile viewports, while keeping backdrop scroll-lock intact.
 */
export function ModalMobileScrollFix() {
  useEffect(() => {
    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length > 1) return
      const scrollable = findScrollableInsideModal(event.target)
      if (scrollable) {
        event.stopPropagation()
      }
    }

    document.addEventListener('touchmove', onTouchMove, { capture: true, passive: true })
    return () => {
      document.removeEventListener('touchmove', onTouchMove, { capture: true })
    }
  }, [])

  return null
}

