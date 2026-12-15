import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  mockFetchTwoFactorPolicyStatus,
  mockRequestTwoFactorEnrollment,
  mockConfirmTwoFactorTotp,
  mockConfirmTwoFactorBackupCode,
  mockRequestTwoFactorDisable,
  mockRequestRegenerateBackupCodes,
} = vi.hoisted(() => ({
  mockFetchTwoFactorPolicyStatus: vi.fn(async () => ({
    isAdmin: false,
    isEditor: false,
    isStaff: false,
    allowedForUser: true,
    requiredForUser: false,
    twoFactorEnabled: false,
    needsSetup: false,
  })),
  mockRequestTwoFactorEnrollment: vi.fn(async () => ({
    ok: true,
    totpURI: 'otpauth://totp/Asaas?secret=SECRET123',
    secret: 'SECRET123',
    backupCodes: ['CODE-1', 'CODE-2'],
  })),
  mockConfirmTwoFactorTotp: vi.fn(async () => ({ ok: true })),
  mockConfirmTwoFactorBackupCode: vi.fn(async () => ({ ok: true })),
  mockRequestTwoFactorDisable: vi.fn(async () => ({ ok: true })),
  mockRequestRegenerateBackupCodes: vi.fn(async () => ({
    ok: true,
    backupCodes: ['NEW-1', 'NEW-2'],
  })),
}))

vi.mock('@payload-config', () => ({ default: {} }))

vi.mock('@/auth/client', () => ({
  authClient: {},
  useSession: () => ({ data: { user: { id: 'u1' } }, isPending: false }),
  signIn: vi.fn(),
  signOut: vi.fn(),
  signUp: vi.fn(),
}))

vi.mock('../../auth/twoFactorClientHelpers', () => ({
  fetchTwoFactorPolicyStatus: mockFetchTwoFactorPolicyStatus,
  requestTwoFactorEnrollment: mockRequestTwoFactorEnrollment,
  confirmTwoFactorTotp: mockConfirmTwoFactorTotp,
  confirmTwoFactorBackupCode: mockConfirmTwoFactorBackupCode,
  requestTwoFactorDisable: mockRequestTwoFactorDisable,
  requestRegenerateBackupCodes: mockRequestRegenerateBackupCodes,
  downloadTwoFactorBackupCodes: vi.fn(() => true),
  formatTwoFactorBackupCodesText: (codes: string[]) => codes.join('\n'),
  subscribeTwoFactorStateChange: () => () => {},
}))

import { AppSettingsProvider } from '../../essentials/providers/AppSettings.provider'
import { LocaleProvider } from '../../essentials/providers/Locale.provider'
import { useAccountSecurity, type UseAccountSecurityReturn } from '../hooks/useAccountSecurity'

function SecurityHarness({
  options,
  onCapture,
}: {
  options?: Parameters<typeof useAccountSecurity>[0]
  onCapture: (sec: UseAccountSecurityReturn) => void
}) {
  const sec = useAccountSecurity(options)
  onCapture(sec)
  return <div data-enabled={String(sec.enabled)} data-can-enable={String(sec.canEnable)} />
}

describe('useAccountSecurity()', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('derives initial 2FA capabilities from policy status and executes challenge/enrollment actions', async () => {
    let captured: UseAccountSecurityReturn | null = null

    renderToStaticMarkup(
      <AppSettingsProvider settings={{ siteName: 'Demo' }}>
        <LocaleProvider initialLocale="en" initialCurrency="USD">
          <SecurityHarness
            options={{
              autoFetch: false,
              initialStatus: {
                isAdmin: false,
                isEditor: false,
                isStaff: false,
                allowedForUser: true,
                requiredForUser: false,
                twoFactorEnabled: false,
                needsSetup: false,
                signedIn: true,
              },
            }}
            onCapture={(sec) => {
              captured = sec
            }}
          />
        </LocaleProvider>
      </AppSettingsProvider>,
    )

    expect(captured).not.toBeNull()
    expect(captured!.enabled).toBe(false)
    expect(captured!.canEnable).toBe(true)
    expect(captured!.canDisable).toBe(false)

    const enroll = await captured!.startEnrollment({ password: 'secret' })
    expect(enroll.ok).toBe(true)
    expect(mockRequestTwoFactorEnrollment).toHaveBeenCalledWith({
      password: 'secret',
      issuer: undefined,
    })

    await captured!.confirmEnrollment({ code: '123456' })
    expect(mockConfirmTwoFactorTotp).toHaveBeenCalledWith({
      code: '123456',
      trustDevice: true,
    })

    await captured!.verifyChallenge({ code: 'BACKUP-1', useBackupCode: true })
    expect(mockConfirmTwoFactorBackupCode).toHaveBeenCalledWith({
      code: 'BACKUP-1',
      trustDevice: undefined,
    })

    await captured!.disableTwoFactor({ password: 'secret' })
    expect(mockRequestTwoFactorDisable).toHaveBeenCalledWith({ password: 'secret' })

    const regen = await captured!.regenerateBackupCodes({ password: 'secret' })
    expect(regen.backupCodes).toEqual(['NEW-1', 'NEW-2'])
  })
})
