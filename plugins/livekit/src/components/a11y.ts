'use client'
import { useEffect } from 'react'

/**
 * Closes a modal/dialog when the user presses the Escape key.
 */
export function useEscapeKey(open: boolean, onClose: () => void): void {
  useEffect(() => {
    if (!open || typeof window === 'undefined') return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, onClose])
}
