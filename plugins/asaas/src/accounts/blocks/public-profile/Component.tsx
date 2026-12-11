import React from 'react'
import { getPayload } from 'payload'
import { Calendar, MapPin } from 'lucide-react'
import { getRequestLocale } from '@/core/utils/getRequestLocale'
import { ImageMedia, MultilineText } from '@/ui'

export interface PublicProfileBlockComponentProps {
  id?: string | null
  blockType?: 'publicProfile'
  showBadges?: boolean | null
  showActivity?: boolean | null
  showBio?: boolean | null
  pageId?: string
  locale?: string
  document?: any
}

const publicProfileLocales = {
  userNotFound: { en: 'User not found.', ar: 'المستخدم غير موجود.' },
  member: { en: 'Member', ar: 'عضو' },
  defaultUser: { en: 'Member Profile', ar: 'الملف الشخصي' },
  memberSince: { en: 'Member since', ar: 'عضو منذ' },
}

async function getResolvedPayload() {
  const configModule = await import('@payload-config')
  const config = configModule.default || configModule
  return getPayload({ config })
}

export const PublicProfileBlock = async (props: PublicProfileBlockComponentProps) => {
  const { showBadges = true, showActivity = true, showBio = true, document } = props

  const userId = document?.id ? String(document.id) : null
  const locale = props.locale || (await getRequestLocale().catch(() => 'en'))
  const loc = (locale === 'ar' ? 'ar' : 'en') as 'en' | 'ar'

  if (!userId) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center bg-background px-4">
        <p className="text-muted-foreground text-base sm:text-lg">
          {publicProfileLocales.userNotFound[loc]}
        </p>
      </div>
    )
  }

  let user: any = null
  let profile: any = null
  let earnedBadges: Array<{ id: string; name: string }> = []

  try {
    const payload = await getResolvedPayload()
    const [foundUser, foundProfiles] = await Promise.all([
      payload
        .findByID({
          collection: 'users' as any,
          id: userId,
          depth: 0,
          locale: locale as any,
          overrideAccess: true,
        })
        .catch(() => null),
      payload
        .find({
          collection: 'profiles' as any,
          where: { user: { equals: userId } },
          limit: 1,
          depth: 1,
          locale: locale as any,
          overrideAccess: true,
        })
        .catch(() => ({ docs: [] })),
    ])

    user = foundUser
    profile = foundProfiles?.docs?.[0] ?? null

    if (showBadges) {
      const badgeRes = await payload
        .find({
          collection: 'user-badge-progress' as any,
          where: {
            and: [{ user: { equals: userId } }, { unlocked: { equals: true } }],
          },
          depth: 1,
          limit: 12,
          overrideAccess: true,
        })
        .catch(() => ({ docs: [] }))

      earnedBadges = (badgeRes?.docs ?? [])
        .map((entry: any) => {
          const badgeDoc = typeof entry.badge === 'object' ? entry.badge : null
          const label =
            typeof badgeDoc?.name === 'string'
              ? badgeDoc.name
              : badgeDoc?.name?.[loc] || badgeDoc?.name?.en || null
          return label ? { id: String(entry.id), name: String(label) } : null
        })
        .filter((item): item is { id: string; name: string } => Boolean(item))
    }
  } catch {
    user = null
  }

  if (!user) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center bg-background px-4">
        <p className="text-muted-foreground text-base sm:text-lg">
          {publicProfileLocales.userNotFound[loc]}
        </p>
      </div>
    )
  }

  // Never fall back to user.email to avoid exposing private email PII on public profile pages
  const displayName =
    (profile?.displayName as string | undefined) ||
    (profile?.fullName as string | undefined) ||
    (user.name as string | undefined) ||
    (user.username ? `@${user.username}` : undefined) ||
    publicProfileLocales.defaultUser[loc]

  const avatarMedia =
    profile?.avatar && typeof profile.avatar === 'object'
      ? profile.avatar
      : user.avatar && typeof user.avatar === 'object'
        ? user.avatar
        : null

  const bio =
    typeof profile?.bio === 'string' && profile.bio.trim()
      ? profile.bio
      : typeof user.bio === 'string' && user.bio.trim()
        ? user.bio
        : null

  const locationParts = [profile?.city, profile?.country].filter(
    (part): part is string => typeof part === 'string' && part.trim().length > 0,
  )
  const locationText = locationParts.join(', ')

  const joinedLabel =
    showActivity && user?.createdAt
      ? new Date(user.createdAt).toLocaleDateString(loc === 'ar' ? 'ar-SA' : 'en-US', {
          month: 'short',
          year: 'numeric',
        })
      : null

  const initials = displayName
    .replace(/^@/, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((w: string) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <section
      dir={loc === 'ar' ? 'rtl' : 'ltr'}
      className="bg-background py-8 sm:py-12 md:py-16"
    >
      <div className="container max-w-3xl mx-auto px-4">
        <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-10 shadow-sm flex flex-col items-center text-center gap-4 sm:gap-5">
          {/* Avatar */}
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 rounded-full overflow-hidden bg-primary/10 border-2 border-border flex items-center justify-center">
            {avatarMedia ? (
              <ImageMedia
                src={avatarMedia}
                alt={displayName}
                imgClassName="w-full h-full object-cover"
                fill
              />
            ) : (
              <span className="text-xl sm:text-2xl md:text-3xl font-bold text-primary">
                {initials || 'M'}
              </span>
            )}
          </div>

          {/* Name & handle */}
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-foreground">
              {displayName}
            </h1>
            {user?.username && (
              <p className="text-sm font-medium text-muted-foreground">@{user.username}</p>
            )}
          </div>

          {/* Activity / Location meta */}
          {showActivity && (locationText || joinedLabel) && (
            <div className="flex flex-wrap items-center justify-center gap-4 text-xs sm:text-sm text-muted-foreground">
              {locationText && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-3.5 text-primary" />
                  <span>{locationText}</span>
                </span>
              )}
              {joinedLabel && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="size-3.5 text-primary" />
                  <span>
                    {publicProfileLocales.memberSince[loc]} {joinedLabel}
                  </span>
                </span>
              )}
            </div>
          )}

          {/* Bio */}
          {showBio && bio && (
            <MultilineText
              element="p"
              text={bio}
              className="text-muted-foreground text-sm sm:text-base leading-relaxed max-w-lg"
            />
          )}

          {/* Badges */}
          {showBadges && (
            <div className="flex flex-wrap gap-2 justify-center pt-1">
              {earnedBadges.length > 0 ? (
                earnedBadges.map((badge) => (
                  <span
                    key={badge.id}
                    className="px-3 py-1 rounded-full bg-primary/10 text-primary text-xs sm:text-sm font-semibold border border-primary/20"
                  >
                    {badge.name}
                  </span>
                ))
              ) : (
                <span className="px-3 py-1 rounded-full bg-primary/10 text-primary text-xs sm:text-sm font-semibold border border-primary/20">
                  {publicProfileLocales.member[loc]}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export default PublicProfileBlock
