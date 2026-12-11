import { describe, expect, it } from 'vitest'
import {
  BYTES_PER_MB,
  DEFAULT_MAX_UPLOAD_BYTES,
  DEFAULT_MULTIPART_OVERHEAD_BYTES,
  DEFAULT_NEXT_PROXY_MAX_BODY_BYTES,
  DEFAULT_PAYLOAD_REQUEST_SIZE_LIMIT_BYTES,
  applyAsaasUploadDefaults,
  parseUploadSizeMbToBytes,
  resolveMaxUploadFileSizeBytes,
  resolveNextProxyMaxBodySizeBytes,
  resolvePayloadUploadConfig,
} from './uploadLimits.mjs'

describe('parseUploadSizeMbToBytes', () => {
  it('parses integer, decimal, and MB-suffixed megabyte values into whole bytes', () => {
    expect(parseUploadSizeMbToBytes('512')).toBe(512 * BYTES_PER_MB)
    expect(parseUploadSizeMbToBytes(' 20 ')).toBe(20 * BYTES_PER_MB)
    expect(parseUploadSizeMbToBytes('2.5')).toBe(Math.round(2.5 * BYTES_PER_MB))
    expect(parseUploadSizeMbToBytes('512MB')).toBe(512 * BYTES_PER_MB)
    expect(parseUploadSizeMbToBytes('100m')).toBe(100 * BYTES_PER_MB)
  })

  it('rejects empty, zero, negative, non-MB units, non-numeric, or unsafe values', () => {
    expect(parseUploadSizeMbToBytes(undefined)).toBeUndefined()
    expect(parseUploadSizeMbToBytes('')).toBeUndefined()
    expect(parseUploadSizeMbToBytes('0')).toBeUndefined()
    expect(parseUploadSizeMbToBytes('-10')).toBeUndefined()
    expect(parseUploadSizeMbToBytes('abc')).toBeUndefined()
    expect(parseUploadSizeMbToBytes('512KB')).toBeUndefined()
    expect(parseUploadSizeMbToBytes('999999999999999')).toBeUndefined()
  })
})

describe('resolveMaxUploadFileSizeBytes', () => {
  it('reads MAX_UPLOAD_FILESIZE_MB in megabytes and defaults to 20 MB', () => {
    expect(
      resolveMaxUploadFileSizeBytes({
        MAX_UPLOAD_FILESIZE_MB: '250',
      }),
    ).toBe(250 * BYTES_PER_MB)

    expect(resolveMaxUploadFileSizeBytes({})).toBe(DEFAULT_MAX_UPLOAD_BYTES)
  })
})

describe('resolvePayloadUploadConfig & resolveNextProxyMaxBodySizeBytes', () => {
  it('scales requestSizeLimit and proxyClientMaxBodySize above 50 MB when MAX_UPLOAD_FILESIZE_MB=512', () => {
    const env = { MAX_UPLOAD_FILESIZE_MB: '512' }
    const payloadUpload = resolvePayloadUploadConfig(env)
    const proxyLimit = resolveNextProxyMaxBodySizeBytes(env)

    expect(payloadUpload.limits.fileSize).toBe(512 * BYTES_PER_MB)
    expect(payloadUpload.requestSizeLimit).toBe(512 * BYTES_PER_MB + DEFAULT_MULTIPART_OVERHEAD_BYTES)
    expect(Number.isSafeInteger(payloadUpload.requestSizeLimit)).toBe(true)
    expect(proxyLimit).toBe(payloadUpload.requestSizeLimit)
  })

  it('adds multipart overhead even at 50 MB so near-limit uploads do not trigger 413', () => {
    const payloadUpload = resolvePayloadUploadConfig({ MAX_UPLOAD_FILESIZE_MB: '50' })
    expect(payloadUpload.limits.fileSize).toBe(50 * BYTES_PER_MB)
    expect(payloadUpload.requestSizeLimit).toBe(50 * BYTES_PER_MB + DEFAULT_MULTIPART_OVERHEAD_BYTES)
  })

  it('keeps Payload default 50 MB request cap when using 20 MB default', () => {
    const payloadUpload = resolvePayloadUploadConfig({})
    expect(payloadUpload.limits.fileSize).toBe(DEFAULT_MAX_UPLOAD_BYTES)
    expect(payloadUpload.requestSizeLimit).toBe(DEFAULT_PAYLOAD_REQUEST_SIZE_LIMIT_BYTES)

    expect(resolveNextProxyMaxBodySizeBytes({})).toBe(
      DEFAULT_NEXT_PROXY_MAX_BODY_BYTES + DEFAULT_MULTIPART_OVERHEAD_BYTES,
    )
  })
})

describe('applyAsaasUploadDefaults', () => {
  it('fills in missing requestSizeLimit when host app only set limits.fileSize > 50 MB', () => {
    const result = applyAsaasUploadDefaults(
      {
        limits: {
          fileSize: 512 * BYTES_PER_MB,
        },
      },
      {},
    )

    expect(result.limits?.fileSize).toBe(512 * BYTES_PER_MB)
    expect(result.requestSizeLimit).toBe(512 * BYTES_PER_MB + DEFAULT_MULTIPART_OVERHEAD_BYTES)
  })

  it('applies MAX_UPLOAD_FILESIZE_MB when host config uses default 20 MB', () => {
    const result = applyAsaasUploadDefaults(
      {
        limits: {
          fileSize: DEFAULT_MAX_UPLOAD_BYTES,
        },
      },
      { MAX_UPLOAD_FILESIZE_MB: '150' },
    )

    expect(result.limits?.fileSize).toBe(150 * BYTES_PER_MB)
    expect(result.requestSizeLimit).toBe(150 * BYTES_PER_MB + DEFAULT_MULTIPART_OVERHEAD_BYTES)
  })

  it('preserves explicit custom requestSizeLimit values including Infinity', () => {
    const result = applyAsaasUploadDefaults(
      {
        limits: { fileSize: 512 * BYTES_PER_MB },
        requestSizeLimit: Infinity,
      },
      { MAX_UPLOAD_FILESIZE_MB: '512' },
    )

    expect(result.requestSizeLimit).toBe(Infinity)
  })
})
