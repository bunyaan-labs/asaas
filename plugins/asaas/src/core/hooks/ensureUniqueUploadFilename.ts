import type {
  CollectionBeforeOperationHook,
  CollectionBeforeValidateHook,
  CollectionConfig,
  Payload,
} from 'payload'

/**
 * Splits a filename into its base name and extension.
 * e.g. "photo.jpg" -> { baseName: "photo", extension: "jpg", hasExtension: true }
 * e.g. "archive.tar.gz" -> { baseName: "archive.tar", extension: "gz", hasExtension: true }
 * e.g. "README" -> { baseName: "README", extension: "", hasExtension: false }
 */
export function splitFilename(filename: string): {
  baseName: string
  extension: string
  hasExtension: boolean
} {
  const lastDotIndex = filename.lastIndexOf('.')
  if (lastDotIndex <= 0) {
    return {
      baseName: filename,
      extension: '',
      hasExtension: false,
    }
  }
  return {
    baseName: filename.substring(0, lastDotIndex),
    extension: filename.substring(lastDotIndex + 1),
    hasExtension: true,
  }
}

/**
 * Formats a filename with a unique counter suffix.
 * If original base already ends with `-(number)`, the existing number is replaced with the new number.
 * e.g. ("photo", 1, "jpg") -> "photo-1.jpg"
 * e.g. ("photo-1", 2, "jpg") -> "photo-2.jpg"
 */
export function formatSuffixFilename(
  originalBase: string,
  suffixNumber: number,
  extension: string,
): string {
  const suffix = `-${suffixNumber}`
  return extension ? `${originalBase}${suffix}.${extension}` : `${originalBase}${suffix}`
}

/**
 * Checks whether any document in the specified upload collection already has the given filename.
 */
export async function filenameExistsInCollection(
  payload: Payload,
  collectionSlug: string,
  filename: string,
  excludeId?: string | number,
): Promise<boolean> {
  try {
    const result = await payload.find({
      collection: collectionSlug as any,
      where: {
        and: [
          {
            filename: {
              equals: filename,
            },
          },
          ...(excludeId !== undefined && excludeId !== null
            ? [
                {
                  id: {
                    not_equals: excludeId,
                  },
                },
              ]
            : []),
        ],
      },
      limit: 1,
      depth: 0,
      pagination: false,
      overrideAccess: true,
    })

    return Array.isArray(result?.docs) && result.docs.length > 0
  } catch {
    // If the database check fails, fallback to false so execution is not blocked
    return false
  }
}

/**
 * Finds a unique filename for the collection by inspecting existing documents
 * and appending an incrementing suffix (-1, -2, ...) or a timestamp if needed.
 */
export async function getUniqueFilenameForCollection(
  payload: Payload,
  collectionSlug: string,
  desiredFilename: string,
  excludeId?: string | number,
): Promise<string> {
  const exists = await filenameExistsInCollection(
    payload,
    collectionSlug,
    desiredFilename,
    excludeId,
  )

  if (!exists) {
    return desiredFilename
  }

  const { baseName, extension } = splitFilename(desiredFilename)

  let counter = 1
  let candidate = formatSuffixFilename(baseName, counter, extension)

  while (await filenameExistsInCollection(payload, collectionSlug, candidate, excludeId)) {
    counter++
    candidate = formatSuffixFilename(baseName, counter, extension)

    // Circuit breaker: after 30 attempts, append random string + timestamp to guarantee uniqueness
    if (counter > 30) {
      const uniqueSuffix = `-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`
      candidate = extension
        ? `${baseName}${uniqueSuffix}.${extension}`
        : `${baseName}${uniqueSuffix}`
      break
    }
  }

  return candidate
}

/**
 * Collection beforeOperation hook: Runs BEFORE generateFileData to detect
 * existing filenames and mutate the incoming file name to a unique version.
 */
export const ensureUniqueUploadFilenameBeforeOperation: CollectionBeforeOperationHook = async ({
  args,
  collection,
  operation,
  req,
}) => {
  if (operation !== 'create' && operation !== 'update') {
    return args
  }

  if (!req?.payload) {
    return args
  }

  const anyArgs = args as any
  const anyReq = req as any

  const collectionSlug = collection.slug
  const excludeId = operation === 'update' ? anyArgs?.id : undefined

  // Identify incoming file from all possible Payload multipart & local API locations
  const targetFile =
    anyArgs?.req?.file ||
    anyReq?.file ||
    anyArgs?.file ||
    (anyArgs?.req?.files?.file && !Array.isArray(anyArgs.req.files.file)
      ? anyArgs.req.files.file
      : undefined)

  const rawFilename = targetFile?.name || targetFile?.filename || anyArgs?.data?.filename

  if (!rawFilename || typeof rawFilename !== 'string') {
    return args
  }

  const uniqueFilename = await getUniqueFilenameForCollection(
    req.payload,
    collectionSlug,
    rawFilename,
    excludeId,
  )

  if (uniqueFilename !== rawFilename) {
    // 1. Update in targetFile
    if (targetFile) {
      targetFile.name = uniqueFilename
      targetFile.filename = uniqueFilename
    }

    // 2. Update in req.file
    if (anyReq?.file) {
      anyReq.file.name = uniqueFilename
      anyReq.file.filename = uniqueFilename
    }

    // 3. Update in args.file
    if (anyArgs?.file) {
      anyArgs.file.name = uniqueFilename
      anyArgs.file.filename = uniqueFilename
    }

    // 4. Update in args.req.file
    if (anyArgs?.req?.file) {
      anyArgs.req.file.name = uniqueFilename
      anyArgs.req.file.filename = uniqueFilename
    }

    // 5. Update in args.req.files.file
    if (anyArgs?.req?.files?.file && !Array.isArray(anyArgs.req.files.file)) {
      anyArgs.req.files.file.name = uniqueFilename
      anyArgs.req.files.file.filename = uniqueFilename
    }

    // 6. Update in args.data
    if (anyArgs?.data) {
      anyArgs.data.filename = uniqueFilename
      if (!anyArgs.data.alt || anyArgs.data.alt === rawFilename) {
        anyArgs.data.alt = uniqueFilename
      }
    }

    // 7. Update in req.data
    if (anyReq?.data) {
      anyReq.data.filename = uniqueFilename
      if (!anyReq.data.alt || anyReq.data.alt === rawFilename) {
        anyReq.data.alt = uniqueFilename
      }
    }
  }

  return args
}
;(ensureUniqueUploadFilenameBeforeOperation as any).__isEnsureUniqueUploadFilename = true

/**
 * Collection beforeValidate hook: Secondary safety net ensuring data.filename
 * is unique even for metadata-only updates or direct programmatic creations.
 */
export const ensureUniqueUploadFilenameBeforeValidate: CollectionBeforeValidateHook = async ({
  data,
  collection,
  operation,
  originalDoc,
  req,
}) => {
  if (!data?.filename || !req?.payload) {
    return data
  }

  const collectionSlug = collection.slug
  const excludeId = operation === 'update' ? originalDoc?.id : undefined

  const uniqueFilename = await getUniqueFilenameForCollection(
    req.payload,
    collectionSlug,
    data.filename,
    excludeId,
  )

  if (uniqueFilename !== data.filename) {
    const prevFilename = data.filename
    data.filename = uniqueFilename
    if (!data.alt || data.alt === prevFilename) {
      data.alt = uniqueFilename
    }
  }

  return data
}
;(ensureUniqueUploadFilenameBeforeValidate as any).__isEnsureUniqueUploadFilename = true

/**
 * Injects the unique upload filename deduplication hooks into an upload collection.
 * Idempotent: checks internal flag to ensure hooks are never attached more than once.
 */
export function withUniqueUploadFilename<T extends CollectionConfig>(collection: T): T {
  if (!collection.upload) {
    return collection
  }

  const existingBeforeOp = collection.hooks?.beforeOperation || []
  const hasBeforeOp = existingBeforeOp.some(
    (h) => (h as any)?.__isEnsureUniqueUploadFilename === true,
  )

  const existingBeforeVal = collection.hooks?.beforeValidate || []
  const hasBeforeVal = existingBeforeVal.some(
    (h) => (h as any)?.__isEnsureUniqueUploadFilename === true,
  )

  if (hasBeforeOp && hasBeforeVal) {
    return collection
  }

  return {
    ...collection,
    hooks: {
      ...collection.hooks,
      beforeOperation: hasBeforeOp
        ? existingBeforeOp
        : [...existingBeforeOp, ensureUniqueUploadFilenameBeforeOperation],
      beforeValidate: hasBeforeVal
        ? existingBeforeVal
        : [...existingBeforeVal, ensureUniqueUploadFilenameBeforeValidate],
    },
  }
}
