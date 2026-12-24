import { createLiveKitClient } from '@bunyaan/payload-livekit/sdk'

/**
 * Shared, zero-dependency LiveKit REST client (`@bunyaan/payload-livekit/sdk`).
 *
 * This demo uses same-origin cookie authentication (no `baseUrl` or `authToken`).
 *
 * In a MOBILE APP (React Native / Expo / Flutter) or separate frontend origin,
 * pass `baseUrl` and an async `authToken` getter instead:
 *
 *   export const livekitClient = createLiveKitClient({
 *     baseUrl: 'https://your-payload-backend.com',
 *     apiBasePath: '/api/livekit',
 *     authToken: () => secureStore.getItem('payload_jwt'),
 *     authScheme: 'JWT', // or 'Bearer' when using custom `resolveUser`
 *   })
 */
export const livekitClient = createLiveKitClient({
  apiBasePath: '/api/livekit',
})
