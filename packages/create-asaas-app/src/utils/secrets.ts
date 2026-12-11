import crypto from 'node:crypto'

export interface GeneratedSecrets {
  payloadSecret: string
  betterAuthSecret: string
  cronSecret: string
  previewSecret: string
}

export function generateCryptoSecrets(): GeneratedSecrets {
  return {
    payloadSecret: crypto.randomBytes(32).toString('hex'),
    betterAuthSecret: crypto.randomBytes(32).toString('hex'),
    cronSecret: crypto.randomBytes(32).toString('hex'),
    previewSecret: crypto.randomBytes(32).toString('hex'),
  }
}

