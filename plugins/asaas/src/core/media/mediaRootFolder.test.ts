import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CollectionConfig } from 'payload'

const { capturedS3Options } = vi.hoisted(() => ({
  capturedS3Options: [] as any[],
}))

vi.mock('@payloadcms/storage-s3', () => ({
  s3Storage: (opts: any) => {
    capturedS3Options.push(opts)
    return (config: any) => config
  },
}))

import {
  applyMediaRootToPrefix,
  applyMediaRootToStaticDir,
  getMediaRootFolder,
  MEDIA_ROOT_APPLIED_SYMBOL,
  normalizeMediaRootFolder,
  resolveDefaultS3Prefix,
  withMediaRootStaticDir,
} from './mediaRootFolder'
import { createAsaasUploadCollection } from './createAsaasUploadCollection'
import { formatMediaUrl } from '../hooks/formatMediaUrl'
import {
  createS3CollectionConfig,
  DEFAULT_S3_MEDIA_COLLECTIONS,
  getPayloadOfficialPlugins,
  getS3FileURL,
} from '../../payload-config/plugins/payloadOfficial'

const ENV_KEYS = [
  'MEDIA_ROOT_FOLDER',
  'NODE_ENV',
  'S3_BUCKET_NAME',
  'S3_ENDPOINT',
  'S3_ACCESS_KEY',
  'S3_SECRET_KEY',
  'NEXT_PUBLIC_S3_URL',
  'S3_PUBLIC_URL',
] as const

describe('MEDIA_ROOT_FOLDER media scoping', () => {
  const savedEnv: Record<string, string | undefined> = {}

  beforeEach(() => {
    capturedS3Options.length = 0
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key]
      delete process.env[key]
    }
    process.env.NODE_ENV = 'production'
  })

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (savedEnv[key] === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = savedEnv[key]
      }
    }
  })

  describe('normalizeMediaRootFolder & getMediaRootFolder', () => {
    it('returns empty string for unset, empty, or whitespace values', () => {
      expect(normalizeMediaRootFolder(undefined)).toBe('')
      expect(normalizeMediaRootFolder(null)).toBe('')
      expect(normalizeMediaRootFolder('')).toBe('')
      expect(normalizeMediaRootFolder('   ')).toBe('')
      expect(normalizeMediaRootFolder('/')).toBe('')
      expect(normalizeMediaRootFolder('///')).toBe('')
      expect(getMediaRootFolder({})).toBe('')
    })

    it('normalizes slashes, backslashes, whitespace, traversal, and control chars', () => {
      expect(normalizeMediaRootFolder('raritas')).toBe('raritas')
      expect(normalizeMediaRootFolder(' /raritas/ ')).toBe('raritas')
      expect(normalizeMediaRootFolder('apps\\raritas/')).toBe('apps/raritas')
      expect(normalizeMediaRootFolder('../secret/raritas')).toBe('secret/raritas')
      expect(normalizeMediaRootFolder('apps/./raritas/../sub\x00name')).toBe(
        'apps/raritas/subname',
      )
      expect(getMediaRootFolder({ MEDIA_ROOT_FOLDER: ' /tenants\\raritas/ ' })).toBe(
        'tenants/raritas',
      )
    })
  })

  describe('applyMediaRootToPrefix & resolveDefaultS3Prefix', () => {
    it('leaves prefixes unchanged when MEDIA_ROOT_FOLDER is unset', () => {
      expect(applyMediaRootToPrefix(undefined)).toBe('')
      expect(applyMediaRootToPrefix('page-media/')).toBe('page-media/')
      expect(applyMediaRootToPrefix('custom/path')).toBe('custom/path')
      expect(resolveDefaultS3Prefix('page-media', { nodeEnv: 'production' })).toBe('page-media/')
      expect(resolveDefaultS3Prefix('page-media', { nodeEnv: 'development' })).toBe(
        'dev/page-media/',
      )
    })

    it('prepends MEDIA_ROOT_FOLDER idempotently and preserves trailing slash', () => {
      process.env.MEDIA_ROOT_FOLDER = 'raritas'

      expect(resolveDefaultS3Prefix('page-media', { nodeEnv: 'production' })).toBe(
        'raritas/page-media/',
      )
      expect(resolveDefaultS3Prefix('page-media', { nodeEnv: 'development' })).toBe(
        'raritas/dev/page-media/',
      )
      expect(applyMediaRootToPrefix('custom/folder')).toBe('raritas/custom/folder')
      expect(applyMediaRootToPrefix('custom/folder/')).toBe('raritas/custom/folder/')
      expect(applyMediaRootToPrefix('')).toBe('raritas')
      expect(applyMediaRootToPrefix('/')).toBe('raritas/')

      // Idempotent — calling twice must not duplicate raritas/
      const once = applyMediaRootToPrefix('page-media/')
      expect(once).toBe('raritas/page-media/')
      expect(applyMediaRootToPrefix(once)).toBe('raritas/page-media/')
      expect(applyMediaRootToPrefix('raritas')).toBe('raritas')
      expect(applyMediaRootToPrefix('raritas/')).toBe('raritas/')
    })

    it('supports nested MEDIA_ROOT_FOLDER values', () => {
      process.env.MEDIA_ROOT_FOLDER = 'apps/raritas'
      expect(resolveDefaultS3Prefix('product-media', { nodeEnv: 'production' })).toBe(
        'apps/raritas/product-media/',
      )
      expect(applyMediaRootToPrefix('apps/raritas/product-media/')).toBe(
        'apps/raritas/product-media/',
      )
    })
  })

  describe('applyMediaRootToStaticDir & withMediaRootStaticDir', () => {
    it('returns staticDir and collection untouched when MEDIA_ROOT_FOLDER is unset', () => {
      expect(applyMediaRootToStaticDir('/app/public/media', 'page-media')).toBe(
        '/app/public/media',
      )
      expect(applyMediaRootToStaticDir(undefined, 'page-media')).toBeUndefined()

      const col: CollectionConfig = {
        slug: 'page-media',
        fields: [],
        upload: { staticDir: '/app/public/media' },
      }
      expect(withMediaRootStaticDir(col)).toBe(col)
    })

    it('scopes POSIX, Windows, relative, and undefined staticDir paths under MEDIA_ROOT_FOLDER', () => {
      process.env.MEDIA_ROOT_FOLDER = 'raritas'

      expect(applyMediaRootToStaticDir('/app/public/media', 'page-media')).toBe(
        '/app/public/media/raritas',
      )
      expect(applyMediaRootToStaticDir('C:\\app\\public\\media', 'page-media')).toBe(
        'C:\\app\\public\\media\\raritas',
      )
      expect(applyMediaRootToStaticDir('/app/public/media/products', 'product-media')).toBe(
        '/app/public/media/raritas/products',
      )
      expect(applyMediaRootToStaticDir('/app/public/badge-media', 'badge-media')).toBe(
        '/app/public/badge-media/raritas',
      )
      expect(applyMediaRootToStaticDir('media/projects-media', 'projects-media')).toBe(
        'media/raritas/projects-media',
      )
      expect(applyMediaRootToStaticDir('public/media', 'page-media')).toBe('public/media/raritas')
      expect(applyMediaRootToStaticDir(undefined, 'docs-media')).toBe('raritas/docs-media')

      process.env.MEDIA_ROOT_FOLDER = 'tenants/raritas'
      expect(applyMediaRootToStaticDir('/app/public/media', 'page-media')).toBe(
        '/app/public/media/tenants/raritas',
      )
    })

    it('is idempotent even when MEDIA_ROOT_FOLDER equals "media"', () => {
      process.env.MEDIA_ROOT_FOLDER = 'media'

      const col: CollectionConfig = {
        slug: 'page-media',
        fields: [],
        upload: { staticDir: '/app/public/media' },
      }

      const once = withMediaRootStaticDir(col)
      expect((once.upload as any).staticDir).toBe('/app/public/media/media')
      expect((once.upload as any)[MEDIA_ROOT_APPLIED_SYMBOL]).toBe('media')

      const twice = withMediaRootStaticDir(once)
      expect(twice).toBe(once)
      expect((twice.upload as any).staticDir).toBe('/app/public/media/media')
    })

    it('handles upload: true collections without staticDir', () => {
      process.env.MEDIA_ROOT_FOLDER = 'raritas'

      const col: CollectionConfig = {
        slug: 'docs-media',
        fields: [],
        upload: true,
      }

      const scoped = withMediaRootStaticDir(col)
      expect((scoped.upload as any).staticDir).toBe('raritas/docs-media')
    })
  })

  describe('S3 storage config, getS3FileURL, and getPayloadOfficialPlugins', () => {
    it('keeps standard S3 prefixes and URLs when MEDIA_ROOT_FOLDER is unset', () => {
      process.env.NEXT_PUBLIC_S3_URL = 'https://cdn.example.com'

      const cfg = createS3CollectionConfig('page-media')
      expect(cfg.prefix).toBe('page-media/')
      expect(getS3FileURL('page-media', { filename: 'hero.jpg', prefix: 'page-media/' })).toBe(
        'https://cdn.example.com/page-media/hero.jpg',
      )
    })

    it('scopes all S3 collection configs and overrides under MEDIA_ROOT_FOLDER without duplication', () => {
      process.env.MEDIA_ROOT_FOLDER = 'raritas'
      process.env.S3_BUCKET_NAME = 'shared-bucket'
      process.env.S3_ENDPOINT = 'https://example.r2.cloudflarestorage.com'
      process.env.S3_ACCESS_KEY = 'key'
      process.env.S3_SECRET_KEY = 'secret'
      process.env.NEXT_PUBLIC_S3_URL = 'https://cdn.example.com/'

      expect(getS3FileURL('page-media', { filename: 'hero.jpg', prefix: 'page-media/' })).toBe(
        'https://cdn.example.com/raritas/page-media/hero.jpg',
      )
      expect(
        getS3FileURL('page-media', { filename: 'hero.jpg', prefix: 'raritas/page-media/' }),
      ).toBe('https://cdn.example.com/raritas/page-media/hero.jpg')

      getPayloadOfficialPlugins(
        {
          redirects: false,
          nestedDocs: false,
          seo: false,
          formBuilder: false,
          search: false,
          stripe: false,
          ecommerce: false,
          importExport: false,
          sentry: false,
          mcp: false,
          s3Storage: {
            collections: {
              'shorthand-media': true,
              'custom-prefix-media': { prefix: 'custom/' },
              'already-prefixed': { prefix: 'raritas/already/' },
            },
            extraCollections: ['extra-array-media'],
          },
        },
        {
          uploadCollections: ['context-upload-media'],
        },
      )

      expect(capturedS3Options).toHaveLength(1)
      const s3Opts = capturedS3Options[0]
      expect(s3Opts.enabled).toBe(true)
      expect(s3Opts.bucket).toBe('shared-bucket')

      for (const slug of DEFAULT_S3_MEDIA_COLLECTIONS) {
        expect(s3Opts.collections[slug].prefix).toBe(`raritas/${slug}/`)
      }
      expect(s3Opts.collections['context-upload-media'].prefix).toBe(
        'raritas/context-upload-media/',
      )
      expect(s3Opts.collections['extra-array-media'].prefix).toBe('raritas/extra-array-media/')
      expect(s3Opts.collections['shorthand-media'].prefix).toBe('raritas/')
      expect(s3Opts.collections['custom-prefix-media'].prefix).toBe('raritas/custom/')
      expect(s3Opts.collections['already-prefixed'].prefix).toBe('raritas/already/')
    })

    it('applies MEDIA_ROOT_FOLDER to extraCollections object entries and function overrides', () => {
      process.env.MEDIA_ROOT_FOLDER = 'raritas'

      getPayloadOfficialPlugins({
        redirects: false,
        nestedDocs: false,
        seo: false,
        formBuilder: false,
        search: false,
        stripe: false,
        ecommerce: false,
        importExport: false,
        sentry: false,
        mcp: false,
        s3Storage: (defaults) => ({
          ...defaults,
          collections: {
            ...defaults.collections,
            'fn-media': { prefix: 'fn-custom/' },
          },
        }),
      })

      getPayloadOfficialPlugins({
        redirects: false,
        nestedDocs: false,
        seo: false,
        formBuilder: false,
        search: false,
        stripe: false,
        ecommerce: false,
        importExport: false,
        sentry: false,
        mcp: false,
        s3Storage: {
          extraCollections: {
            'obj-extra-media': { prefix: 'obj-custom/' },
          },
        },
      })

      expect(capturedS3Options[0].collections['fn-media'].prefix).toBe('raritas/fn-custom/')
      expect(capturedS3Options[1].collections['obj-extra-media'].prefix).toBe(
        'raritas/obj-custom/',
      )
    })
  })

  describe('createAsaasUploadCollection & formatMediaUrl', () => {
    it('scopes staticDir for local mode and returns /api URL from formatMediaUrl', () => {
      process.env.MEDIA_ROOT_FOLDER = 'raritas'

      const col = createAsaasUploadCollection({ slug: 'projects-media' })
      expect((col.upload as any).staticDir).toBe('media/raritas/projects-media')

      const result = formatMediaUrl({
        doc: { filename: 'photo.png', url: '/api/projects-media/file/photo.png' },
        collection: { slug: 'projects-media' },
      } as any)

      expect(result.url).toBe('/api/projects-media/file/photo.png')
    })

    it('prefixes relative and fallback URLs (including sizes) in S3 public URL mode', () => {
      process.env.MEDIA_ROOT_FOLDER = 'raritas'
      process.env.S3_BUCKET_NAME = 'shared-bucket'
      process.env.S3_ENDPOINT = 'https://example.r2.cloudflarestorage.com'
      process.env.S3_ACCESS_KEY = 'key'
      process.env.S3_SECRET_KEY = 'secret'
      process.env.NEXT_PUBLIC_S3_URL = 'https://cdn.example.com'

      const result = formatMediaUrl({
        doc: {
          filename: 'hero.png',
          prefix: 'page-media/',
          url: '/api/page-media/file/hero.png',
          sizes: {
            thumbnail: {
              filename: 'hero-thumb.png',
              url: '/page-media/hero-thumb.png',
            },
            full: {
              filename: 'hero-full.png',
              url: 'https://cdn.example.com/raritas/page-media/hero-full.png',
            },
          },
        },
        collection: { slug: 'page-media' },
      } as any)

      expect(result.url).toBe('https://cdn.example.com/raritas/page-media/hero.png')
      expect(result.sizes.thumbnail.url).toBe(
        'https://cdn.example.com/raritas/page-media/hero-thumb.png',
      )
      expect(result.sizes.full.url).toBe(
        'https://cdn.example.com/raritas/page-media/hero-full.png',
      )
    })

    it('leaves S3 public URLs unchanged when MEDIA_ROOT_FOLDER is unset', () => {
      process.env.S3_BUCKET_NAME = 'shared-bucket'
      process.env.S3_ENDPOINT = 'https://example.r2.cloudflarestorage.com'
      process.env.S3_ACCESS_KEY = 'key'
      process.env.S3_SECRET_KEY = 'secret'
      process.env.NEXT_PUBLIC_S3_URL = 'https://cdn.example.com'

      const result = formatMediaUrl({
        doc: {
          filename: 'hero.png',
          prefix: 'page-media/',
          url: '/api/page-media/file/hero.png',
        },
        collection: { slug: 'page-media' },
      } as any)

      expect(result.url).toBe('https://cdn.example.com/page-media/hero.png')
    })
  })
})
