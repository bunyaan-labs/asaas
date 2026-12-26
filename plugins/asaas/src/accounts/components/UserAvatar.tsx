import React from 'react'
import Link from 'next/link'
import { cn } from '@/core'
import { Avatar, AvatarFallback as AvatarFallbackIcon, AvatarImage } from '@/ui'
import { User as UserIcon } from 'lucide-react'

export interface UserAvatarProps {
  userId: string | number
  displayName: string
  avatarUrl?: string | null
  className?: string
  avatarClassName?: string
  textClassName?: string
  size?: 'default' | 'sm' | 'lg'
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  userId,
  displayName,
  avatarUrl,
  className,
  avatarClassName,
  textClassName,
  size = 'default',
}) => {
  const profileUrl = `/my-profile?userId=${userId}`

  // Extract initials for the fallback if no image is provided
  const initials = displayName
    ? displayName
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : ''

  return (
    <Link
      href={profileUrl}
      className={cn('group flex items-center gap-2 transition-opacity hover:opacity-80', className)}
      title={displayName}
    >
      <Avatar size={size} className={cn('bg-primary/10', avatarClassName)}>
        {avatarUrl ? <AvatarImage src={avatarUrl} alt={displayName} /> : null}
        <AvatarFallbackIcon className="bg-primary/10 text-primary">
          {initials || <UserIcon className="size-4" />}
        </AvatarFallbackIcon>
      </Avatar>

      <span
        className={cn(
          'text-sm font-medium text-foreground group-hover:text-primary transition-colors',
          textClassName,
        )}
      >
        {displayName}
      </span>
    </Link>
  )
}
