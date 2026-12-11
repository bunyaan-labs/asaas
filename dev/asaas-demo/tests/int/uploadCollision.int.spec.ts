import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'

let payload: Payload
const createdIds: { collection: string; id: string | number }[] = []

const validPngBuffer = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

describe('Upload Unique Filename Suffix Engine', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
  }, 60000)

  afterAll(async () => {
    for (const item of createdIds) {
      try {
        await payload.delete({
          collection: item.collection as any,
          id: item.id,
          overrideAccess: true,
        })
      } catch {}
    }
  })

  it('automatically adds incrementing unique suffix when duplicate filenames are uploaded to product-media', async () => {
    const testFilename = `auto-unique-${Date.now()}.png`

    // 1. First upload
    const doc1 = await payload.create({
      collection: 'product-media',
      data: {
        alt: 'First upload',
      },
      file: {
        data: validPngBuffer,
        mimetype: 'image/png',
        name: testFilename,
        size: validPngBuffer.length,
      },
      overrideAccess: true,
    })

    createdIds.push({ collection: 'product-media', id: doc1.id })
    expect(doc1.filename).toBe(testFilename)

    // 2. Second upload with exact same filename
    const doc2 = await payload.create({
      collection: 'product-media',
      data: {
        alt: 'Second upload duplicate name',
      },
      file: {
        data: validPngBuffer,
        mimetype: 'image/png',
        name: testFilename,
        size: validPngBuffer.length,
      },
      overrideAccess: true,
    })

    createdIds.push({ collection: 'product-media', id: doc2.id })
    const expectedFilename2 = testFilename.replace('.png', '-1.png')
    expect(doc2.filename).toBe(expectedFilename2)

    // 3. Third upload with exact same filename
    const doc3 = await payload.create({
      collection: 'product-media',
      data: {
        alt: 'Third upload duplicate name',
      },
      file: {
        data: validPngBuffer,
        mimetype: 'image/png',
        name: testFilename,
        size: validPngBuffer.length,
      },
      overrideAccess: true,
    })

    createdIds.push({ collection: 'product-media', id: doc3.id })
    const expectedFilename3 = testFilename.replace('.png', '-2.png')
    expect(doc3.filename).toBe(expectedFilename3)
  })

  it('works seamlessly on factory-created upload collections (projects-media)', async () => {
    const testFilename = `factory-unique-${Date.now()}.png`

    // 1. First upload
    const doc1 = await payload.create({
      collection: 'projects-media',
      data: {
        alt: 'Factory media first',
      },
      file: {
        data: validPngBuffer,
        mimetype: 'image/png',
        name: testFilename,
        size: validPngBuffer.length,
      },
      overrideAccess: true,
    })

    createdIds.push({ collection: 'projects-media', id: doc1.id })
    expect(doc1.filename).toBe(testFilename)

    // 2. Second upload with same filename
    const doc2 = await payload.create({
      collection: 'projects-media',
      data: {
        alt: 'Factory media second',
      },
      file: {
        data: validPngBuffer,
        mimetype: 'image/png',
        name: testFilename,
        size: validPngBuffer.length,
      },
      overrideAccess: true,
    })

    createdIds.push({ collection: 'projects-media', id: doc2.id })
    const expectedFilename2 = testFilename.replace('.png', '-1.png')
    expect(doc2.filename).toBe(expectedFilename2)
  })
})
