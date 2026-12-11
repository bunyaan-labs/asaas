import React from 'react'
import { FieldLabel } from '@payloadcms/ui'
import {
  buildActiveVariantsWhere,
  collectionHasTrash,
} from '../../utils/syncVariantVisibility'
import {
  collectExistingVariantCombos,
  extractRefId,
  isVariantDeleted,
} from '../../utils/variantVisibility'
import { VariantOptionsSelect, type VariantTypeItem } from './VariantOptionsSelect'

interface VariantOptionsSelectorProps {
  clientField: any
  collectionSlug?: string
  data: any
  field: any
  id?: string | number
  path: string
  req: any
  user: any
}

export const VariantOptionsSelector = async (props: VariantOptionsSelectorProps) => {
  const { clientField, collectionSlug, data, field, id, path, req, user } = props
  const label = clientField?.label || 'Variant options'
  const productsSlug = (field?.custom?.productsSlug as string) || 'products'
  const variantTypesSlug = (field?.custom?.variantTypesSlug as string) || 'variantTypes'
  const variantsSlug = collectionSlug || (field?.custom?.variantsSlug as string) || 'variants'

  const productId = extractRefId(data?.product)
  const currentVariantId = extractRefId(id ?? data?.id)

  // 1. Guard against missing or not-yet-selected product (e.g. creating new variant)
  if (!productId) {
    return (
      <div style={{ marginTop: '1.5rem', marginBottom: '1.5rem' }}>
        <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '0.5rem' }}>
          <FieldLabel as="span" label={label} required={clientField?.required} />
        </div>
        <div
          style={{
            padding: '1rem',
            background: 'var(--theme-elevation-50, rgba(0, 0, 0, 0.04))',
            border: '1px solid var(--theme-border-color, rgba(0, 0, 0, 0.1))',
            borderRadius: '8px',
            fontSize: '13px',
            color: 'var(--theme-elevation-600, #666)',
            lineHeight: 1.5,
          }}
        >
          💡 <strong>Product required:</strong> Please select and save a <strong>Product</strong> in
          the sidebar first to configure variant options.
        </div>
      </div>
    )
  }

  // 2. Safely query product by ID without crashing when document is not found
  let product: any = null
  try {
    product = await req.payload.findByID({
      id: productId,
      collection: productsSlug,
      depth: 0,
      draft: true,
      select: {
        title: true,
        variants: true,
        variantTypes: true,
      },
      user,
    })
  } catch {
    product = null
  }

  if (!product) {
    return (
      <div style={{ marginTop: '1.5rem', marginBottom: '1.5rem' }}>
        <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '0.5rem' }}>
          <FieldLabel as="span" label={label} required={clientField?.required} />
        </div>
        <div
          style={{
            padding: '1rem',
            background: 'var(--theme-elevation-50, rgba(0, 0, 0, 0.04))',
            border: '1px solid var(--theme-border-color, rgba(0, 0, 0, 0.1))',
            borderRadius: '8px',
            fontSize: '13px',
            color: 'var(--theme-elevation-600, #666)',
          }}
        >
          ⚠️ Linked product (ID: <code>{String(productId)}</code>) was not found. Please verify the
          product selection.
        </div>
      </div>
    )
  }

  const variantTypeIDs: any[] = product.variantTypes || []
  const variantTypes: VariantTypeItem[] = []

  if (Array.isArray(variantTypeIDs) && variantTypeIDs.length > 0) {
    for (const vTypeID of variantTypeIDs) {
      const typeId = typeof vTypeID === 'object' && vTypeID !== null ? vTypeID.id : vTypeID
      if (!typeId) continue

      try {
        const variantType = await req.payload.findByID({
          id: typeId,
          collection: variantTypesSlug,
          depth: 1,
          joins: {
            options: {
              sort: '_variantOptions_options_order',
              limit: 500,
            },
          },
        })

        if (variantType) {
          const rawOptions: any[] = ((variantType as any)?.options?.docs || []).filter(
            (opt: any) => opt && typeof opt === 'object' && opt.id != null && !isVariantDeleted(opt),
          )
          variantTypes.push({
            id: String(typeId),
            name: (variantType as any).name || String(typeId),
            label: (variantType as any).label || (variantType as any).name,
            options: rawOptions.map((opt: any) => ({
              label: opt.label || opt.value || String(opt.id),
              value: String(opt.id),
            })),
          })
        }
      } catch {
        // Skip failed type lookups gracefully
      }
    }
  }

  if (variantTypes.length === 0) {
    return (
      <div style={{ marginTop: '1.5rem', marginBottom: '1.5rem' }}>
        <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '0.5rem' }}>
          <FieldLabel as="span" label={label} required={clientField?.required} />
        </div>
        <div
          style={{
            padding: '1rem',
            background: 'var(--theme-elevation-50, rgba(0, 0, 0, 0.04))',
            border: '1px solid var(--theme-border-color, rgba(0, 0, 0, 0.1))',
            borderRadius: '8px',
            fontSize: '13px',
            color: 'var(--theme-elevation-600, #666)',
            lineHeight: 1.5,
          }}
        >
          ℹ️ The selected product does not have any <strong>Variant Types</strong> assigned yet.
          Assign variant types (e.g. Size, Color) to the product first.
        </div>
      </div>
    )
  }

  let existingCombos: string[][] = []
  try {
    const hasTrash = collectionHasTrash(req?.payload, variantsSlug)
    const siblingRes = await req.payload.find({
      collection: variantsSlug,
      where: buildActiveVariantsWhere(
        req?.payload,
        [
          { product: { equals: productId } },
          ...(currentVariantId ? [{ id: { not_equals: currentVariantId } }] : []),
        ],
        variantsSlug,
      ),
      depth: 0,
      draft: true,
      pagination: false,
      limit: 0,
      overrideAccess: true,
      select: {
        product: true,
        options: true,
        ...(hasTrash ? { deletedAt: true } : {}),
      },
    })
    existingCombos = collectExistingVariantCombos(siblingRes?.docs ?? [], variantTypes, {
      currentVariantId,
      productId,
    })
  } catch {
    existingCombos = []
  }

  return (
    <VariantOptionsSelect
      currentVariantId={currentVariantId}
      existingCombos={existingCombos}
      field={clientField}
      path={path}
      productId={String(productId)}
      productTitle={typeof product?.title === 'string' ? product.title : ''}
      variantTypes={variantTypes}
      variantsSlug={variantsSlug}
    />
  )
}

export default VariantOptionsSelector
