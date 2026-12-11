/*

You can now use this component in any collection by passing a custom object to the UI field. 
The component looks for the following options:

relationTo: The slug of the media collection to query.
targetField: The name of the field in the current document that contains the media.
relationField: (Optional) If the targetField is an array of objects (like Payload's default array field blocks), 
this should be the key containing the relation ID.

Example 1: With an Array Field
If you have an array field called gallery containing blocks with an image upload field relating to the media collection, 
configure it like this:
{
  name: 'galleryPreview',
  type: 'ui',
  custom: {
    relationTo: 'media',
    targetField: 'gallery',
    relationField: 'image', // Tells the component to look inside `gallery[i].image`
  },
  admin: {
    components: {
      Field: '@/components/admin/relational-media-preview/RelationalMediaPreview.tsx',
    },
  },
}

Example 2: With a Direct Upload Field (hasMany or single)
If you have a direct upload field called documents that relates to a files collection:

{
  name: 'documentsPreview',
  type: 'ui',
  custom: {
    relationTo: 'files',
    targetField: 'documents',
  },
  admin: {
    components: {
      Field: '@/components/admin/relational-media-preview/RelationalMediaPreview.tsx',
    },
  },
}

*/

'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { useForm, useFormFields, useDocumentInfo } from '@payloadcms/ui'
import { RelationalMediaPreviewClient, type MediaDoc } from './RelationalMediaPreview.client'

export const RelationalMediaPreview: React.FC<any> = (props) => {
  const fieldConfig = (props?.field || {}) as Record<string, any>
  const customConfig = (
    fieldConfig?.admin?.custom ||
    fieldConfig?.custom ||
    props?.admin?.custom ||
    props?.custom ||
    {}
  ) as Record<string, any>

  const docInfo = useDocumentInfo()
  const docConfig = docInfo?.docConfig

  // 1. Get targetField: explicit -> inferred from field name (e.g. projectMediaPreview -> projectMedia) -> fallback 'documents'
  const fieldName = (fieldConfig?.name || props?.name || '') as string
  const inferredTargetField = fieldName.endsWith('Preview')
    ? fieldName.replace(/Preview$/, '')
    : ''
  const targetField = customConfig.targetField || inferredTargetField || 'documents'

  // 2. Get relationTo: explicit -> inferred from docConfig fields matching targetField -> fallback 'contact-media'
  let inferredRelationTo = ''
  if (!customConfig.relationTo && docConfig && 'fields' in docConfig && Array.isArray(docConfig.fields)) {
    const findRelationTo = (fieldsList: any[]): string => {
      for (const f of fieldsList) {
        if (f.name === targetField && f.relationTo) {
          return typeof f.relationTo === 'string' ? f.relationTo : f.relationTo[0]
        }
        if (f.fields && Array.isArray(f.fields)) {
          const res = findRelationTo(f.fields)
          if (res) return res
        }
        if (f.tabs && Array.isArray(f.tabs)) {
          for (const tab of f.tabs) {
            if (tab.fields && Array.isArray(tab.fields)) {
              const res = findRelationTo(tab.fields)
              if (res) return res
            }
          }
        }
      }
      return ''
    }
    inferredRelationTo = findRelationTo(docConfig.fields)
  }

  const relationTo = customConfig.relationTo || inferredRelationTo || 'contact-media'
  const relationField = customConfig.relationField // optional: for array items like gallery[i].media
  const title = customConfig.title || customConfig.label || fieldConfig.label

  // 3. Watch live form state for targetField (updates immediately when user modifies relations in the form)
  const formFieldData = useFormFields(([fields]) => {
    if (!fields) return undefined

    // Direct relationship field value (e.g. projectMedia)
    if (fields[targetField]?.value !== undefined) {
      return fields[targetField].value
    }

    // Array / row field with nested relationField (e.g. gallery.0.media)
    const prefix = `${targetField}.`
    const matchingKeys = Object.keys(fields).filter((k) => k.startsWith(prefix))
    if (matchingKeys.length > 0) {
      const items: any[] = []
      const targetSuffix = relationField ? `.${relationField}` : ''
      for (const k of matchingKeys) {
        if (!relationField || k.endsWith(targetSuffix)) {
          if (fields[k]?.value !== undefined) {
            items.push(fields[k].value)
          }
        }
      }
      if (items.length > 0) return items
    }

    return undefined
  })

  // Watch form path data via useForm if available
  let formPathData: any = undefined
  try {
    const form = useForm()
    if (form && typeof form.getDataByPath === 'function') {
      formPathData = form.getDataByPath(targetField)
    }
  } catch {
    // Outside form context fallback
  }

  // Saved document data from DocumentInfo (updates on document save)
  const docFieldData = docInfo?.data?.[targetField]

  // Initial fallback data from props
  const initialData =
    props?.data?.[targetField] ||
    (props?.data?.documents && targetField === 'documents' ? props.data.documents : undefined)

  // Active data precedence: live form value -> form path data -> saved document data -> initial data
  const activeData =
    formFieldData !== undefined
      ? formFieldData
      : formPathData !== undefined
        ? formPathData
        : docFieldData !== undefined
          ? docFieldData
          : initialData

  // 4. Normalize active data into an array of raw items (IDs or objects)
  const rawItems: any[] = useMemo(() => {
    if (!activeData) return []
    const list = Array.isArray(activeData) ? activeData : [activeData]
    return list
      .map((item) => {
        if (typeof item === 'string') return item
        if (typeof item === 'object' && item !== null) {
          if (relationField && item[relationField]) {
            const nested = item[relationField]
            if (typeof nested === 'string') return nested
            if (typeof nested === 'object' && nested !== null) {
              if (nested.value) return nested.value
              if (nested.id) return nested
            }
          }
          if (item.value) return item.value // Payload polymorphic relation format { relationTo, value }
          if (item.id) return item
        }
        return null
      })
      .filter(Boolean)
  }, [activeData, relationField])

  // Helper to extract already populated media documents from any data source
  const extractPopulatedDocs = useCallback((sources: any[]) => {
    const found: Record<string, MediaDoc> = {}
    for (const src of sources) {
      if (!src) continue
      const list = Array.isArray(src) ? src : [src]
      for (const item of list) {
        if (!item) continue
        const actual = relationField && item[relationField] ? item[relationField] : item
        if (typeof actual === 'object' && actual !== null && actual.id) {
          if (actual.url || actual.filename) {
            found[actual.id] = actual as MediaDoc
          }
        }
      }
    }
    return found
  }, [relationField])

  // 5. Seed cache of fetched media documents immediately from initial data / saved doc
  const [fetchedDocs, setFetchedDocs] = useState<Record<string, MediaDoc>>(() => {
    return extractPopulatedDocs([
      props?.data?.[targetField],
      docInfo?.data?.[targetField],
      docInfo?.initialData?.[targetField],
    ])
  })
  const [isLoading, setIsLoading] = useState(false)

  // Ingest updated populated objects whenever docInfo or props change (e.g. after save)
  useEffect(() => {
    const updated = extractPopulatedDocs([
      docInfo?.data?.[targetField],
      props?.data?.[targetField],
    ])
    if (Object.keys(updated).length > 0) {
      setFetchedDocs((prev) => ({ ...prev, ...updated }))
    }
  }, [docInfo?.data, props?.data, targetField, extractPopulatedDocs])

  // 6. Determine which document IDs need fetching
  const missingIds = useMemo(() => {
    const idsToFetch: string[] = []
    for (const item of rawItems) {
      const id = typeof item === 'string' ? item : item?.id
      if (id && typeof id === 'string') {
        const hasUrl = typeof item === 'object' && Boolean(item?.url || item?.filename)
        if (!hasUrl && !fetchedDocs[id]) {
          if (!idsToFetch.includes(id)) {
            idsToFetch.push(id)
          }
        }
      }
    }
    return idsToFetch
  }, [rawItems, fetchedDocs])

  // 7. Fetch missing media documents from the collection REST API
  useEffect(() => {
    if (missingIds.length === 0 || !relationTo) return

    let isMounted = true
    setIsLoading(true)

    const fetchDocuments = async () => {
      try {
        const results = await Promise.all(
          missingIds.map(async (id) => {
            try {
              const res = await fetch(`/api/${relationTo}/${id}?depth=0`, {
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
              })
              if (res.ok) {
                const doc = await res.json()
                if (doc && doc.id) return doc
              }
            } catch (e) {
              console.error(`Failed to fetch media doc ${id}:`, e)
            }
            return null
          })
        )

        const newDocs: Record<string, MediaDoc> = {}
        for (const doc of results) {
          if (doc?.id) {
            newDocs[doc.id] = doc
          }
        }

        if (isMounted && Object.keys(newDocs).length > 0) {
          setFetchedDocs((prev) => ({ ...prev, ...newDocs }))
        }
      } catch (err) {
        console.error('Error fetching relational media previews:', err)
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    fetchDocuments()

    return () => {
      isMounted = false
    }
  }, [missingIds, relationTo])

  // 8. Re-fetch all documents on document save or manual refresh
  const fetchAllCurrent = useCallback(async () => {
    const allIds = rawItems
      .map((item) => (typeof item === 'string' ? item : item?.id))
      .filter((id): id is string => typeof id === 'string')

    if (allIds.length === 0 || !relationTo) return

    try {
      const results = await Promise.all(
        allIds.map(async (id) => {
          try {
            const res = await fetch(`/api/${relationTo}/${id}?depth=0`, {
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
            })
            if (res.ok) {
              const doc = await res.json()
              if (doc && doc.id) return doc
            }
          } catch {}
          return null
        })
      )

      const updated: Record<string, MediaDoc> = {}
      for (const doc of results) {
        if (doc?.id) updated[doc.id] = doc
      }

      if (Object.keys(updated).length > 0) {
        setFetchedDocs((prev) => ({ ...prev, ...updated }))
      }
    } catch {}
  }, [rawItems, relationTo])

  // Watch document updatedAt changes (triggers on document save)
  const lastUpdatedAt = docInfo?.data?.updatedAt
  useEffect(() => {
    if (!lastUpdatedAt) return
    fetchAllCurrent()
  }, [lastUpdatedAt, fetchAllCurrent])

  // Manual refresh handler
  const handleRefresh = useCallback(async () => {
    setIsLoading(true)
    try {
      await fetchAllCurrent()
    } finally {
      setIsLoading(false)
    }
  }, [fetchAllCurrent])

  // 9. Assemble the resolved documents in exact preserved order
  const validDocuments: MediaDoc[] = useMemo(() => {
    return rawItems
      .map((item) => {
        const id = typeof item === 'string' ? item : item?.id
        if (!id) return null

        // 1. Check fetchedDocs cache first
        if (fetchedDocs[id]) {
          return fetchedDocs[id]
        }

        // 2. If item already has populated url or filename
        if (typeof item === 'object' && (item.url || item.filename)) {
          return item as MediaDoc
        }

        return null
      })
      .filter(Boolean) as MediaDoc[]
  }, [rawItems, fetchedDocs])

  // If no items at all, render nothing
  if (rawItems.length === 0) {
    return null
  }

  return (
    <RelationalMediaPreviewClient
      documents={validDocuments}
      title={title}
      isLoading={isLoading}
      onRefresh={handleRefresh}
    />
  )
}

export default RelationalMediaPreview
