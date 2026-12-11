// Module declaration for the @payload-config alias.
// This alias is configured in the consuming Next.js app's next.config.ts.
// It points to the app's payload.config.ts file at runtime.
// The config is exported as SanitizedConfig (after buildConfig runs) so that
// getPayload({ config }) works correctly with Payload's InitOptions.
declare module '@payload-config' {
  import type { SanitizedConfig } from 'payload'
  const config: SanitizedConfig
  export default config
}
