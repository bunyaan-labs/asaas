export const BYTES_PER_MB = 1024 * 1024
export const DEFAULT_MAX_UPLOAD_MB = 20
export const DEFAULT_MAX_UPLOAD_BYTES = DEFAULT_MAX_UPLOAD_MB * BYTES_PER_MB
export const DEFAULT_MULTIPART_OVERHEAD_BYTES = 10 * BYTES_PER_MB
export const DEFAULT_PAYLOAD_REQUEST_SIZE_LIMIT_BYTES = 50 * BYTES_PER_MB
export const DEFAULT_NEXT_PROXY_MAX_BODY_MB = 512
export const DEFAULT_NEXT_PROXY_MAX_BODY_BYTES = DEFAULT_NEXT_PROXY_MAX_BODY_MB * BYTES_PER_MB

/**
 * Parses a positive megabyte value (e.g. "512", "20", "2.5", or "512MB") into whole bytes.
 */
export function parseUploadSizeMbToBytes(raw) {
  if (typeof raw !== 'string') return undefined
  const trimmed = raw.trim()
  if (!trimmed) return undefined

  const match = trimmed.match(/^(\d+(?:\.\d+)?)\s*(?:mb|m)?$/i)
  if (!match) return undefined

  const megabytes = Number(match[1])
  if (!Number.isFinite(megabytes) || megabytes <= 0) return undefined

  const bytes = Math.round(megabytes * BYTES_PER_MB)
  if (!Number.isSafeInteger(bytes) || bytes <= 0) return undefined

  return bytes
}

/**
 * Resolves the per-file upload size limit in bytes from `MAX_UPLOAD_FILESIZE_MB`.
 */
export function resolveMaxUploadFileSizeBytes(
  env = typeof process !== 'undefined' ? process.env : {},
  defaultBytes = DEFAULT_MAX_UPLOAD_BYTES,
) {
  return parseUploadSizeMbToBytes(env?.MAX_UPLOAD_FILESIZE_MB) ?? defaultBytes
}

/**
 * Returns a Payload `upload` config object setting both `limits.fileSize` and `requestSizeLimit`
 * (with headroom for multipart form headers, boundaries, and JSON payload fields).
 */
export function resolvePayloadUploadConfig(
  env = typeof process !== 'undefined' ? process.env : {},
  options = {},
) {
  const defaultFileSizeBytes = options.defaultFileSizeBytes ?? DEFAULT_MAX_UPLOAD_BYTES
  const overheadBytes = options.overheadBytes ?? DEFAULT_MULTIPART_OVERHEAD_BYTES
  const fallbackRequestSizeLimitBytes =
    options.fallbackRequestSizeLimitBytes ?? DEFAULT_PAYLOAD_REQUEST_SIZE_LIMIT_BYTES

  const fileSize = resolveMaxUploadFileSizeBytes(env, defaultFileSizeBytes)
  const requestSizeLimit = Math.min(
    Number.MAX_SAFE_INTEGER,
    Math.max(fallbackRequestSizeLimitBytes, fileSize + overheadBytes),
  )

  return {
    limits: {
      fileSize,
    },
    requestSizeLimit,
  }
}

/**
 * Returns Next.js `experimental.proxyClientMaxBodySize` with matching multipart headroom.
 */
export function resolveNextProxyMaxBodySizeBytes(
  env = typeof process !== 'undefined' ? process.env : {},
  options = {},
) {
  const defaultFileSizeBytes = options.defaultFileSizeBytes ?? DEFAULT_NEXT_PROXY_MAX_BODY_BYTES
  const overheadBytes = options.overheadBytes ?? DEFAULT_MULTIPART_OVERHEAD_BYTES
  const maxFileSizeBytes = resolveMaxUploadFileSizeBytes(env, defaultFileSizeBytes)

  return Math.min(Number.MAX_SAFE_INTEGER, maxFileSizeBytes + overheadBytes)
}

/**
 * Ensures Payload's `config.upload.requestSizeLimit` keeps pace with `limits.fileSize` and
 * honors `MAX_UPLOAD_FILESIZE_MB` so uploads above Payload's 50 MB request default never fail with HTTP 413.
 */
export function applyAsaasUploadDefaults(
  existingUpload,
  env = typeof process !== 'undefined' ? process.env : {},
) {
  const incoming = existingUpload && typeof existingUpload === 'object' ? existingUpload : {}
  const incomingLimits =
    incoming.limits && typeof incoming.limits === 'object' ? incoming.limits : {}

  const envMbBytes = parseUploadSizeMbToBytes(env?.MAX_UPLOAD_FILESIZE_MB)

  let effectiveFileSize = incomingLimits.fileSize
  if (typeof effectiveFileSize !== 'number' || Number.isNaN(effectiveFileSize)) {
    effectiveFileSize = envMbBytes ?? DEFAULT_MAX_UPLOAD_BYTES
  } else if (envMbBytes !== undefined && effectiveFileSize === DEFAULT_MAX_UPLOAD_BYTES) {
    effectiveFileSize = envMbBytes
  }

  let effectiveRequestSizeLimit = incoming.requestSizeLimit
  if (effectiveRequestSizeLimit === undefined) {
    if (effectiveFileSize === Infinity) {
      effectiveRequestSizeLimit = Infinity
    } else {
      const overheadLimit = Math.min(
        Number.MAX_SAFE_INTEGER,
        Math.max(0, Math.round(effectiveFileSize)) + DEFAULT_MULTIPART_OVERHEAD_BYTES,
      )
      effectiveRequestSizeLimit = Math.max(
        DEFAULT_PAYLOAD_REQUEST_SIZE_LIMIT_BYTES,
        overheadLimit,
      )
    }
  }

  return {
    ...incoming,
    limits: {
      ...incomingLimits,
      fileSize: effectiveFileSize,
    },
    requestSizeLimit: effectiveRequestSizeLimit,
  }
}
