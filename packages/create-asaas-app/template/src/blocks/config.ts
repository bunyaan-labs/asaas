import type { Block } from 'payload'

/**
 * Custom Payload CMS block schemas registered into `asaasPlugin({ extraBlocks: customBlocks })`
 * inside `src/payload.config.ts`.
 *
 * Author schemas with `defineBlock()` and `commonBlockFields` from `@bunyaan/asaas/sdk/schema`
 * and keep this file strictly server/schema-only (zero `'use client'` or React UI imports).
 */
export const customBlocks: Block[] = []
