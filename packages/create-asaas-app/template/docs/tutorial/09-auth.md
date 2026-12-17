← [Back to Documentation](../README.md)

---

# Part 9: User Authentication

Let's enable patient accounts so users can register and manage their bookings.

## Configure Auth Settings

1. Go to `/admin` → **Globals** → **Auth Settings**
2. Configure:
   - **Allow Registration**: ✅ Enabled
   - **Require Email Verification**: ✅ Enabled (recommended)
   - **Allow Guest Booking**: ✅ Enabled (for quick bookings)
   - **Allow Guest Checkout**: ✅ Enabled

3. Save

## Email Configuration

For email verification to work, configure SMTP in `.env`:

```env
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=your-email@example.com
SMTP_PASS=your-password
SMTP_FROM_EMAIL=noreply@brightsmile.com
SMTP_FROM_NAME="Bright Smile Clinic"
```

For development without email, you can disable **Require Email Verification**.

## Test Registration Flow

1. Visit [http://localhost:3030/signup](http://localhost:3030/signup)
2. Fill in:
   - Name
   - Email
   - Password
3. Click **Sign Up**
4. If email verification is on:
   - Check email for verification link
   - Click link to verify
5. You're logged in!

## Test Login Flow

1. Visit [http://localhost:3030/login](http://localhost:3030/login)
2. Enter credentials
3. Click **Sign In**
4. Redirected to account dashboard

## Account Dashboard

After login, users can access:

| Page | URL | Purpose |
|------|-----|---------|
| Dashboard | `/account` | Overview |
| Profile | `/profile` | Edit personal info |
| Bookings | `/bookings` | View appointments |
| Security | `/account/security` | Password, 2FA |

## User Roles

By default, registered users get the **Member** role:

| Role | Access |
|------|--------|
| Member | Frontend only (account, bookings) |
| Editor | Admin panel (content only) |
| Admin | Full admin access |

## Enable Two-Factor Authentication (Optional)

For extra security:

1. Go to **Auth Settings**
2. Enable **TOTP** (authenticator app)
3. Users can enable 2FA at `/account/security`

## Password Requirements

Configure password policy in Auth Settings:
- Minimum length
- Require uppercase, number, symbol

## Forgot Password Flow

1. Visit [http://localhost:3030/forgot-password](http://localhost:3030/forgot-password)
2. Enter email
3. Receive reset link
4. Click link, enter new password

## Logged-In User Experience

When logged in, users see:
- Their name in header
- Quick access to account
- Logout option
- Personalized booking experience

## Booking as Logged-In User

When a logged-in user books:
1. Contact details are pre-filled
2. Booking links to their account
3. They can view it at `/bookings`

## Protect Routes (In Custom Code)

If you build custom pages:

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
      router.push('/login?redirect=/protected-page')
    }
  }, [isLoggedIn, isLoading])

  if (isLoading || !isLoggedIn) {
    return <div>Loading...</div>
  }

  return <div>Protected content</div>
}
```

## Admin User Management

Manage users in admin:

1. Go to `/admin` → **Collections** → **Users**
2. View all registered users
3. Edit user details
4. Change roles if needed
5. Reset passwords

## What We've Done

✅ Enabled user registration  
✅ Configured email verification  
✅ Set up login/logout  
✅ Tested account dashboard  
✅ Enabled password reset  
✅ Understood user roles

## Security Checklist

- ✅ Email verification enabled
- ✅ Strong password requirements
- ✅ 2FA available (optional)
- ✅ Secure session handling (automatic)
- ✅ CSRF protection (automatic)

## Next Step

Let's create custom branded UI blocks for our booking and checkout flows.

→ [Part 11: Custom Booking Block](./11-custom-booking-block.md)

---

← [Back to Documentation](../README.md)
