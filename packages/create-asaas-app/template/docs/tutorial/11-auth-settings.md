# Lesson 11: Authentication Settings

Configure how patients sign up, log in, and secure their accounts at your clinic website.

## Learning Objectives

- Configure signup and login options
- Enable two-factor authentication (2FA)
- Set up email verification
- Configure password reset flow

## Prerequisites

- Completed [Lesson 2: Website Settings](./02-website-settings.md)
- Admin panel access

## Understanding Auth Settings

Asaas provides flexible authentication options through the **Auth Settings** global. These settings control:

- Whether new patients can register
- Login requirements
- Security features like 2FA
- Email verification requirements
- Password policies

## Step 1: Access Auth Settings

1. Open the admin panel at `http://localhost:3000/admin`
2. Navigate to **Globals** → **Auth Settings**

You'll see the authentication configuration form.

## Step 2: Configure Registration

### Enable Patient Registration

```
Allow Signup: ✓ Enabled
```

When enabled, patients can create accounts on your website. Disable this if you only want admin-created accounts.

### Require Email Verification

```
Require Email Verification: ✓ Enabled
Verification Email Template: verification-email
```

When enabled, new patients must verify their email address before accessing their account. This prevents fake registrations and ensures valid contact information.

## Step 3: Configure Login Options

### Basic Login Settings

```
Allow Login: ✓ Enabled
Login Identifier: Email
Session Duration: 7 days
```

### Social Login (Optional)

If you've configured OAuth providers, you can enable social login:

```
Enable Google Login: ✓ Enabled
Enable Facebook Login: ☐ Disabled
```

## Step 4: Enable Two-Factor Authentication

For enhanced security, enable 2FA for patient accounts:

```
Enable 2FA: ✓ Enabled
2FA Method: Email Code
2FA Required: ☐ Optional (patients can enable in their profile)
```

### 2FA Options

| Method | Description |
|--------|-------------|
| Email Code | Sends a 6-digit code to patient's email |
| SMS Code | Sends code via SMS (requires SMS provider) |
| Authenticator App | Uses TOTP apps like Google Authenticator |

For a clinic, **Email Code** is recommended as it doesn't require additional infrastructure.

## Step 5: Configure Password Reset

Set up how patients recover forgotten passwords:

```
Allow Password Reset: ✓ Enabled
Reset Link Expiry: 1 hour
Reset Email Template: password-reset
```

### Password Requirements

Configure password strength requirements:

```
Minimum Length: 8
Require Uppercase: ✓ Enabled
Require Number: ✓ Enabled
Require Special Character: ☐ Disabled
```

## Step 6: Configure Account Lockout

Protect against brute-force attacks:

```
Enable Account Lockout: ✓ Enabled
Max Failed Attempts: 5
Lockout Duration: 15 minutes
```

After 5 failed login attempts, the account is locked for 15 minutes.

## Step 7: Session Management

Configure how user sessions are handled:

```
Session Duration: 7 days
Extend Session on Activity: ✓ Enabled
Single Session Only: ☐ Disabled
```

| Setting | Description |
|---------|-------------|
| Session Duration | How long before requiring re-login |
| Extend on Activity | Reset timer on each page visit |
| Single Session | Log out other devices on new login |

## Programmatic Configuration

You can also set auth defaults in your Payload config:

```typescript
// src/payload.config.ts
import { buildConfig } from 'payload/config'
import { asaasConfig } from '@asaas/core'

export default buildConfig({
  ...asaasConfig({
    auth: {
      allowSignup: true,
      requireEmailVerification: true,
      enable2FA: true,
      twoFactorMethod: 'email',
      passwordPolicy: {
        minLength: 8,
        requireUppercase: true,
        requireNumber: true,
      },
      session: {
        duration: '7d',
        extendOnActivity: true,
      },
      lockout: {
        enabled: true,
        maxAttempts: 5,
        duration: '15m',
      },
    },
  }),
})
```

## Testing Your Configuration

### Test Registration Flow

1. Open your website in an incognito window
2. Click **Sign Up** or **Register**
3. Fill in the registration form
4. Check for verification email (if enabled)
5. Complete verification and log in

### Test Password Reset

1. Click **Forgot Password** on the login page
2. Enter a registered email
3. Check inbox for reset email
4. Follow link and set new password
5. Log in with new password

### Test 2FA (if enabled)

1. Log in to a patient account
2. Navigate to **My Account** → **Security**
3. Enable 2FA
4. Log out and log back in
5. Enter the 2FA code when prompted

## Recommended Settings for a Clinic

For a healthcare clinic website, we recommend:

```
✓ Allow Signup: Enabled (patients need accounts for bookings)
✓ Email Verification: Enabled (verify patient emails)
✓ 2FA: Enabled, Optional (let security-conscious patients enable it)
✓ Password Reset: Enabled
✓ Account Lockout: Enabled (5 attempts, 15 minutes)
✓ Session Duration: 7 days (convenient for returning patients)
```

## Summary

You've configured:

- ✅ Patient registration with email verification
- ✅ Login options and session management
- ✅ Optional two-factor authentication
- ✅ Password reset flow
- ✅ Account lockout protection

## What's Next?

In [Lesson 12: Custom Booking Block](./12-custom-booking.md), you'll create a custom booking experience for your clinic.

---

**Checkpoint**: Try logging out and creating a new patient account to test your registration flow.
