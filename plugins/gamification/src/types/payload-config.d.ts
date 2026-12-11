declare module '@payload-config' {
  import type { SanitizedConfig } from 'payload'
  const configPromise: Promise<SanitizedConfig>
  export default configPromise
}
