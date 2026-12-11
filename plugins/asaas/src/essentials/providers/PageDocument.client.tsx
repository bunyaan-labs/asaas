'use client'

import React, { createContext, useContext } from 'react'

/**
 * Context allowing any block or descendant component on a dynamic template page
 * to access the underlying collection document.
 */
export const PageDocumentContext = createContext<any>(null)

/**
 * Hook to access the current collection document passed to RenderBlocks.
 */
export const usePageDocument = <T = any,>(): T | null => useContext(PageDocumentContext)

export const PageDocumentProvider: React.FC<{
  document?: any
  children: React.ReactNode
}> = ({ document, children }) => {
  return (
    <PageDocumentContext.Provider value={document ?? null}>
      {children}
    </PageDocumentContext.Provider>
  )
}
