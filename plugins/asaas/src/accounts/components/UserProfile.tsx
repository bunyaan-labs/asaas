'use client'
import { useEffect, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { getProfileByUserId } from '@/accounts/actions/profiles/getProfileByUserId.action'
import { saveProfile } from '@/accounts/actions/profiles/saveProfile.action'
import { deleteAccount } from '@/accounts/actions/profiles/deleteAccount.action'
import type { Profile } from '@/payload-types'
import { useSession, signOut } from '@/auth/client'
import { getCountriesList } from '@/core'
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Label,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/ui'
import { useRouter } from 'next/navigation'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { AsaasButton } from '@/ui'
import { AsaasField, AsaasFieldDescription } from '@/ui'
import { AsaasInput } from '@/ui'
import { MediaUploader } from '@/ui'
import {
  AsaasSelect,
  AsaasSelectContent,
  AsaasSelectItem,
  AsaasSelectTrigger,
  AsaasSelectValue,
} from '@/ui'

type UserProfileProps = {
  initialProfile?: Profile | null
  profileUserId?: string
}
const genderOptions = [
  { value: 'male', labelKey: 'profile.male' },
  { value: 'female', labelKey: 'profile.female' },
  { value: 'non-binary', labelKey: 'profile.nonBinary' },
  { value: 'prefer-not-to-say', labelKey: 'profile.preferNotToSay' },
] as const
const profileSchema = z.object({
  avatar: z.string().optional(),
  bio: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  dateOfBirth: z.string().optional(),
  displayName: z.string().optional(),
  fullName: z.string().optional(),
  gender: z.string().optional(),
  occupation: z.string().optional(),
  phone: z.string().optional(),
})
type ProfileFormInput = z.input<typeof profileSchema>
type ProfileFormData = z.output<typeof profileSchema>
const getProfileUserId = (profile?: Profile | null) => {
  if (!profile?.user) return ''
  return typeof profile.user === 'string' ? profile.user : profile.user.id || ''
}
const getAvatarId = (avatar?: Profile['avatar']) => {
  if (!avatar) return ''
  return typeof avatar === 'string' ? avatar : avatar.id || ''
}
const getAvatarUrl = (avatar?: Profile['avatar']) => {
  if (!avatar) return ''
  return typeof avatar === 'string' ? '' : avatar.url || ''
}
const toFormValues = (profile?: Profile | null) => ({
  avatar: getAvatarId(profile?.avatar),
  bio: profile?.bio || '',
  city: profile?.city || '',
  country: profile?.country || '',
  dateOfBirth: profile?.dateOfBirth ? String(profile.dateOfBirth).slice(0, 10) : '',
  displayName: profile?.displayName || '',
  fullName: profile?.fullName || '',
  gender: profile?.gender || '',
  occupation: profile?.occupation || '',
  phone: profile?.phone || '',
})
const getProfileTitle = (profile?: Profile | null, t?: (key: string) => string) =>
  profile?.displayName || profile?.fullName || t?.('profile.title') || 'Profile'
const getInitials = (profile?: Profile | null, fallbackName?: string | null) => {
  const source = profile?.displayName || profile?.fullName || fallbackName || 'P'
  return source
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}
const UserProfile = ({ initialProfile = null, profileUserId }: UserProfileProps) => {
  const { locale, t } = useLocale()
  const { data: session, isPending } = useSession()
  const router = useRouter()
  const countryOptions = getCountriesList(locale)
  const currentUserId = (session?.user as { id?: string } | undefined)?.id || ''
  const effectiveProfileUserId = profileUserId || getProfileUserId(initialProfile) || currentUserId
  const isOwner = Boolean(
    currentUserId && effectiveProfileUserId && currentUserId === effectiveProfileUserId,
  )
  const [profile, setProfile] = useState<Profile | null>(initialProfile)
  const [loadingProfile, setLoadingProfile] = useState(false)
  const [submitMessage, setSubmitMessage] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isDeletingAccount, setIsDeletingAccount] = useState(false)
  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ProfileFormInput, unknown, ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: toFormValues(initialProfile),
  })
  const avatarValue = useWatch({ control, name: 'avatar' })
  useEffect(() => {
    reset(toFormValues(profile))
  }, [profile, reset])
  useEffect(() => {
    if (!effectiveProfileUserId || initialProfile) {
      return
    }
    let ignore = false
    const loadProfile = async () => {
      setLoadingProfile(true)
      try {
        const data = await getProfileByUserId(effectiveProfileUserId)
        if (ignore) return
        setProfile(data || null)
      } catch {
        if (!ignore) {
          setSubmitError(t('profile.loadError'))
        }
      } finally {
        if (!ignore) {
          setLoadingProfile(false)
        }
      }
    }
    void loadProfile()
    return () => {
      ignore = true
    }
  }, [effectiveProfileUserId, initialProfile, t])
  const onSubmit = async (values: ProfileFormData) => {
    if (!isOwner || !currentUserId) {
      return
    }
    setSubmitError(null)
    setSubmitMessage(null)
    const result = await saveProfile({
      ...values,
      avatar: values.avatar,
    })
    if (!result.success) {
      setSubmitError(result.message || t('profile.saveError'))
      return
    }
    setProfile(result.profile)
    setSubmitMessage(result.message || t('profile.saveSuccess'))
  }
  const onDeleteAccount = async () => {
    if (!isOwner || isDeletingAccount) {
      return
    }

    setSubmitError(null)
    setSubmitMessage(null)
    setIsDeletingAccount(true)

    const result = await deleteAccount()

    if (!result.success) {
      setSubmitError(result.message || t('profile.deleteAccountError'))
      setIsDeletingAccount(false)
      setIsDeleteDialogOpen(false)
      return
    }

    setIsDeleteDialogOpen(false)
    await signOut()
    router.replace('/')
    router.refresh()
  }
  if (isPending || loadingProfile) {
    return (
      <div className="flex items-center justify-center bg-background px-4 py-12 m-auto">
        <div className="w-full max-w-4xl rounded-lg border border-border bg-card p-8 shadow-sm text-center">
          <div className="text-muted-foreground">{t('common.loading')}</div>
        </div>
      </div>
    )
  }
  if (!effectiveProfileUserId && !session?.user) {
    return (
      <div className="flex items-center justify-center bg-background px-4 py-12 m-auto">
        <div className="w-full max-w-4xl rounded-lg border border-border bg-card p-8 shadow-sm text-center">
          <div className="mb-4 text-xl font-semibold text-card-foreground">
            {t('auth.notLoggedIn')}
          </div>
        </div>
      </div>
    )
  }
  if (!profile && !isOwner) {
    return (
      <div className="flex items-center justify-center bg-background px-4 py-12 m-auto">
        <div className="w-full max-w-4xl rounded-lg border border-border bg-card p-8 shadow-sm text-center">
          <div className="text-xl font-semibold text-card-foreground">
            {t('profile.notAvailable')}
          </div>
        </div>
      </div>
    )
  }
  const displayedAvatarUrl = getAvatarUrl(profile?.avatar)
  const sessionAvatarUrl = session?.user?.image || ''
  return (
    <div className="flex items-center justify-center bg-background px-4 py-12 m-auto">
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('profile.deleteAccountTitle')}</DialogTitle>
            <DialogDescription>{t('profile.deleteAccountConfirm')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <AsaasButton
              type="button"
              variant="outline"
              onClick={() => setIsDeleteDialogOpen(false)}
              disabled={isDeletingAccount}
              label={t('profile.cancelDeleteAccount')}
            />
            <AsaasButton
              type="button"
              onClick={onDeleteAccount}
              loading={isDeletingAccount}
              label={t('profile.confirmDeleteAccount')}
              backgroundColor="#dc2626"
              textColor="#ffffff"
            />
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <div className="w-full max-w-4xl rounded-lg border border-border bg-card p-6 shadow-sm md:p-8">
        <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
          <div className="flex items-center gap-4">
            <Avatar size="lg" className="size-20">
              {displayedAvatarUrl || sessionAvatarUrl ? (
                <AvatarImage src={displayedAvatarUrl || sessionAvatarUrl || undefined} />
              ) : null}
              <AvatarFallback>{getInitials(profile, session?.user?.name)}</AvatarFallback>
            </Avatar>
            <div>
              <h1 className="text-3xl font-semibold text-card-foreground">
                {isOwner ? t('profile.myProfile') : getProfileTitle(profile, t)}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {isOwner ? t('profile.editDescription') : t('profile.viewDescription')}
              </p>
            </div>
          </div>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-5 md:grid-cols-2">
          <AsaasField>
            <Label htmlFor="profile-display-name">{t('profile.displayName')}</Label>
            <AsaasInput
              id="profile-display-name"
              disabled={!isOwner || isSubmitting || isDeletingAccount}
              {...register('displayName')}
            />
          </AsaasField>
          <AsaasField>
            <Label htmlFor="profile-full-name">{t('profile.fullName')}</Label>
            <AsaasInput
              id="profile-full-name"
              disabled={!isOwner || isSubmitting || isDeletingAccount}
              {...register('fullName')}
            />
          </AsaasField>

          {isOwner && (
            <AsaasField className="md:col-span-2">
              <Label htmlFor="profile-avatar">{t('profile.avatar')}</Label>
              <MediaUploader
                collection="profile-media"
                value={avatarValue || session?.user?.image || ''}
                accept="image/*"
                uploadLabel={t('profile.uploadAvatar')}
                dragLabel={t('profile.avatarUploadHint')}
                errorLabel={t('profile.avatarUploadFailed')}
                deleteOnRemove={false}
                onChange={(nextValue) => {
                  const avatarId = Array.isArray(nextValue) ? nextValue[0] || '' : nextValue || ''
                  setSubmitError(null)
                  setValue('avatar', avatarId, { shouldDirty: true })
                }}
              />
            </AsaasField>
          )}
          <AsaasField>
            <Label htmlFor="profile-occupation">{t('profile.occupation')}</Label>
            <AsaasInput
              id="profile-occupation"
              disabled={!isOwner || isSubmitting || isDeletingAccount}
              {...register('occupation')}
            />
          </AsaasField>
          <AsaasField>
            <Label htmlFor="profile-country">{t('profile.country')}</Label>
            <Controller
              control={control}
              name="country"
              render={({ field }) => (
                <AsaasSelect
                  disabled={!isOwner || isSubmitting || isDeletingAccount}
                  onValueChange={field.onChange}
                  value={field.value || profile?.country || ''}
                >
                  <AsaasSelectTrigger id="profile-country" className="h-10 w-full">
                    <AsaasSelectValue placeholder={t('profile.country')} />
                  </AsaasSelectTrigger>
                  <AsaasSelectContent>
                    {countryOptions.map((country) => (
                      <AsaasSelectItem key={country.value} value={country.value}>
                        {country.label}
                      </AsaasSelectItem>
                    ))}
                  </AsaasSelectContent>
                </AsaasSelect>
              )}
            />
          </AsaasField>
          <AsaasField>
            <Label htmlFor="profile-city">{t('profile.city')}</Label>
            <AsaasInput
              id="profile-city"
              disabled={!isOwner || isSubmitting || isDeletingAccount}
              {...register('city')}
            />
          </AsaasField>
          <AsaasField>
            <Label htmlFor="profile-phone">{t('profile.phone')}</Label>
            <AsaasInput
              id="profile-phone"
              type="tel"
              disabled={!isOwner || isSubmitting || isDeletingAccount}
              dir="ltr"
              className="text-left"
              {...register('phone')}
            />
          </AsaasField>
          <AsaasField>
            <Label htmlFor="profile-date-of-birth">{t('profile.dateOfBirth')}</Label>
            <AsaasInput
              id="profile-date-of-birth"
              type="date"
              disabled={!isOwner || isSubmitting || isDeletingAccount}
              {...register('dateOfBirth')}
            />
          </AsaasField>
          <AsaasField data-invalid={!!errors.gender}>
            <Label htmlFor="profile-gender">{t('profile.gender')}</Label>
            <Controller
              control={control}
              name="gender"
              render={({ field }) => (
                <AsaasSelect
                  disabled={!isOwner || isSubmitting || isDeletingAccount}
                  onValueChange={field.onChange}
                  value={field.value || profile?.gender || ''}
                >
                  <AsaasSelectTrigger
                    id="profile-gender"
                    aria-invalid={!!errors.gender}
                    className="h-10 w-full"
                  >
                    <AsaasSelectValue placeholder={t('profile.selectGender')} />
                  </AsaasSelectTrigger>
                  <AsaasSelectContent>
                    {genderOptions.map((option) => (
                      <AsaasSelectItem key={option.value} value={option.value}>
                        {t(option.labelKey)}
                      </AsaasSelectItem>
                    ))}
                  </AsaasSelectContent>
                </AsaasSelect>
              )}
            />
            {errors.gender && (
              <AsaasFieldDescription className="text-destructive">
                {errors.gender.message}
              </AsaasFieldDescription>
            )}
          </AsaasField>
          {submitError && (
            <div className="md:col-span-2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              {submitError}
            </div>
          )}
          {submitMessage && (
            <div className="md:col-span-2 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">
              {submitMessage}
            </div>
          )}
          {isOwner && (
            <div className="md:col-span-2 flex flex-col gap-3 md:flex-row md:justify-end">
              <AsaasButton
                type="button"
                className="cursor-pointer"
                disabled={isSubmitting}
                onClick={() => setIsDeleteDialogOpen(true)}
                label={t('profile.deleteAccount')}
                backgroundColor="#dc2626"
                textColor="#ffffff"
              />
              <AsaasButton
                type="submit"
                className="cursor-pointer"
                disabled={!isDirty || isDeletingAccount}
                loading={isSubmitting}
                label={profile?.id ? t('profile.saveChanges') : t('profile.createProfile')}
              />
            </div>
          )}
        </form>
      </div>
    </div>
  )
}
export default UserProfile
