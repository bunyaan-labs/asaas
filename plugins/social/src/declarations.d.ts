// ─── CSS Module Declarations ───────────────────────────────────────────────────

/**
 * Generic CSS module type declaration.
 * Allows TypeScript to type-check CSS module imports (*.module.css).
 * Each class name resolves to a string (the generated class).
 */
declare module '*.module.css' {
  const classes: { readonly [key: string]: string }
  export default classes
}

// ─── Payload Config Alias Declaration ─────────────────────────────────────────

declare module '@payload-config' {
  import type { SanitizedConfig } from 'payload'
  const configPromise: Promise<SanitizedConfig>
  export default configPromise
}
