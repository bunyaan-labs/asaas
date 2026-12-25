'use client'

import React, { Suspense, useMemo } from 'react'
import {
  applyBlockPreviewOverrides,
  useBlockPreviewOverrides,
} from '@bunyaan/payload-frontend-editor/client'
import { usePageDocument } from './providers/PageDocument.client'
import { resolveClientPreviewComponent } from './clientBlockPreviewRegistry'

interface PreviewErrorBoundaryProps {
  resetKey: string
  fallback: React.ReactNode
  children: React.ReactNode
}

interface PreviewErrorBoundaryState {
  hasError: boolean
  resetKey: string
}

class PreviewErrorBoundary extends React.Component<
  PreviewErrorBoundaryProps,
  PreviewErrorBoundaryState
> {
  constructor(props: PreviewErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false, resetKey: props.resetKey }
  }

  static getDerivedStateFromError(_error: unknown): Partial<PreviewErrorBoundaryState> {
    return { hasError: true }
  }

  static getDerivedStateFromProps(
    props: PreviewErrorBoundaryProps,
    state: PreviewErrorBoundaryState,
  ): Partial<PreviewErrorBoundaryState> | null {
    if (props.resetKey !== state.resetKey) {
      return { hasError: false, resetKey: props.resetKey }
    }
    return null
  }

  componentDidCatch(error: unknown) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('[BlockPreviewSlot] Live preview render failed, falling back to saved block:', error)
    }
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback
    }
    return this.props.children
  }
}

export interface BlockPreviewSlotProps {
  blockId: string
  blockType: string
  baseProps: Record<string, unknown>
  children: React.ReactNode
}

/**
 * Renders the SSR block untouched until the admin edits a setting in
 * BlockSettingsPopup. While unsaved overrides exist for `blockId`, swaps in
 * the lazily loaded client block with merged props inside a Suspense +
 * error boundary, reverting instantaneously when overrides are cleared.
 */
export const BlockPreviewSlot: React.FC<BlockPreviewSlotProps> = ({
  blockId,
  blockType,
  baseProps,
  children,
}) => {
  const overrides = useBlockPreviewOverrides(blockId)
  const document = usePageDocument()

  const hasOverrides = Boolean(overrides && Object.keys(overrides).length > 0)
  const PreviewComponent = useMemo(
    () => (hasOverrides ? resolveClientPreviewComponent(blockType) : undefined),
    [hasOverrides, blockType],
  )

  const mergedProps = useMemo(() => {
    if (!hasOverrides || !overrides) return null
    const withDoc = document !== undefined ? { ...baseProps, document } : baseProps
    return applyBlockPreviewOverrides(withDoc, overrides)
  }, [hasOverrides, overrides, baseProps, document])

  const resetKey = useMemo(() => {
    if (!overrides) return ''
    try {
      return JSON.stringify(overrides)
    } catch {
      return String(Object.keys(overrides).length)
    }
  }, [overrides])

  if (!hasOverrides || !PreviewComponent || !mergedProps) {
    return <>{children}</>
  }

  return (
    <PreviewErrorBoundary resetKey={resetKey} fallback={<>{children}</>}>
      <Suspense fallback={<>{children}</>}>
        <PreviewComponent {...mergedProps} />
      </Suspense>
    </PreviewErrorBoundary>
  )
}
