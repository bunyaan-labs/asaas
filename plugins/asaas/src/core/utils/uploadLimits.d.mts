import type { Config } from 'payload'

export declare const BYTES_PER_MB: number
export declare const DEFAULT_MAX_UPLOAD_MB: number
export declare const DEFAULT_MAX_UPLOAD_BYTES: number
export declare const DEFAULT_MULTIPART_OVERHEAD_BYTES: number
export declare const DEFAULT_PAYLOAD_REQUEST_SIZE_LIMIT_BYTES: number
export declare const DEFAULT_NEXT_PROXY_MAX_BODY_MB: number
export declare const DEFAULT_NEXT_PROXY_MAX_BODY_BYTES: number

export interface UploadSizeEnv {
  MAX_UPLOAD_FILESIZE_MB?: string
  [key: string]: string | undefined
}

export interface PayloadUploadConfig {
  limits: {
    fileSize: number
  }
  requestSizeLimit: number
}

export interface ResolvePayloadUploadConfigOptions {
  defaultFileSizeBytes?: number
  overheadBytes?: number
  fallbackRequestSizeLimitBytes?: number
}

export interface ResolveNextProxyMaxBodySizeOptions {
  defaultFileSizeBytes?: number
  overheadBytes?: number
}

export declare function parseUploadSizeMbToBytes(raw: string | undefined): number | undefined

export declare function resolveMaxUploadFileSizeBytes(
  env?: UploadSizeEnv,
  defaultBytes?: number,
): number

export declare function resolvePayloadUploadConfig(
  env?: UploadSizeEnv,
  options?: ResolvePayloadUploadConfigOptions,
): PayloadUploadConfig

export declare function resolveNextProxyMaxBodySizeBytes(
  env?: UploadSizeEnv,
  options?: ResolveNextProxyMaxBodySizeOptions,
): number

export declare function applyAsaasUploadDefaults(
  existingUpload?: Config['upload'],
  env?: UploadSizeEnv,
): NonNullable<Config['upload']>
