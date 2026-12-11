import type { CollectionBeforeValidateHook } from 'payload'

const getTitleString = (val: unknown): string | null => {
  if (typeof val === 'string') return val
  if (val && typeof val === 'object') {
    const obj = val as Record<string, unknown>
    if (typeof obj.en === 'string') return obj.en
    if (typeof obj.ar === 'string') return obj.ar
  }
  return null
}

const slugifyTitle = (input: string): string =>
  input
    .toLowerCase()
    .trim()
    .replace(/['"]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')

/**
 * Generates `data.slug` from `data.title` only when `generateSlug === true` and
 * the operation is not a partial/inline update with unchanged title and slug settings.
 */
export const generateSlugBeforeValidate: CollectionBeforeValidateHook = ({
  data,
  originalDoc,
  operation,
  context,
}) => {
  if (!data) return data
  if (context?.skipGenerateSlug || context?.inlineEdit) return data

  const d = data as Record<string, unknown>
  if (d.generateSlug !== true) return data

  if (operation === 'update' && originalDoc) {
    const orig = originalDoc as Record<string, unknown>
    const hasExistingSlug = typeof orig.slug === 'string' && orig.slug.length > 0
    const titleUnchanged = getTitleString(d.title) === getTitleString(orig.title)
    const toggleUnchanged = orig.generateSlug === true
    if (hasExistingSlug && titleUnchanged && toggleUnchanged) {
      return data
    }
  }

  const currentTitle = getTitleString(d.title)
  if (!currentTitle) return data

  const generated = slugifyTitle(currentTitle)
  if (generated) {
    d.slug = generated
  }
  return data
}
