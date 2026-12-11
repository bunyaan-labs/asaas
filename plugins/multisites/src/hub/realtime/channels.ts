export const MULTISITES_FLEET_CHANNEL = 'private-admin-multisites' as const
export const MULTISITES_PRESENCE_CHANNEL = 'presence-admin-multisites' as const

export function getMultisitesSiteChannel(siteId: string): string {
  const safeId = siteId.replace(/[^a-zA-Z0-9_-]/g, '-')
  return `private-admin-multisites-site-${safeId}`
}
