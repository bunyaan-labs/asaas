[← Back to Feature Guides](../README.md#-feature-guides)

---

# Authentication

Configure user authentication, roles, and security in Asaas.

---

## Powered by Better Auth

Asaas authentication is built on [Better Auth](https://www.better-auth.com/), a modern, TypeScript-first authentication library, integrated via the [`@delmaredigital/payload-better-auth`](https://github.com/DelmarDigital/payload-better-auth) plugin.

**Why Better Auth?**
- **TypeScript-native**: Full type safety for all auth operations
- **Framework agnostic**: Works seamlessly with Next.js and Payload CMS
- **Modern security**: Built-in protection against CSRF, XSS, and timing attacks
- **Extensible**: Plugin architecture for OAuth, 2FA, passkeys, and more

This integration gives you enterprise-grade authentication without writing auth code yourself.

---

## Out-of-the-Box Authentication

**Asaas provides a complete authentication system with zero coding required.**

All authentication features are pre-built, fully styled, and work immediately after installation. Simply enable the features you need from the admin panel:

### Authentication Methods

| Method | Description | Configuration |
|--------|-------------|---------------|
| **Email & Password** | Traditional signup/login with secure password hashing | Enabled by default |
| **Social SSO** | Sign in with Google, GitHub, Facebook, Apple, Twitter/X | Add OAuth credentials |
| **Magic Link** | Passwordless email login — click link to sign in | Enable in Auth Settings |
| **Mobile / Phone** | Sign in with phone number via SMS OTP | Enable + Twilio credentials |
| **Passkeys** | Biometric login (fingerprint, Face ID, Windows Hello) | Enable in Auth Settings |

### Security Features

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **Two-Factor Auth (2FA)** | TOTP authenticator apps (Google Authenticator, Authy) | Enable in Auth Settings |
| **Email OTP** | 2FA via one-time code sent to email | Enable in Auth Settings |
| **SMS OTP** | 2FA via one-time code sent to phone | Enable + Twilio credentials |
| **Email Verification** | Require users to verify email before access | Enable in Auth Settings |
| **Password Strength** | Enforce strong passwords with visual feedback | Built-in |
| **Account Lockout** | Protect against brute force attacks | Built-in |
| **Session Management** | Secure HTTP-only cookies with auto-refresh | Built-in |
| **Admin Login Protection** | Block `/admin/login` & `/admin/create-first-user` unless signed in with admin panel access | `ADMIN_LOGIN_PROTECTION` env var |

### Pre-Built Pages

All authentication pages are included and styled:

| Page | URL | Purpose |
|------|-----|---------|
| Login | `/login` | Email/password + social login |
| Signup | `/signup` | User registration |
| Forgot Password | `/forgot-password` | Request password reset |
| Reset Password | `/reset-password` | Set new password |
| Two-Factor | `/two-factor` | Enter 2FA code |
| Two-Factor Setup | `/two-factor/setup` | Configure 2FA |
| Account Security | `/account/security` | Manage passkeys, 2FA, sessions |

### Quick Setup

1. **Enable registration**: Admin → Auth Settings → Allow Registration
2. **Add social login**: Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env`
3. **Enable 2FA**: Admin → Auth Settings → Enable TOTP/Email OTP
4. **Enable passkeys**: Admin → Auth Settings → Enable Passkeys

That's it — no code needed for any of these features.

---

## Built-in Roles

Asaas includes three default roles:

| Role | Access | Purpose |
|------|--------|---------|
| **Admin** | Full access to everything | Site owners |
| **Editor** | Content management, no billing/settings | Content team |
| **Member** | Frontend only (account, orders, bookings) | Customers |

## Admin Configuration

Configure auth settings in the admin panel:

1. Go to `/admin` → **Globals** → **Auth Settings**
2. Configure:
   - **Allow Registration**: Enable/disable public signup
   - **Require Email Verification**: Users must verify email
   - **Allow Guest Checkout**: Skip login for purchases
   - **Two-Factor Options**: Enable 2FA methods

## User Registration Flow

```
User visits /signup
        ↓
Fills registration form
        ↓
(If email verification enabled)
        ↓
User receives verification email
        ↓
Clicks verification link
        ↓
Account activated
```

## Using Auth in Components

### Check Login Status

```tsx
'use client'
import { useAuth } from '@bunyaan/asaas/providers'

function UserMenu() {
  const { user, isLoggedIn, logout } = useAuth()
  
  if (!isLoggedIn) {
    return <a href="/login">Sign In</a>
  }
  
  return (
    <div>
      <span>Welcome, {user.email}</span>
      <button onClick={logout}>Sign Out</button>
    </div>
  )
}
```

### Protect Pages

```tsx
'use client'
import { useAuth } from '@bunyaan/asaas/providers'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

function ProtectedPage() {
  const { isLoggedIn, isLoading } = useAuth()
  const router = useRouter()
  
  useEffect(() => {
    if (!isLoading && !isLoggedIn) {
      router.push('/login')
    }
  }, [isLoggedIn, isLoading])
  
  if (isLoading) return <div>Loading...</div>
  if (!isLoggedIn) return null
  
  return <div>Protected content</div>
}
```

### Auth Settings Context

```tsx
'use client'
import { useAuthSettings } from '@bunyaan/asaas/providers'

function SignupForm() {
  const { allowRegistration, requireEmailVerification } = useAuthSettings()
  
  if (!allowRegistration) {
    return <p>Registration is currently closed.</p>
  }
  
  // Show registration form
}
```

## Two-Factor Authentication

### Enable 2FA

1. Go to Auth Settings in admin
2. Enable desired 2FA methods:
   - **TOTP** (Authenticator app)
   - **Email OTP**
   - **Passkeys** (WebAuthn)

### User 2FA Setup

Users manage 2FA at `/account/security`:
1. Enable authenticator app
2. Scan QR code
3. Enter verification code
4. Save backup codes

### Force Admin 2FA

Require 2FA for admin panel access:

```typescript
asaasPlugin({
  auth: {
    forceAdminPanelTwoFactor: true,
  },
})
```

## Passkeys (WebAuthn)

Modern passwordless authentication using biometrics:

1. Enable passkeys in Auth Settings
2. Users register passkeys at `/account/security`
3. Login with fingerprint/face ID

Supported methods:
- **Touch ID / Face ID** (Apple devices)
- **Windows Hello** (Windows 10/11)
- **Android Biometrics** (fingerprint, face)
- **Security Keys** (YubiKey, etc.)

---

## Magic Link (Passwordless Email)

Let users sign in by clicking a link sent to their email — no password needed.

### Enable Magic Link

1. Go to Admin → Auth Settings
2. Enable **Magic Link Authentication**
3. Users see "Email me a login link" on the login page

### How It Works

```
User enters email on login page
        ↓
Clicks "Email me a login link"
        ↓
Receives email with secure link
        ↓
Clicks link → Instantly logged in
```

### Configuration

```typescript
asaasPlugin({
  plugins: {
    betterAuth: {
      magicLink: {
        enabled: true,
        expiresIn: 60 * 15, // 15 minutes
      },
    },
  },
})
```

---

## Phone / SMS Authentication

Allow users to sign in with their phone number via SMS OTP.

### Enable Phone Auth

1. Configure Twilio credentials:

```env
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_PHONE_NUMBER=+1234567890
```

2. Enable in Auth Settings → Allow Phone Login

### How It Works

```
User enters phone number
        ↓
Receives SMS with 6-digit code
        ↓
Enters code on verification page
        ↓
Logged in (account created if new)
```

---

## Custom Roles

Add custom roles:

```typescript
asaasPlugin({
  roles: {
    Manager: 'manager',
    Support: 'support',
  },
  canAccessAdminRoles: ['admin', 'editor', 'manager'],
})
```

### Role-Based Access

```typescript
asaasPlugin({
  collectionAccess: {
    products: {
      create: ({ req }) => req.user?.role === 'admin',
      update: ({ req }) => ['admin', 'editor'].includes(req.user?.role),
      delete: ({ req }) => req.user?.role === 'admin',
    },
  },
})
```

## Password Security

### Strength Validation

```tsx
'use client'
import { usePasswordStrength } from '@bunyaan/asaas/providers'

function PasswordInput({ value }) {
  const { score, feedback } = usePasswordStrength(value)
  
  return (
    <div>
      <input type="password" value={value} />
      <meter value={score} max={4} />
      <p>{feedback}</p>
    </div>
  )
}
```

### Forbidden Usernames

Asaas blocks common reserved usernames (admin, root, support, etc.). Customize in `forbiddenUsernames.json`.

## Social Login (SSO)

Enable sign-in with popular OAuth providers — no code required.

### Supported Providers

| Provider | Environment Variables |
|----------|----------------------|
| **Google** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| **GitHub** | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` |
| **Facebook** | `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET` |
| **Apple** | `APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET`, `APPLE_TEAM_ID`, `APPLE_KEY_ID` |
| **Twitter/X** | `TWITTER_CLIENT_ID`, `TWITTER_CLIENT_SECRET` |
| **Discord** | `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` |
| **LinkedIn** | `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` |

### Setup Example (Google)

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create OAuth 2.0 credentials
3. Set authorized redirect URI: `https://yourdomain.com/api/auth/callback/google`
4. Add to `.env`:

```env
GOOGLE_CLIENT_ID=123456789.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-...
```

5. Restart your app — Google login appears automatically on login/signup pages

### Multiple Providers

Add as many providers as you need:

```env
# Google
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...

# GitHub
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...

# Facebook
FACEBOOK_CLIENT_ID=...
FACEBOOK_CLIENT_SECRET=...
```

Each configured provider automatically appears as a login button.

## Session Management

Sessions are managed by Better Auth:
- Secure HTTP-only cookies
- Configurable expiration
- Automatic refresh

## Protected API Routes

```typescript
// src/app/api/protected/route.ts
import { getPayloadClient } from '@bunyaan/asaas/core'

export async function GET(req: Request) {
  const payload = await getPayloadClient()
  const { user } = await payload.auth({ req })
  
  if (!user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }
  
  // User is authenticated
  return Response.json({ data: 'secret' })
}
```

## Admin Login Protection

Hide the Payload admin panel entry, login, and first-admin signup pages from unauthenticated visitors and non-admin users by setting the optional `ADMIN_LOGIN_PROTECTION` environment variable to a secret passkey.

### Enable It

Add `ADMIN_LOGIN_PROTECTION` to your `.env` file (or deployment environment) using a strong random secret:

```env
ADMIN_LOGIN_PROTECTION=your-strong-random-passkey
```

### Environment Variable Values

| Value | Behavior |
|-------|----------|
| Unset, empty, or whitespace-only | **Disabled** (default) — `/admin`, `/admin/login`, and `/admin/create-first-user` work normally |
| `false`, `0`, `off`, `no` (case-insensitive) | **Disabled** |
| Any other non-empty value (recommended: strong random secret) | **Enabled** — value also acts as the `?pass=` unlock key |

### Access Rules When Enabled

Requests to `/admin`, `/admin/login`, and `/admin/create-first-user` (including trailing slashes and subpaths) are checked against the visitor's active session and optional passkey:

| Visitor | Result |
|---------|--------|
| Signed out (no session cookie, no `?pass=` or valid pass cookie) | Blocked — `307` redirect to `/` (`Cache-Control: no-store`) |
| Invalid, expired, or mismatched `?pass=` / session cookie | Blocked — `307` redirect to `/` (`Cache-Control: no-store`) |
| Supplies matching `?pass=<value>` on `/admin`, `/admin/login`, or `/admin/create-first-user` | Allowed — sets a 15-minute `HttpOnly` signed cookie (`Path=/admin`) and strips `?pass=` from the URL |
| Signed in without admin panel access (e.g. `member`) on `/admin/login` or `/admin/create-first-user` (no pass) | Blocked — `307` redirect to `/` (`Cache-Control: no-store`) |
| Signed in with admin panel access (e.g. `admin`, `editor`, or custom roles in `canAccessAdminRoles` / `canAccessAdmin`) | Allowed without `?pass=` |
| Status lookup error (transient failure) | **Fail closed** — `307` redirect to `/` |

### Sign-In Flows When Enabled

#### Option 1: Sign in via Frontend First (Recommended for Daily Use)
1. Admins and editors sign in on the frontend login page (`/login`).
2. Navigate to `/admin` normally — no `?pass=` query parameter required.

#### Option 2: Unlock Directly with `?pass=` (First-Admin Setup or Emergency Login)
Open any admin entry page with the configured passkey:

- `/admin?pass=your-strong-random-passkey`
- `/admin/login?pass=your-strong-random-passkey`
- `/admin/create-first-user?pass=your-strong-random-passkey`

Asaas validates `pass` in constant time, sets a short-lived HMAC-signed `HttpOnly` cookie (`asaas_admin_login_pass`, `SameSite=Lax`, `Path=/admin`, `Max-Age=900`, `Secure` on HTTPS), and immediately redirects to strip `?pass=` from the URL bar, browser history, and `Referer` header.

> **Security Tip:** Use a strong random string for `ADMIN_LOGIN_PROTECTION` (not simple values like `true` or `1`), because anyone who knows the value can unlock `/admin/login` or `/admin/create-first-user` via `?pass=`. Note that passing `?pass=` only unlocks the login/signup page itself — Payload's own authentication and role checks still guard the admin dashboard and data.

### How It Works (Defense in Depth)

- **Proxy layer (`@bunyaan/asaas/proxy`)**: Make sure `src/proxy.ts` exports `asaasProxy` (configured by default in apps scaffolded with `create-asaas-app`). When `ADMIN_LOGIN_PROTECTION` is active:
  - A matching single `?pass=` query parameter on any non-asset `/admin` route mints the 15-minute `asaas_admin_login_pass` HMAC-SHA256 cookie (the plaintext passkey is never stored in the cookie) and redirects to remove `pass` from the URL while preserving other query parameters.
  - Guests with no cookies and no valid pass cookie are redirected immediately to `/` without making a backend status request.
  - Requests with cookies (and no valid pass cookie) call `/api/maintenance-status` with cache bypass enabled so role demotions or sign-outs take effect immediately.
  - Responses include `Cache-Control: no-store` so browsers and CDNs do not cache redirects or unlock responses.
- **Server view layer (`LoginView`)**: Asaas's custom admin `LoginView` (which renders both the login form and the first-user registration form) performs the same check server-side—accepting a valid `?pass=`, a valid `asaas_admin_login_pass` cookie, or an authenticated admin-panel user (including Better Auth sessions)—so protection still applies even if `asaasProxy` is not wired up or you customize `routes.admin`.

> **Note:** Auth API endpoints (such as `/api/auth/*` and `/api/users/first-register`) are intentionally left intact so frontend login on `/login` continues working normally. Payload's separate built-in `/admin/create-first-user` view is guarded by `asaasProxy`, so keep `asaasProxy` enabled in `src/proxy.ts` for full coverage.

## Best Practices

1. **Enable email verification**: Prevents fake accounts
2. **Require strong passwords**: Use password strength meter
3. **Enable 2FA for admins**: Force 2FA for admin panel
4. **Protect `/admin/login` in production**: Set `ADMIN_LOGIN_PROTECTION=true` and sign in via `/login`
5. **Use passkeys**: Modern, secure authentication
6. **Audit user access**: Review roles and permissions regularly

## Learn More

- **[Better Auth Documentation](https://www.better-auth.com/docs)** — Full reference for the underlying auth library
- **[payload-better-auth Plugin](https://github.com/DelmarDigital/payload-better-auth)** — Payload CMS integration details

## Related

- [E-commerce Guide](./ecommerce.md) — Guest checkout
- [Bookings Guide](./bookings.md) — Guest booking
- [Notifications Guide](./notifications.md) — Auth email templates
- [Plugin Ecosystem Guide](./plugins.md) — All bundled plugins
