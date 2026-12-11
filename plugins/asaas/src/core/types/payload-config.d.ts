import type { SanitizedConfig } from 'payload'

declare module '@payload-config' {
  const configPromise: Promise<SanitizedConfig>
  export default configPromise
}
