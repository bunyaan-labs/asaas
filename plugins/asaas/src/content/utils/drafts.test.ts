import { describe, expect, it } from 'vitest'
import {
  collectionHasDrafts,
  isDraftDocument,
  PUBLISHED_OR_UNVERSIONED_WHERE,
  withPublishedWhereIfDrafts,
} from './drafts'

describe('drafts utilities', () => {
  describe('isDraftDocument', () => {
    it('returns true only when _status is "draft"', () => {
      expect(isDraftDocument({ _status: 'draft' })).toBe(true)
      expect(isDraftDocument({ _status: 'published' })).toBe(false)
      expect(isDraftDocument({ _status: null })).toBe(false)
      expect(isDraftDocument({ _status: undefined })).toBe(false)
      expect(isDraftDocument({})).toBe(false)
      expect(isDraftDocument(null)).toBe(false)
    })
  })

  describe('collectionHasDrafts', () => {
    it('detects versions.drafts on runtime payload.collections (case-insensitive) and payload.config.collections', () => {
      const runtimePayload = {
        collections: {
          courses: { config: { slug: 'courses', versions: { drafts: true } } },
          users: { config: { slug: 'users' } },
        },
      } as any

      expect(collectionHasDrafts(runtimePayload, 'courses')).toBe(true)
      expect(collectionHasDrafts(runtimePayload, 'Courses')).toBe(true)
      expect(collectionHasDrafts(runtimePayload, 'users')).toBe(false)
      expect(collectionHasDrafts(runtimePayload, 'unknown')).toBe(false)

      const configPayload = {
        config: {
          collections: [
            { slug: 'articles', versions: { drafts: { autosave: true } } },
            { slug: 'categories' },
          ],
        },
      } as any

      expect(collectionHasDrafts(configPayload, 'articles')).toBe(true)
      expect(collectionHasDrafts(configPayload, 'categories')).toBe(false)
    })
  })

  describe('withPublishedWhereIfDrafts', () => {
    const payloadWithDrafts = {
      collections: {
        courses: { config: { slug: 'courses', versions: { drafts: true } } },
        users: { config: { slug: 'users' } },
      },
    } as any

    it('adds PUBLISHED_OR_UNVERSIONED_WHERE for draft-enabled collections on live requests', () => {
      expect(withPublishedWhereIfDrafts(payloadWithDrafts, 'courses', undefined, false)).toEqual(
        PUBLISHED_OR_UNVERSIONED_WHERE,
      )

      const slugFilter = { slug: { equals: 'nextjs-101' } }
      expect(withPublishedWhereIfDrafts(payloadWithDrafts, 'courses', slugFilter, false)).toEqual({
        and: [PUBLISHED_OR_UNVERSIONED_WHERE, slugFilter],
      })
    })

    it('leaves where untouched when draft=true or collection does not enable drafts', () => {
      const slugFilter = { slug: { equals: 'nextjs-101' } }
      expect(withPublishedWhereIfDrafts(payloadWithDrafts, 'courses', slugFilter, true)).toEqual(
        slugFilter,
      )
      expect(withPublishedWhereIfDrafts(payloadWithDrafts, 'users', slugFilter, false)).toEqual(
        slugFilter,
      )
    })
  })
})
