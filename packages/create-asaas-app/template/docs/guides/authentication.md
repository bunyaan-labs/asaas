← [Back to Documentation](../README.md)

---

# Authentication

Configure user authentication, roles, and security in Asaas.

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

Modern passwordless authentication:

1. Enable passkeys in Auth Settings
2. Users register passkeys at `/account/security`
3. Login with fingerprint/face ID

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

## Social Login

Configure OAuth providers in Auth Settings:
- Google
- GitHub
- Facebook

Environment variables required:
```env
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
```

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

## Best Practices

1. **Enable email verification**: Prevents fake accounts
2. **Require strong passwords**: Use password strength meter
3. **Enable 2FA for admins**: Force 2FA for admin panel
4. **Use passkeys**: Modern, secure authentication
5. **Audit user access**: Review roles and permissions regularly

## Related

- [E-commerce Guide](./ecommerce.md) — Guest checkout
- [Bookings Guide](./bookings.md) — Guest booking

---

← [Back to Documentation](../README.md)
