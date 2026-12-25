'use client'

import { useFrontendEdit } from '../FrontendEdit.provider'

/**
 * Hook that returns whether we're in frontend edit mode.
 * Use this to conditionally render elements that should be visible
 * only when editing (like empty buttons, placeholder content, etc.)
 */
export function useIsEditMode(): boolean {
  const { canEdit, editModeActive } = useFrontendEdit()
  return canEdit && editModeActive
}

/**
 * Determines if an optional element (like a button) should be rendered.
 * Returns true if the element has content OR if we're in edit mode.
 * 
 * @param hasContent - Whether the element has actual content to display
 * @param isEditMode - Whether frontend edit mode is active (from useIsEditMode)
 * @returns Whether the element should be rendered
 * 
 * @example
 * ```tsx
 * const isEditMode = useIsEditMode()
 * const hasButton = button?.link?.label || button?.link?.url
 * 
 * if (shouldRenderInEditMode(hasButton, isEditMode)) {
 *   return <AsaasButton ... />
 * }
 * ```
 */
export function shouldRenderInEditMode(hasContent: unknown, isEditMode: boolean): boolean {
  return Boolean(hasContent) || isEditMode
}

/**
 * Returns props to apply to elements that are shown only in edit mode
 * (when they have no actual content). Applies a visual indicator that
 * the element is a placeholder.
 * 
 * @param hasContent - Whether the element has actual content
 * @param isEditMode - Whether frontend edit mode is active
 * @returns Style props to apply, or undefined if element has content
 * 
 * @example
 * ```tsx
 * <AsaasButton
 *   {...editModePlaceholderProps(!hasHref, isEditMode)}
 *   href={href || '#'}
 *   label={...}
 * />
 * ```
 */
export function editModePlaceholderProps(
  isPlaceholder: boolean,
  isEditMode: boolean,
): { className?: string; style?: React.CSSProperties } | undefined {
  if (!isPlaceholder || !isEditMode) return undefined
  
  return {
    className: 'opacity-60',
    style: {
      outline: '2px dashed rgba(59, 130, 246, 0.5)',
      outlineOffset: '2px',
    },
  }
}
