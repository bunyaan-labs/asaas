// src/lib/auth/server.ts
import { betterAuth } from 'better-auth'
import { customSession } from 'better-auth/plugins'

// 1. Initialize the server instance
export const auth: any = betterAuth({
  plugins: [
    customSession(async ({ user, session }) => {
      return {
        user: { ...user },
        session,
      }
    }),
  ],
})

// 2. Export ONLY the type for the client to use
export type AuthType = typeof auth
