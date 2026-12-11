'use client'

import React from 'react'
import { Button } from '@/ui'
import { signIn } from '@/auth/client'
import { useLocale } from '@/essentials/providers/Locale.provider'
import { useAuthSettings } from '@/auth/AuthSettings.provider'
import { usePathname } from 'next/navigation'
import { useRedirectAfterLogin } from '@/accounts/utils/redirect'

interface SocialAuthButtonsProps {
  mode?: 'signIn' | 'signUp'
  className?: string
  redirectTo?: string
  registrationPageId?: string
  registrationBlockId?: string
}

export const SocialAuthButtons: React.FC<SocialAuthButtonsProps> = ({
  mode = 'signIn',
  className = '',
  redirectTo,
  registrationPageId,
  registrationBlockId,
}) => {
  const { t } = useLocale()
  const pathname = usePathname()
  const { settings: authSettings } = useAuthSettings()
  const targetRedirect = useRedirectAfterLogin(redirectTo)

  const isGoogleEnabled = Boolean(authSettings?.googleOAuth?.enabled)
  const isGithubEnabled = Boolean(authSettings?.githubOAuth?.enabled)
  const isLinkedinEnabled = Boolean(authSettings?.linkedinOAuth?.enabled)
  const isTwitterEnabled = Boolean(authSettings?.twitterOAuth?.enabled)

  const hasAnySocial = isGoogleEnabled || isGithubEnabled || isLinkedinEnabled || isTwitterEnabled

  if (!hasAnySocial) {
    return null
  }

  const handleSocialSignIn = async (provider: 'google' | 'github' | 'linkedin' | 'twitter') => {
    if (mode === 'signUp' && registrationPageId) {
      await fetch('/api/auth-roles/registration-context', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          registrationPageId,
          registrationBlockId: registrationBlockId || undefined,
        }),
      }).catch(() => null)
    }

    signIn.social({
      provider,
      callbackURL: targetRedirect,
      errorCallbackURL: pathname,
    })
  }

  return (
    <div className={`w-full space-y-4 ${className}`}>
      <div className="relative flex items-center justify-center my-1">
        <div className="w-full border-t border-border/80" />
        <span className="relative bg-card px-3 text-xs uppercase tracking-wider text-muted-foreground">
          {t('auth.or') || 'Or'}
        </span>
      </div>

      <div className="flex flex-col gap-2.5">
        {isGoogleEnabled && (
          <Button
            type="button"
            variant="outline"
            className="w-full flex items-center justify-center gap-2.5 font-medium transition-all hover:bg-muted/50"
            onClick={() => handleSocialSignIn('google')}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 48 48"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M47.5 24.5C47.5 22.6 47.3 20.8 47 19H24.5V29.1H37.4C36.8 32.2 34.7 35.1 31.5 37.1L40.2 43.8C44.8 39.6 47.5 32.8 47.5 24.5Z"
                fill="#4285F4"
              />
              <path
                d="M24.5 48C31.1 48 36.7 45.9 40.2 43.8L31.5 37.1C29.5 38.4 27.2 39.2 24.5 39.2C18.1 39.2 12.6 34.9 10.7 29.1L1.6 36C5.2 43.1 14.1 48 24.5 48Z"
                fill="#34A853"
              />
              <path
                d="M10.7 29.1C10.2 27.8 9.9 26.4 9.9 25C9.9 23.6 10.2 22.2 10.7 20.9L1.6 14C-0.5 18.1-0.5 22.9 1.6 27L10.7 29.1Z"
                fill="#FBBC05"
              />
              <path
                d="M24.5 9.8C27.6 9.8 30.3 10.9 32.3 12.7L40.4 5.1C36.7 1.9 31.1 0 24.5 0C14.1 0 5.2 4.9 1.6 12L10.7 20.9C12.6 15.1 18.1 9.8 24.5 9.8Z"
                fill="#EA4335"
              />
            </svg>
            <span>
              {mode === 'signUp' ? t('auth.signUpWithGoogle') : t('auth.signInWithGoogle')}
            </span>
          </Button>
        )}

        {isGithubEnabled && (
          <Button
            type="button"
            variant="outline"
            className="w-full flex items-center justify-center gap-2.5 font-medium transition-all hover:bg-muted/50"
            onClick={() => handleSocialSignIn('github')}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="currentColor"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path d="M12 2C6.48 2 2 6.58 2 12.26c0 4.49 2.87 8.3 6.84 9.64.5.09.68-.22.68-.48 0-.24-.01-.87-.01-1.7-2.78.62-3.37-1.36-3.37-1.36-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1.01.07 1.54 1.06 1.54 1.06.89 1.56 2.34 1.11 2.91.85.09-.66.35-1.11.63-1.37-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.7 0 0 .84-.28 2.75 1.05A9.38 9.38 0 0112 6.84c.85.004 1.71.12 2.51.35 1.91-1.33 2.75-1.05 2.75-1.05.55 1.4.2 2.44.1 2.7.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.81-4.57 5.07.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.58.69.48A10.01 10.01 0 0022 12.26C22 6.58 17.52 2 12 2z" />
            </svg>
            <span>
              {mode === 'signUp' ? t('auth.signUpWithGitHub') : t('auth.signInWithGitHub')}
            </span>
          </Button>
        )}

        {isLinkedinEnabled && (
          <Button
            type="button"
            variant="outline"
            className="w-full flex items-center justify-center gap-2.5 font-medium transition-all hover:bg-muted/50"
            onClick={() => handleSocialSignIn('linkedin')}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="#0077B5"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path d="M19 0h-14c-2.76 0-5 2.24-5 5v14c0 2.76 2.24 5 5 5h14c2.76 0 5-2.24 5-5v-14c0-2.76-2.24-5-5-5zm-11 19h-3v-10h3v10zm-1.5-11.28c-.97 0-1.75-.79-1.75-1.75s.78-1.75 1.75-1.75 1.75.79 1.75 1.75-.78 1.75-1.75 1.75zm15.5 11.28h-3v-5.6c0-1.34-.03-3.07-1.87-3.07-1.87 0-2.16 1.46-2.16 2.97v5.7h-3v-10h2.89v1.36h.04c.4-.75 1.38-1.54 2.84-1.54 3.04 0 3.6 2 3.6 4.59v5.59z" />
            </svg>
            <span>
              {mode === 'signUp' ? t('auth.signUpWithLinkedIn') : t('auth.signInWithLinkedIn')}
            </span>
          </Button>
        )}

        {isTwitterEnabled && (
          <Button
            type="button"
            variant="outline"
            className="w-full flex items-center justify-center gap-2.5 font-medium transition-all hover:bg-muted/50"
            onClick={() => handleSocialSignIn('twitter')}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="currentColor"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
            <span>
              {mode === 'signUp' ? t('auth.signUpWithTwitter') : t('auth.signInWithTwitter')}
            </span>
          </Button>
        )}
      </div>
    </div>
  )
}
