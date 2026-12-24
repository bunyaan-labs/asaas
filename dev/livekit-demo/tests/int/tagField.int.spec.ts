import { describe, it, expect } from 'vitest'
import {
  tagField,
  Tags,
  createTagsCollection,
  createTagsFields,
  sanitizeTag,
  tagToSlug,
  DEFAULT_MAX_TAG_LENGTH,
} from '@bunyaan/payload-categorization'
import { tagField as asaasTagField } from '@bunyaan/asaas/fields'

describe('Tags Collection & TagField Feature', () => {
  describe('Sanitization & Slug Generation', () => {
    it('sanitizes tags by trimming, collapsing spaces, and stripping HTML and control characters', () => {
      expect(sanitizeTag('   hello    world   ')).toBe('hello world')
      expect(sanitizeTag('<b>Next.js</b> <script>alert(1)</script>')).toBe('Next.js')
      expect(sanitizeTag('tag\u0000with\u001Fcontrol')).toBe('tagwithcontrol')
      expect(sanitizeTag('')).toBe('')
      expect(sanitizeTag(null)).toBe('')
      expect(sanitizeTag(undefined)).toBe('')
    })

    it('generates clean Unicode-aware slugs for multilingual tags (EN / AR)', () => {
      expect(tagToSlug('React Native')).toBe('react-native')
      expect(tagToSlug('  Vue.js 3  ')).toBe('vue-js-3')
      expect(tagToSlug('تقنية المعلومات')).toBe('تقنية-المعلومات')
      expect(tagToSlug('برمجة & تصميم')).toBe('برمجة-تصميم')
      expect(tagToSlug('---leading-trailing---')).toBe('leading-trailing')
    })
  })

  describe('Tags Collection Schema', () => {
    it('creates Tags collection with slug "tags" and required fields', () => {
      const collection = createTagsCollection()
      expect(collection.slug).toBe('tags')
      expect(collection.admin?.useAsTitle).toBe('tag')

      const fieldNames = collection.fields.map((f: any) => f.name).filter(Boolean)
      expect(fieldNames).toContain('tag')
      expect(fieldNames).toContain('label')
      expect(fieldNames).toContain('slug')
      expect(fieldNames).toContain('color')
      expect(fieldNames).toContain('description')
      expect(fieldNames).toContain('usageCount')
    })

    it('enforces size limit and validation on tag text', () => {
      const fields = createTagsFields({ maxTagLength: 30 })
      const tagFieldDef: any = fields.find((f: any) => f.name === 'tag')
      expect(tagFieldDef).toBeDefined()
      expect(tagFieldDef.maxLength).toBe(30)
      expect(tagFieldDef.required).toBe(true)
      expect(tagFieldDef.unique).toBe(true)

      // Test validation function
      const validator = tagFieldDef.validate
      expect(validator('Valid Tag')).toBe(true)
      expect(validator('')).toContain('at least 1')
      expect(validator('a'.repeat(31))).toContain('at most 30')
    })

    it('sanitizes input in beforeValidate hook', () => {
      const fields = createTagsFields()
      const tagFieldDef: any = fields.find((f: any) => f.name === 'tag')
      const beforeValidateHook = tagFieldDef.hooks?.beforeValidate?.[0]
      expect(beforeValidateHook).toBeDefined()

      const result = beforeValidateHook({ value: '  <b>Clean Tag</b>  ', data: {} })
      expect(result).toBe('Clean Tag')
    })
  })

  describe('TagField Generator', () => {
    it('creates a JSON field configured with TagField Admin component and validation', () => {
      const field: any = tagField({ name: 'tags', label: 'Tags' })
      expect(field.name).toBe('tags')
      expect(field.type).toBe('json')
      expect(field.admin.components.Field.path).toBe(
        '@bunyaan/payload-categorization/admin/TagField#TagField',
      )

      // Test validation
      expect(field.validate([])).toBe(true)
      const reqField: any = tagField({ name: 'tags', required: true })
      expect(reqField.validate([])).toBe('At least one tag is required')

      const maxField: any = tagField({ name: 'tags', maxTags: 2 })
      expect(maxField.validate([{ tag: '1' }, { tag: '2' }, { tag: '3' }])).toBe(
        'Cannot exceed 2 tags',
      )

      // Test beforeValidate hook normalizer
      const normalizer = field.hooks.beforeValidate[0]
      const normalized = normalizer({
        value: [
          { tag: 'tag-1', label: 'First' },
          { tagId: 'tag-2', label: 'Second' },
          { tag: { id: 'tag-3', tag: 'Third' } },
        ],
      })
      expect(normalized).toHaveLength(3)
      expect(normalized[0]).toEqual({ id: 'tag-1', tag: 'tag-1', tagId: 'tag-1', label: 'First' })
      expect(normalized[1]).toEqual({ id: 'tag-2', tag: 'tag-2', tagId: 'tag-2', label: 'Second' })
      expect(normalized[2]).toEqual({ id: 'tag-3', tag: 'tag-3', tagId: 'tag-3', label: 'Third' })
    })

    it('is re-exported and accessible through @bunyaan/asaas/fields', () => {
      expect(typeof asaasTagField).toBe('function')
      const field: any = asaasTagField({ name: 'customTags' })
      expect(field.name).toBe('customTags')
      expect(field.type).toBe('json')
    })
  })
})
