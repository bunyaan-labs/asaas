import { BeforeSync, DocToSync } from '@payloadcms/plugin-search/types'

function toPlainText(val: any, targetLocale?: string): string {
  if (!val) return ''
  if (typeof val === 'string') return val
  if (typeof val === 'number') return String(val)
  if (typeof val === 'object') {
    if (targetLocale && typeof val[targetLocale] === 'string' && val[targetLocale].trim()) {
      return val[targetLocale].trim()
    }
    return val.ar || val.en || Object.values(val)[0] || ''
  }
  return ''
}

export const asaasBeforeSyncWithSearch: BeforeSync = async ({ req, originalDoc, searchDoc }) => {
  const {
    doc: { relationTo: collection },
  } = searchDoc

  const { slug, id, categories, title, meta, name, shortDescription, description, image, gallery } = originalDoc || {}
  const targetLocale = (req as any)?.locale

  const titleStr = toPlainText(title, targetLocale) || toPlainText(name, targetLocale) || toPlainText(searchDoc.title, targetLocale) || 'Untitled'
  const metaTitleStr = toPlainText(meta?.title, targetLocale) || titleStr
  const metaDescStr =
    toPlainText(meta?.description, targetLocale) ||
    toPlainText(shortDescription, targetLocale) ||
    toPlainText(description, targetLocale)
  const metaImage =
    meta?.image?.id ||
    meta?.image ||
    image?.id ||
    image ||
    gallery?.[0]?.image?.id ||
    gallery?.[0]?.image ||
    undefined
  const slugStr = typeof slug === 'string' ? slug : ''

  const modifiedDoc: DocToSync = {
    ...searchDoc,
    title: titleStr,
    slug: slugStr,
    meta: {
      title: metaTitleStr,
      image: metaImage,
      description: metaDescStr,
    },
    categories: [],
  }

  if (categories && Array.isArray(categories) && categories.length > 0) {
    const populatedCategories: { id: string | number; title: string }[] = []
    for (const category of categories) {
      if (!category) {
        continue
      }

      if (typeof category === 'object') {
        populatedCategories.push({
          id: category.id,
          title: toPlainText(category.title),
        })
        continue
      }

      const doc = await req.payload.findByID({
        collection: 'categories',
        id: category,
        disableErrors: true,
        depth: 0,
        select: { title: true },
        req,
      })

      if (doc !== null) {
        populatedCategories.push({
          id: doc.id,
          title: toPlainText(doc.title),
        })
      } else {
        console.error(
          `Failed. Category not found when syncing collection '${collection}' with id: '${id}' to search.`,
        )
      }
    }

    modifiedDoc.categories = populatedCategories.map((each) => ({
      relationTo: 'categories',
      categoryID: String(each.id),
      title: each.title,
    }))
  }

  return modifiedDoc
}
