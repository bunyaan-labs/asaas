'use client'

import React from 'react'
import { ImportProductsButton } from './import/ImportProductsButton'
import { BulkEditProductsButton } from './bulk-editor/BulkEditProductsButton'

export const ProductsListActions: React.FC = () => {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'flex-end',
        alignItems: 'center',
        gap: '10px',
        width: '100%',
        margin: '12px 0 16px 0',
        padding: '0 4px',
        position: 'relative',
        zIndex: 40,
      }}
    >
      <BulkEditProductsButton />
      <ImportProductsButton />
    </div>
  )
}

export default ProductsListActions
