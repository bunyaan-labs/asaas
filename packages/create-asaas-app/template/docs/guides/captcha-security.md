# CAPTCHA & Bot Prevention

This guide covers bot prevention and CAPTCHA integration in Asaas using Google reCAPTCHA Enterprise and Cloudflare Turnstile.

## Out-of-the-Box

Asaas includes built-in support for two industry-leading CAPTCHA services:

| Provider | Type | Privacy | Challenges |
|----------|------|---------|------------|
| **Google reCAPTCHA Enterprise** | Score-based | Standard tracking | Invisible (no puzzles) |
| **Cloudflare Turnstile** | Privacy-first | No tracking | Invisible or managed |

Both are configured entirely from the admin panel—no code changes required. The system automatically:
- Injects CAPTCHA scripts only when enabled
- Encrypts secret keys at rest (AES-256-GCM)
- Verifies tokens server-side before accepting form submissions
- Gracefully degrades when services are unavailable

## Architecture

```
Admin Panel (enable + keys)
       │
       ▼
AppSettings Provider (public keys → frontend)
       │
       ├──► Frontend Provider (loads script, exposes hook)
       │           │
       │           └──► useReCaptcha() / useTurnstile()
       │                       │
       │                       └──► token sent in request header
       │
       └──► Server Service (verifies token with provider API)
```

## Admin Configuration

### Google reCAPTCHA Enterprise

Navigate to: **Admin → Website Settings → Google Services → reCAPTCHA Enterprise**

| Field | Description |
|-------|-------------|
| **Enable Google reCAPTCHA** | Master on/off switch |
| **Project ID** | Your Google Cloud project ID |
| **API Key** | Google Cloud API key (encrypted at rest) |
| **Site Key** | Public site key for browser script |

**Setup steps:**
1. Create a project in [Google Cloud Console](https://console.cloud.google.com/)
2. Enable the **reCAPTCHA Enterprise API**
3. Create an **API Key** (restrict to reCAPTCHA Enterprise API)
4. In reCAPTCHA Enterprise console, create a **site key** (Web, score-based)
5. Enter all keys in Website Settings

### Cloudflare Turnstile

Navigate to: **Admin → Website Settings → Google Services → Cloudflare Turnstile**

| Field | Description |
|-------|-------------|
| **Enable Cloudflare Turnstile** | Master on/off switch |
| **Site Key** | Public site key for widget |
| **Secret Key** | Server verification key (encrypted at rest) |

**Setup steps:**
1. Log into [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Turnstile**
2. Click **Add Site** and select **Managed** widget mode
3. Copy **Site Key** and **Secret Key**
4. Enter both in Website Settings

## Frontend Integration

Both providers are automatically mounted by `<AsaasLayout>` and load scripts only when enabled.

### Google reCAPTCHA

```tsx
'use client'

import { useReCaptcha } from '@bunyaan/asaas/providers'

export function ContactForm() {
  const { executeRecaptcha, isRecaptchaEnabled } = useReCaptcha()

  const onSubmit = async (data: FormData) => {
    // Execute invisible challenge
    const token = isRecaptchaEnabled 
      ? await executeRecaptcha('submit') 
      : null

    await fetch('/api/contacts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'X-Recaptcha-Token': token } : {}),
      },
      body: JSON.stringify(data),
    })
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      {/* form fields */}
    </form>
  )
}
```

### Cloudflare Turnstile

Turnstile uses explicit rendering—no visible widget appears. The hook programmatically renders a hidden widget, waits for the token, then cleans up.

```tsx
'use client'

import { useTurnstile } from '@bunyaan/asaas/providers'

export function SignupForm() {
  const { executeTurnstile, isTurnstileEnabled } = useTurnstile()

  const onSubmit = async (data: FormData) => {
    // Execute hidden challenge
    const token = isTurnstileEnabled 
      ? await executeTurnstile() 
      : null

    await fetch('/api/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'X-Turnstile-Token': token } : {}),
      },
      body: JSON.stringify(data),
    })
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      {/* form fields */}
    </form>
  )
}
```

## Server-Side Verification

Verification services are server-only modules. Import them in Payload hooks, Route Handlers, or Server Actions.

### Check Configuration Status

```typescript
import { 
  isRecaptchaConfigured, 
  verifyRecaptcha 
} from '@bunyaan/asaas/services'
import { 
  isTurnstileConfigured, 
  verifyCloudflareTurnstile 
} from '@bunyaan/asaas/services'

// Check if services are active
const recaptchaActive = await isRecaptchaConfigured()
const turnstileActive = await isTurnstileConfigured()
```

### Verify in Payload Hooks

```typescript
import { CollectionConfig } from 'payload'
import { 
  verifyRecaptcha, 
  isRecaptchaConfigured 
} from '@bunyaan/asaas/services'

export const Contacts: CollectionConfig = {
  slug: 'contacts',
  hooks: {
    beforeValidate: [
      async ({ data, req }) => {
        // Only verify on creation
        if (req.method !== 'POST') return data

        const isActive = await isRecaptchaConfigured()
        if (isActive) {
          const token = req.headers.get('x-recaptcha-token')
          const isValid = await verifyRecaptcha(token, 'submit')
          
          if (!isValid) {
            throw new Error('CAPTCHA verification failed')
          }
        }

        return data
      },
    ],
  },
  // ... fields
}
```

### Verify Both Providers

```typescript
async function verifyCaptcha(req: Request): Promise<boolean> {
  // Try reCAPTCHA first
  const isRecaptchaActive = await isRecaptchaConfigured()
  if (isRecaptchaActive) {
    const token = req.headers.get('x-recaptcha-token')
    return await verifyRecaptcha(token, 'submit')
  }

  // Fall back to Turnstile
  const isTurnstileActive = await isTurnstileConfigured()
  if (isTurnstileActive) {
    const token = req.headers.get('x-turnstile-token')
    return await verifyCloudflareTurnstile(token)
  }

  // No CAPTCHA configured - allow through
  return true
}
```

## Verification Logic

### reCAPTCHA Enterprise Scoring

reCAPTCHA returns a score from 0.0 to 1.0:

| Score | Classification | Default Outcome |
|-------|----------------|-----------------|
| 0.9 – 1.0 | Very likely human | ✅ Pass |
| 0.5 – 0.8 | Probably human | ✅ Pass |
| 0.0 – 0.4 | Suspicious / bot | ❌ Fail |

The verification also checks:
- `tokenProperties.valid` must be `true`
- `tokenProperties.action` must match expected action
- `riskAnalysis.score` must be ≥ 0.5

### Turnstile Verification

Turnstile returns a simple pass/fail:

| Response | Outcome |
|----------|---------|
| `success: true` | ✅ Pass |
| `success: false` | ❌ Fail (error codes logged) |

## Key Security

Sensitive keys are encrypted at rest using AES-256-GCM before storage:

**Encrypted fields:**
- `recaptcha.apiKey`
- `cloudflareTurnstile.secretKey`
- `payments.stripe.secretKey`
- `payments.stripe.webhookSecret`
- `payments.paypal.clientSecret`

**Required environment variable:**
```env
FIELD_ENCRYPTION_KEY=<64 hex characters>
# Generate with: openssl rand -hex 32
```

**Public settings exposure:**
Only public keys are sent to the browser via `PublicAppSettings`:

```typescript
// What the browser receives
{
  recaptcha: {
    enabled: true,
    siteKey: 'xxx',      // Public - safe
    projectId: 'xxx',    // Public - safe
    // apiKey is NEVER exposed
  },
  cloudflareTurnstile: {
    enabled: true,
    siteKey: 'xxx',      // Public - safe
    // secretKey is NEVER exposed
  }
}
```

## Built-in Protection

Asaas automatically protects these endpoints:

| Endpoint/Collection | Protection |
|---------------------|------------|
| `contacts` collection | reCAPTCHA on form submission |
| Newsletter subscribe | CAPTCHA + rate limiting |
| User registration | CAPTCHA (when enabled) |
| Password reset | CAPTCHA + rate limiting |

## Graceful Degradation

Both services handle failures gracefully:

| Scenario | Behavior |
|----------|----------|
| Service not configured | `isXxxConfigured()` returns `false`, verification skipped |
| Token missing | Logs warning, returns `false` |
| Provider API unreachable | Logs error, returns `false` |
| `RECAPTCHA_ENFORCED=false` | reCAPTCHA immediately returns `true` |

## Development Bypass

For local development and E2E testing:

```env
# .env.local
RECAPTCHA_ENFORCED=false
```

This skips reCAPTCHA verification entirely. For Turnstile, simply uncheck the Enable checkbox in the admin panel.

> ⚠️ **Never disable enforcement in production**

## Choosing a Provider

| Factor | reCAPTCHA Enterprise | Cloudflare Turnstile |
|--------|---------------------|----------------------|
| **Privacy** | Standard Google tracking | No user tracking |
| **User experience** | Invisible (score-based) | Invisible or managed |
| **Cost** | Pay per assessment | Free tier available |
| **Analytics** | Detailed risk analysis | Basic pass/fail |
| **Setup complexity** | More steps (GCP project) | Simpler |

**Recommendation:** Use Turnstile for privacy-conscious sites. Use reCAPTCHA Enterprise when you need detailed bot analytics or are already in the Google Cloud ecosystem.

## Related Guides

- [Authentication](./authentication.md) - User authentication and 2FA
- [Privacy & Compliance](./privacy-compliance.md) - GDPR and data handling
- [API Routes](./api-routes.md) - Protecting custom endpoints
