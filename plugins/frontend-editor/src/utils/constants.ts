/**
 * Shared constants for the frontend-editor plugin.
 *
 * Z-index values sit just below the browser's theoretical maximum (2^31 - 1 = 2 147 483 647)
 * so editor controls always render on top of page content, including third-party widgets.
 */

/**
 * Z-index applied to editable control trigger buttons (pencil / camera icons)
 * and inline text editor panels.
 *
 * Also used as the numeric value for the matching Tailwind class `z-[2147483640]`.
 */
export const EDIT_BUTTON_Z_INDEX = 2_147_483_640

/**
 * Z-index applied to image-edit popovers rendered via a React portal.
 * Slightly higher than EDIT_BUTTON_Z_INDEX so the popover is always
 * in front of the button that opened it.
 *
 * Also used as the numeric value for the matching Tailwind class `z-[2147483645]`.
 */
export const POPOVER_Z_INDEX = 2_147_483_645

/** Maximum allowed length (characters) for text field updates. */
export const MAX_CONTENT_LENGTH = 100_000

/** Maximum allowed file size (bytes) for inline image uploads (10 MB). */
export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024

/** Raster image MIME types accepted by POST /api/inline-edit-image (SVG intentionally excluded). */
export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
])

/** Valid object-fit values accepted for image fit updates. */
export const ALLOWED_IMAGE_FIT_VALUES = new Set(['cover', 'contain', 'fill'])
