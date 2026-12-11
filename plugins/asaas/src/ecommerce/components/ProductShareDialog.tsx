'use client'

import React, { useEffect, useState } from 'react'
import {
  Dialog as DialogIcon,
  DialogContent as DialogContentIcon,
  DialogHeader as DialogHeaderIcon,
  DialogTitle as DialogTitleIcon,
  DialogDescription as DialogDescriptionIcon,
  DialogTrigger as DialogTriggerIcon,
  } from '@/ui'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { cn, getClientSideURL } from '@/core'
import { Share2 as Share2Icon,
  Copy as CopyIcon,
  Check as CheckIcon,
  Mail as MailIcon,
} from 'lucide-react'
import { FaWhatsapp, FaXTwitter, FaFacebook, FaLinkedin, FaTelegram } from 'react-icons/fa6'

export interface ProductShareDialogProps {
  productId: string | number
  title: string
  url: string
  className?: string
}

const LOCALHOST_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0'])

/**
 * Resolves a share URL to an absolute URL using the active browser origin when
 * the provided URL is relative or carries a stale build-time localhost origin
 * while running on a non-localhost host.
 */
export function resolveShareUrl(rawUrl: string, liveOrigin?: string): string {
  const trimmed = (rawUrl || '').trim()
  const cleanOrigin = (liveOrigin || '').trim().replace(/\/+$/, '')

  if (!trimmed) {
    return cleanOrigin
  }

  if (trimmed.startsWith('/')) {
    return cleanOrigin ? `${cleanOrigin}${trimmed}` : trimmed
  }

  const normalizedInput = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`

  try {
    const parsed = new URL(normalizedInput)
    if (cleanOrigin) {
      const originUrl = new URL(cleanOrigin)
      if (
        LOCALHOST_HOSTS.has(parsed.hostname.toLowerCase()) &&
        !LOCALHOST_HOSTS.has(originUrl.hostname.toLowerCase())
      ) {
        return `${originUrl.origin}${parsed.pathname}${parsed.search}${parsed.hash}`
      }
    }
    return parsed.toString()
  } catch {
    return trimmed
  }
}

export const ProductShareDialog: React.FC<ProductShareDialogProps> = ({
  productId,
  title,
  url,
  className,
}) => {
  const { dir } = useLocale()
  const [isOpen, setIsOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [sharesCount, setSharesCount] = useState<number | null>(null)
  const [liveOrigin, setLiveOrigin] = useState('')

  useEffect(() => {
    const origin = getClientSideURL().replace(/\/+$/, '')
    if (origin) {
      setLiveOrigin(origin)
    }
  }, [])

  const resolvedUrl = resolveShareUrl(url, liveOrigin)
  const isRtl = dir === 'rtl'

  const trackShare = async (platform: string) => {
    try {
      const res = await fetch('/api/social/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: String(productId),
          collection: 'products',
          platform,
          url: resolvedUrl,
        }),
      })
      if (res.ok) {
        const data = await res.json()
        if (typeof data.sharesCount === 'number') {
          setSharesCount(data.sharesCount)
        }
      }
    } catch {
      // Non-blocking
    }
  }

  const handlePlatformShare = (platform: string, shareUrl: string) => {
    window.open(shareUrl, '_blank', 'width=600,height=500,noopener,noreferrer')
    trackShare(platform)
  }

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(resolvedUrl)
      setCopied(true)
      trackShare('copy_link')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback
    }
  }

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title,
          url: resolvedUrl,
        })
        trackShare('native')
        return
      } catch {
        // Fallback to dialog if cancelled or failed
      }
    }
    setIsOpen(true)
  }

  const handleEmailShare = () => {
    const mailtoUrl = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`Check out this product: ${resolvedUrl}`)}`
    if (typeof window !== 'undefined') {
      window.location.assign(mailtoUrl)
    }
    trackShare('email')
  }

  const platforms = [
    {
      id: 'whatsapp',
      name: 'WhatsApp',
      icon: FaWhatsapp,
      color: 'bg-[#25D366]/10 text-[#25D366] hover:bg-[#25D366]/20 border-[#25D366]/30',
      action: () =>
        handlePlatformShare(
          'whatsapp',
          `https://wa.me/?text=${encodeURIComponent(`${title}\n${resolvedUrl}`)}`,
        ),
    },
    {
      id: 'twitter',
      name: 'X',
      icon: FaXTwitter,
      color:
        'bg-black/10 dark:bg-white/10 text-foreground hover:bg-black/20 dark:hover:bg-white/20 border-border',
      action: () =>
        handlePlatformShare(
          'twitter',
          `https://twitter.com/intent/tweet?url=${encodeURIComponent(resolvedUrl)}&text=${encodeURIComponent(title)}`,
        ),
    },
    {
      id: 'facebook',
      name: 'Facebook',
      icon: FaFacebook,
      color: 'bg-[#1877F2]/10 text-[#1877F2] hover:bg-[#1877F2]/20 border-[#1877F2]/30',
      action: () =>
        handlePlatformShare(
          'facebook',
          `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(resolvedUrl)}`,
        ),
    },
    {
      id: 'linkedin',
      name: 'LinkedIn',
      icon: FaLinkedin,
      color: 'bg-[#0A66C2]/10 text-[#0A66C2] hover:bg-[#0A66C2]/20 border-[#0A66C2]/30',
      action: () =>
        handlePlatformShare(
          'linkedin',
          `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(resolvedUrl)}`,
        ),
    },
    {
      id: 'telegram',
      name: 'Telegram',
      icon: FaTelegram,
      color: 'bg-[#229ED9]/10 text-[#229ED9] hover:bg-[#229ED9]/20 border-[#229ED9]/30',
      action: () =>
        handlePlatformShare(
          'telegram',
          `https://t.me/share/url?url=${encodeURIComponent(resolvedUrl)}&text=${encodeURIComponent(title)}`,
        ),
    },
    {
      id: 'email',
      name: 'Email',
      icon: MailIcon,
      color: 'bg-primary/10 text-primary hover:bg-primary/20 border-primary/30',
      action: handleEmailShare,
    },
  ]

  return (
    <DialogIcon open={isOpen} onOpenChange={setIsOpen}>
      <DialogTriggerIcon asChild>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            // If on mobile and supports native share, try native share first
            if (
              typeof window !== 'undefined' &&
              /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) &&
              'share' in navigator
            ) {
              e.preventDefault()
              handleNativeShare()
            }
          }}
          className={cn(
            'inline-flex items-center gap-1 rounded-md p-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
            className,
          )}
          aria-label={`Share ${title}`}
          title="Share"
        >
          <Share2Icon className="size-4" aria-hidden />
        </button>
      </DialogTriggerIcon>

      <DialogContentIcon className="sm:max-w-md">
        <DialogHeaderIcon>
          <DialogTitleIcon className="text-base font-bold text-foreground">
            {isRtl ? 'مشاركة المنتج' : 'Share Product'}
          </DialogTitleIcon>
          <DialogDescriptionIcon className="text-xs text-muted-foreground line-clamp-1">
            {title}
          </DialogDescriptionIcon>
        </DialogHeaderIcon>

        {/* Social Platforms Grid */}
        <div className="grid grid-cols-3 gap-2.5 py-2">
          {platforms.map((p) => {
            const Icon = p.icon
            return (
              <button
                key={p.id}
                type="button"
                onClick={p.action}
                className={cn(
                  'flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition-all hover:scale-105 active:scale-95',
                  p.color,
                )}
              >
                <Icon className="size-5" />
                <span>{p.name}</span>
              </button>
            )
          })}
        </div>

        {/* Copy Link Row */}
        <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/40 p-2">
          <input
            type="text"
            readOnly
            value={resolvedUrl}
            className="flex-1 bg-transparent px-2 text-xs text-muted-foreground outline-none selection:bg-primary/20"
          />
          <button
            type="button"
            onClick={handleCopyLink}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
              copied
                ? 'bg-emerald-500 text-white'
                : 'bg-primary text-primary-foreground hover:bg-primary/90',
            )}
          >
            {copied ? (
              <>
                <CheckIcon className="size-3.5" />
                <span>{isRtl ? 'تم النسخ' : 'Copied!'}</span>
              </>
            ) : (
              <>
                <CopyIcon className="size-3.5" />
                <span>{isRtl ? 'نسخ الرابط' : 'Copy Link'}</span>
              </>
            )}
          </button>
        </div>
      </DialogContentIcon>
    </DialogIcon>
  )
}

export default ProductShareDialog
