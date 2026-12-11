'use client'

import React from 'react'
import Link from 'next/link'

interface ProductTitleCellProps {
  cellData?: string | null
  rowData?: {
    id?: string | number
    title?: string | null
  }
}

export const ProductTitleCell: React.FC<ProductTitleCellProps> = ({ cellData, rowData }) => {
  const title = cellData || rowData?.title || 'Untitled'
  const id = rowData?.id

  if (!id) {
    return <span style={{ fontWeight: 500 }}>{title}</span>
  }

  return (
    <Link
      href={`/admin/collections/products/${id}`}
      style={{
        fontWeight: 600,
        color: 'var(--theme-text, inherit)',
        textDecoration: 'none',
        display: 'inline-block',
      }}
      className="product-title-cell-link hover:underline"
      onClick={(e) => e.stopPropagation()}
    >
      {title}
    </Link>
  )
}

export default ProductTitleCell
