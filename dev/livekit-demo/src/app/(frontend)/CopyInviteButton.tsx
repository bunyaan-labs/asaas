'use client'

import React, { useState } from 'react'

export interface CopyInviteButtonProps {
  slug: string
  className?: string
  label?: string
}

/**
 * Copies the direct join URL (`/rooms/<slug>`) so developers can open a second
 * browser tab or share the conference link in one click.
 */
export function CopyInviteButton({
  slug,
  className,
  label = 'Copy Invite Link',
}: CopyInviteButtonProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    const url = `${window.location.origin}/rooms/${encodeURIComponent(slug)}`
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      window.prompt('Copy this conference invite link:', url)
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className={
        className ??
        'rounded-lg border border-border bg-card px-3 py-1.5 text-sm font-medium text-card-foreground transition hover:bg-muted'
      }
    >
      {copied ? 'Copied!' : label}
    </button>
  )
}
