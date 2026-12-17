[← Back to Feature Guides](../README.md#-feature-guides)

---

# Privacy & Compliance

Cookie consent, GDPR compliance, and privacy controls in your Asaas application.

---

## Built-in Privacy Features

Asaas includes comprehensive privacy tools to help you comply with GDPR, CCPA, and other privacy regulations — all configurable from the admin panel.

**Key features:**
- **Cookie Consent Banner**: Customizable, multi-language consent UI
- **Granular Consent**: Separate consent for analytics, marketing, etc.
- **Data Export**: User data portability (GDPR Article 20)
- **Data Deletion**: Right to erasure (GDPR Article 17)
- **Consent Logging**: Audit trail of all consent actions
- **Privacy Policy Builder**: Template-based policy generation

---

## What's Included Out-of-the-Box

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **Cookie Banner** | Consent popup with accept/reject | Admin → Privacy Settings |
| **Consent Categories** | Essential, Analytics, Marketing, Personalization | Admin configurable |
| **Consent Storage** | Remember user preferences | LocalStorage + Server |
| **Policy Pages** | Privacy Policy, Cookie Policy, Terms | Pre-built templates |
| **Data Export** | User can download their data | Account page |
| **Data Deletion** | User can request deletion | Account page |
| **Consent Audit** | Log of all consent actions | Admin panel |
| **DNT Support** | Respect Do Not Track header | Automatic |

**To configure:** Admin → Globals → Privacy Settings

**To customize:** Override banner component, add custom consent categories

**To disable:** Set `plugins.privacy: false` in `asaasPlugin` config

---

## Cookie Consent Banner

### Banner Configuration

Configure via admin panel:

1. Go to `/admin` → **Globals** → **Privacy Settings**
2. Configure banner:
   - **Position**: Bottom, top, or center modal
   - **Style**: Minimal, detailed, or custom
   - **Button text**: Accept, Reject, Customize
   - **Policy link**: Link to cookie policy
   - **Logo**: Optional banner logo

### Consent Categories

| Category | Purpose | Default |
|----------|---------|---------|
| **Essential** | Site functionality (always enabled) | Required |
| **Analytics** | Usage tracking, performance | Opt-in |
| **Marketing** | Ads, remarketing, email tracking | Opt-in |
| **Personalization** | Recommendations, preferences | Opt-in |

### Code Configuration

```typescript
asaasPlugin({
  privacy: {
    cookieConsent: {
      enabled: true,
      position: 'bottom', // 'bottom', 'top', 'modal'
      
      // Consent categories
      categories: {
        essential: {
          enabled: true,
          readOnly: true, // Can't be disabled
          cookies: ['session', 'csrf', 'locale'],
        },
        analytics: {
          enabled: true,
          default: false, // Opt-in
          cookies: ['_ga', '_gid', 'asaas_analytics'],
        },
        marketing: {
          enabled: true,
          default: false,
          cookies: ['_fbp', '_gcl_au'],
        },
        personalization: {
          enabled: true,
          default: false,
          cookies: ['preferences', 'recent_views'],
        },
      },
      
      // Cookie settings
      consentCookie: {
        name: 'asaas_consent',
        expiryDays: 365,
      },
    },
  },
})
```

### Banner Component

The banner is included automatically in `AsaasLayout`. Customize:

```tsx
import { CookieBanner } from '@bunyaan/asaas/privacy'

<CookieBanner
  position="bottom"
  theme="dark"
  onAcceptAll={() => {/* custom handler */}}
  onReject={() => {/* custom handler */}}
/>
```

### Programmatic Consent

```typescript
import { 
  hasConsent, 
  grantConsent, 
  revokeConsent,
  getConsentStatus,
} from '@bunyaan/asaas/privacy'

// Check consent
if (hasConsent('analytics')) {
  initAnalytics()
}

// Grant consent programmatically
grantConsent('marketing')

// Revoke consent
revokeConsent('analytics')

// Get all consent status
const status = getConsentStatus()
// { essential: true, analytics: false, marketing: true, personalization: false }
```

### React Hook

```tsx
'use client'
import { useConsent } from '@bunyaan/asaas/privacy'

function AnalyticsLoader() {
  const { analytics } = useConsent()
  
  useEffect(() => {
    if (analytics) {
      loadAnalytics()
    }
  }, [analytics])
  
  return null
}
```

### Consent Events

```typescript
import { onConsentChange } from '@bunyaan/asaas/privacy'

onConsentChange((consent) => {
  if (consent.analytics) {
    // Load analytics
  } else {
    // Remove analytics cookies
  }
  
  if (consent.marketing) {
    // Load marketing scripts
  }
})
```

---

## GDPR Compliance

### Data Subject Rights

Asaas helps implement GDPR data subject rights:

| Right | Implementation | Location |
|-------|----------------|----------|
| **Right to Access** (Art. 15) | Data export | Account → Privacy |
| **Right to Rectification** (Art. 16) | Profile editing | Account → Profile |
| **Right to Erasure** (Art. 17) | Deletion request | Account → Privacy |
| **Right to Portability** (Art. 20) | JSON/CSV export | Account → Privacy |
| **Right to Object** (Art. 21) | Consent withdrawal | Cookie settings |

### Data Export

Users can export their data:

1. Go to `/account/privacy`
2. Click **Download My Data**
3. Receive JSON file with all personal data

**Exported data includes:**
- Profile information
- Orders and transactions
- Bookings and appointments
- Reviews and ratings
- Activity history
- Consent records

### Programmatic Export

```typescript
import { exportUserData } from '@bunyaan/asaas/privacy'

const data = await exportUserData({
  userId: user.id,
  format: 'json', // or 'csv'
  include: ['profile', 'orders', 'bookings', 'activity'],
})
```

### Data Deletion

Users can request account deletion:

1. Go to `/account/privacy`
2. Click **Delete My Account**
3. Confirm with password
4. Account scheduled for deletion (grace period)

**Deletion process:**
1. User requests deletion
2. Confirmation email sent
3. 14-day grace period (configurable)
4. Data anonymized or deleted
5. Confirmation email sent

### Programmatic Deletion

```typescript
import { requestDataDeletion, processDataDeletion } from '@bunyaan/asaas/privacy'

// User requests deletion
await requestDataDeletion({
  userId: user.id,
  reason: 'User requested', // optional
})

// Admin processes deletion (after grace period)
await processDataDeletion({
  userId: user.id,
  mode: 'anonymize', // or 'delete'
})
```

### Data Retention

Configure automatic data cleanup:

```typescript
asaasPlugin({
  privacy: {
    dataRetention: {
      // Delete inactive accounts
      inactiveAccounts: {
        enabled: true,
        periodDays: 730, // 2 years
        warningDays: 30, // Email warning before deletion
      },
      
      // Analytics data
      analytics: {
        periodDays: 90,
      },
      
      // Session data
      sessions: {
        periodDays: 30,
      },
      
      // Order data (may need longer for legal)
      orders: {
        periodDays: 2555, // 7 years
        anonymize: true, // Anonymize instead of delete
      },
    },
  },
})
```

---

## Consent Audit Log

Track all consent actions for compliance.

### Viewing Audit Log

```
/admin → Privacy → Consent Audit Log
```

Shows:
- **Timestamp**: When consent was given/withdrawn
- **User**: User ID or anonymous identifier
- **Action**: Granted, revoked, updated
- **Categories**: Which categories changed
- **Source**: Banner, settings page, API
- **IP Address**: Anonymized
- **User Agent**: Browser information

### Audit Log Retention

```typescript
asaasPlugin({
  privacy: {
    auditLog: {
      enabled: true,
      retentionDays: 1095, // 3 years
    },
  },
})
```

### Export Audit Log

```typescript
import { exportConsentAuditLog } from '@bunyaan/asaas/privacy'

const log = await exportConsentAuditLog({
  startDate: '2024-01-01',
  endDate: '2024-12-31',
  format: 'csv',
})
```

---

## Privacy Policy Builder

Generate privacy policy from templates.

### Using the Builder

1. Go to `/admin` → **Privacy** → **Policy Builder**
2. Fill in your details:
   - Company name and contact
   - Data collected
   - Third-party services used
   - Data retention periods
3. Generate policy
4. Review and publish

### Policy Templates

| Template | Purpose |
|----------|---------|
| **Privacy Policy** | Main privacy policy |
| **Cookie Policy** | Cookie usage details |
| **Terms of Service** | Terms and conditions |
| **Data Processing Agreement** | For B2B customers |

### Programmatic Policy Generation

```typescript
import { generatePrivacyPolicy } from '@bunyaan/asaas/privacy'

const policy = generatePrivacyPolicy({
  companyName: 'Acme Inc.',
  contactEmail: 'privacy@acme.com',
  dataCollected: ['email', 'name', 'purchase_history'],
  thirdParties: ['Stripe', 'Google Analytics'],
  retentionPeriod: '2 years',
  locale: 'en',
})
```

---

## Cookie Management

### Cookie Declaration

Document all cookies used:

```typescript
asaasPlugin({
  privacy: {
    cookies: {
      declaration: [
        {
          name: 'session',
          category: 'essential',
          purpose: 'User authentication',
          expiry: 'Session',
          provider: 'First-party',
        },
        {
          name: '_ga',
          category: 'analytics',
          purpose: 'Google Analytics tracking',
          expiry: '2 years',
          provider: 'Google',
        },
        {
          name: '_fbp',
          category: 'marketing',
          purpose: 'Facebook advertising',
          expiry: '3 months',
          provider: 'Facebook',
        },
      ],
    },
  },
})
```

### Cookie Cleanup

Automatically remove cookies when consent is revoked:

```typescript
import { cleanupCookies } from '@bunyaan/asaas/privacy'

// Called automatically on consent revoke
cleanupCookies({
  categories: ['marketing', 'analytics'],
})
```

### Third-Party Script Blocking

Block scripts until consent is given:

```tsx
import { ConditionalScript } from '@bunyaan/asaas/privacy'

// Only loads when marketing consent is given
<ConditionalScript
  category="marketing"
  src="https://connect.facebook.net/en_US/fbevents.js"
/>

// Or use the hook
const { marketing } = useConsent()
{marketing && <Script src="..." />}
```

---

## Regional Compliance

### GDPR (EU)

Enabled by default for EU visitors:

```typescript
asaasPlugin({
  privacy: {
    gdpr: {
      enabled: true,
      regions: ['EU', 'EEA', 'UK'],
    },
  },
})
```

### CCPA (California)

California Consumer Privacy Act support:

```typescript
asaasPlugin({
  privacy: {
    ccpa: {
      enabled: true,
      showDoNotSell: true, // "Do Not Sell My Info" link
    },
  },
})
```

### LGPD (Brazil)

Brazilian data protection law:

```typescript
asaasPlugin({
  privacy: {
    lgpd: {
      enabled: true,
      regions: ['BR'],
    },
  },
})
```

### Geo-Detection

Automatically apply correct regulations:

```typescript
asaasPlugin({
  privacy: {
    geoDetection: {
      enabled: true,
      fallback: 'gdpr', // Default to strictest
    },
  },
})
```

---

## User Privacy Controls

### Privacy Settings Page

Built-in page at `/account/privacy`:

- View consent preferences
- Update consent choices
- Download personal data
- Request account deletion
- View data usage

### Embedding Privacy Controls

```tsx
import { 
  PrivacyControls, 
  DataExportButton, 
  DeleteAccountButton,
  ConsentManager,
} from '@bunyaan/asaas/privacy'

function AccountPrivacyPage() {
  return (
    <div>
      <h1>Privacy Settings</h1>
      
      {/* Consent preferences */}
      <ConsentManager />
      
      {/* Data export */}
      <DataExportButton />
      
      {/* Account deletion */}
      <DeleteAccountButton />
    </div>
  )
}
```

---

## Admin Privacy Tools

### Data Subject Requests

Handle requests in admin:

```
/admin → Privacy → Data Requests
```

- View pending requests
- Process data exports
- Approve deletions
- Send responses

### Privacy Dashboard

Overview of privacy metrics:

| Metric | Description |
|--------|-------------|
| **Consent Rate** | % of visitors who accept |
| **Category Breakdown** | Consent per category |
| **Pending Requests** | Data requests to process |
| **Deletions Processed** | Accounts deleted |

---

## Integration with Third Parties

### Google Tag Manager

Integrate with GTM consent mode:

```typescript
asaasPlugin({
  privacy: {
    integrations: {
      gtm: {
        enabled: true,
        containerId: 'GTM-XXXXXX',
        consentMode: true, // Use GTM consent mode
      },
    },
  },
})
```

### OneTrust / Cookiebot

If using external consent management:

```typescript
asaasPlugin({
  privacy: {
    external: {
      provider: 'onetrust', // or 'cookiebot'
      // Disable built-in banner
      cookieConsent: {
        enabled: false,
      },
      // Sync with external consent
      syncConsent: true,
    },
  },
})
```

---

## Configuration Reference

```typescript
asaasPlugin({
  privacy: {
    // Cookie consent
    cookieConsent: {
      enabled: true,
      position: 'bottom',
      categories: { /* ... */ },
    },
    
    // Data retention
    dataRetention: {
      analytics: { periodDays: 90 },
      sessions: { periodDays: 30 },
    },
    
    // Audit logging
    auditLog: {
      enabled: true,
      retentionDays: 1095,
    },
    
    // Regional compliance
    gdpr: { enabled: true },
    ccpa: { enabled: true },
    
    // Privacy policy
    policyBuilder: {
      enabled: true,
    },
    
    // User controls
    userControls: {
      dataExport: true,
      dataDeletion: true,
      gracePeriodDays: 14,
    },
  },
})
```

---

## Best Practices

1. **Default to privacy**: Use opt-in, not opt-out
2. **Be transparent**: Clearly explain data usage
3. **Make it easy**: Simple consent UI, easy opt-out
4. **Respect choices**: Actually honor consent preferences
5. **Document everything**: Keep audit logs
6. **Regular review**: Update policies as needed
7. **Train staff**: Ensure team understands obligations

## Related

- [Analytics Guide](./analytics.md) — Privacy-first analytics
- [Authentication Guide](./authentication.md) — User data handling
- [Notifications Guide](./notifications.md) — Email consent

---

[← Back to Feature Guides](../README.md#-feature-guides)
