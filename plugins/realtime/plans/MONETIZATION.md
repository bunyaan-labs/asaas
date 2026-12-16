# Bunyaan Managed Cloud — Monetization & Business Guide

This document covers the business and financial aspects of the Bunyaan Managed Notification Cloud: push notification fundamentals, email & SMS reseller model, pricing strategy, and chat channel monetization.

---

## 1. Understanding Push Notifications (The Fundamentals)

Push delivery follows a **3-party handshake** — you do not send push notifications directly to a user's device:

```mermaid
sequenceDiagram
    autonumber
    actor User as User Browser / Device
    participant Gateway as Your Push Gateway (Dokploy)
    participant Vendor as Push Service (Apple / Google / Mozilla)

    Note over User,Vendor: Step 1: Device Registration
    User->>Vendor: Request Push Endpoint (via Browser Service Worker)
    Vendor-->>User: Returns PushSubscription (Unique URL + Encryption Keys)
    User->>Gateway: POST /v1/devices (Saves Endpoint to Database)

    Note over User,Vendor: Step 2: Sending a Notification
    Gateway->>Vendor: POST PushSubscription.endpoint (Signed with VAPID Key)
    Vendor-->>Gateway: HTTP 201 Created (Accepted for delivery)
    Vendor->>User: Wakes up OS & displays native Notification Banner
```

### Why You Don't Need Firebase or OneSignal

- **W3C Web Push & VAPID** is a vendor-neutral standard supported by Chrome, Firefox, Edge, and Safari (Desktop macOS + iOS 16.4+).
- **VAPID** allows cryptographic server identification using a public/private keypair.
- Chrome endpoints: `https://fcm.googleapis.com/...`. Safari endpoints: `https://push.apple.com/...`.
- **Apple, Google, and Mozilla do not charge fees** for Web Push via VAPID. Your only cost is server compute.

---

## 2. Email & SMS: The Reseller / Wholesale Model

### Why Reselling is Essential

- **Email**: Direct sending from Dokploy will get your IP blacklisted by Gmail, Outlook, Yahoo within days. Commercial deliverability requires warm dedicated IPs, PTR records, Feedback Loops, and SPF/DKIM alignment.
- **SMS**: Operating an SMS gateway requires direct carrier interconnects, shortcodes, and carrier compliance registrations.

By acting as a **Wholesaler / Reseller**, you provide a seamless experience while passing infrastructure complexity to top-tier providers.

### Recommended Providers

#### Email
| Provider | Best For | Cost |
| :--- | :--- | :--- |
| **Resend** (Recommended) | Developer UX, Domains API, React Email | $20/mo for 50,000 emails ($0.40/1,000) |
| **Amazon SES** | Maximum margins (90%+) | $0.10 per 1,000 emails |

#### SMS
| Provider | Best For | Cost |
| :--- | :--- | :--- |
| **Twilio** | Industry standard, Subaccounts API | ~$0.0079/SMS (US/Canada), $0.02-$0.05 international |
| **Telnyx** | Wholesale price leader (30-50% cheaper) | ~$0.004/SMS (US/Canada) |

---

## 3. Custom Domain Management (Anti-Spam & Deliverability)

When a subscriber (`brandstore.com`) sends order confirmations, they must come from `orders@brandstore.com` — not `notifications@yourplatform.com`.

### 4 Mandatory DNS Records

| Record | Purpose |
| :--- | :--- |
| **DKIM** | 3 CNAME records proving email legitimacy via cryptographic signature |
| **Return-Path (SPF)** | CNAME for bounce processing and 100% SPF pass |
| **DMARC** | TXT record instructing inbox providers how to handle unauthenticated messages |
| **MX** (Optional) | Catches incoming replies or unsubscribe requests |

### Automated Domain Verification Flow

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Tenant (Payload Admin Panel)
    participant Gateway as Your SaaS Gateway (Dokploy)
    participant Resend as Resend / SES API
    participant DNS as Tenant's DNS (Cloudflare / GoDaddy)

    Admin->>Gateway: Enters domain "acmestore.com"
    Gateway->>Resend: POST /domains (name: "acmestore.com")
    Resend-->>Gateway: Returns 3x DKIM CNAMEs + Return-Path CNAME
    Gateway-->>Admin: Displays clean DNS table with "Copy" buttons
    
    Admin->>DNS: Adds the CNAME records to their DNS provider
    Admin->>Gateway: Clicks "Verify DNS"
    Gateway->>Resend: POST /domains/:id/verify
    Resend-->>Gateway: Status: "verified"
    Gateway-->>Admin: 🟢 Domain Verified! Ready to send from @acmestore.com
```

---

## 4. SMS Regulations & Compliance

### United States & Canada (A2P 10DLC)
- Commercial SMS requires **A2P 10DLC Brand & Campaign** registration.
- Requires legal business entity name, EIN/tax ID, website with Privacy Policy, sample opt-in flow.
- **Best Practice**: Require business verification before unlocking SMS.

### Europe, UK & Middle East (GCC)
- Support **Alphanumeric Sender IDs** (SMS from `BRANDSTORE` instead of random number).
- Saudi Arabia (CITC) and UAE (TDRA) require sender name pre-registration.

---

## 5. Financial Engineering & Guaranteed Profitability

### Wholesale Cost Breakdown

#### Resend (Email)
- **Pro Base**: $20/month (includes 50,000 emails + unlimited custom domains)
- **Overage**: $0.40 per 1,000 emails ($0.0004/email)
- **Aggregate Advantage**: Resend bills pooled aggregate across all tenant domains. 10 Starter subscribers × 3,000 emails = 30,000 total stays within $20 base!

#### Telnyx (SMS)
- **Pay-As-You-Go**: No monthly subscription
- **US & Canada**: $0.004/SMS ($4.00 per 1,000)
- **International**: $0.025-$0.080 depending on country

### The 3 Golden Rules to Guarantee Profit

#### Rule 1: Use SMS Credit System (Never Raw SMS Count)
Because US SMS costs $0.004 while Germany/UAE costs $0.040 (10x more), define quotas in **Credits**:
- **1 SMS Credit = 1 US/Canada SMS**
- **5-8 SMS Credits = 1 International/EU/Middle East SMS**
- **Result**: Wholesale cost per credit stays constant at ~$0.004

#### Rule 2: Benefit from Breakage (Pooled Usage)
Industry-wide average consumption is **35-50% of allocated quota**.
- 10 Starter users × 10,000 email quota = 100,000 combined
- Actual usage: ~35,000-45,000 emails
- Your Resend bill: base $20 → **70%+ margins**

#### Rule 3: Hard Quotas + Prepaid Top-Up Packs (Zero Post-Paid Risk)
- Never allow negative balance or post-paid overage
- When quota reached: `HTTP 429 (Quota Exceeded)`
- Dashboard prompts **Prepaid Booster Pack** → **80% margin upfront**

---

## 6. Tier-by-Tier Financial Matrix

### Launch v1 Managed Catalog

| Metric | Free ($0) | Starter ($15) | Growth ($49) | Pro ($129) |
| :--- | :--- | :--- | :--- | :--- |
| **WebSockets** | 100K/mo | 10M/mo | 50M/mo | 250M/mo |
| **Web Push** | 5K/mo | 100K/mo | 1M/mo | 5M/mo |
| **Telegram** | 500/mo | 25K/mo | 100K/mo | 500K/mo |
| **WhatsApp** | 0 | 1K/mo | 5K/mo | 25K/mo |
| **Burst Rate** | 60/min | 600/min | 3K/min | 10K/min |
| **BYO Email/SMS** | Unlimited | Unlimited | Unlimited | Unlimited |

### Phase 2 Reseller Expansion (Email & SMS)

| Metric | Free | Starter | Growth |
| :--- | :--- | :--- | :--- |
| **Email (Resend)** | 200/mo (shared domain) | 10,000/mo + 1 custom domain | 40,000/mo + 3 custom domains |
| **SMS (Telnyx)** | 0 | 100 credits/mo | 500 credits/mo |
| **Worst-Case Cost (100%)** | ~$0.08 | ~$4.40 | ~$18.00 |
| **Est. Profit (40% breakage)** | Acquisition | 75-90% margin | 65-85% margin |

---

## 7. High-Margin Overage & Booster Packs

When subscribers exhaust monthly allocation, offer one-click top-ups:

### SMS Booster Packs (Telnyx)
| Pack | Price | Wholesale Cost | Profit | Margin |
| :--- | :--- | :--- | :--- | :--- |
| Starter Boost: 500 credits | $10 | $2.00 | $8.00 | **80%** |
| Pro Boost: 2,000 credits | $30 | $8.00 | $22.00 | **73%** |

### Email Booster Packs (Resend)
| Pack | Price | Wholesale Cost | Profit | Margin |
| :--- | :--- | :--- | :--- | :--- |
| Extra 20,000 emails | $15 | $8.00 | $7.00 | **47%** |

### WhatsApp Booster Packs
| Pack | Price | Wholesale Cost | Profit | Margin |
| :--- | :--- | :--- | :--- | :--- |
| 250 messages | $15 | $4.50 | $10.50 | **70%** |
| 1,000 messages | $45 | $18.00 | $27.00 | **60%** |

### Custom Branded Telegram Bot Add-on
- **Price**: $10/month
- **Wholesale Cost**: $0.00 (Telegram Bot API is free)
- **Profit**: $10.00 (**100% margin**)
- **Value**: Notifications arrive from `@TheirBrandBot` instead of shared platform bot

---

## 8. Chat & Bot Channels: Telegram & WhatsApp

Chat channels command the highest engagement rates:
- **Telegram & WhatsApp**: 90%+ open rates within 3 minutes (vs. ~20% for Email)
- **Rich UI**: Markdown, inline buttons, images, PDFs, location sharing
- **Economics**: Telegram delivers **100% free messages at $0.00 marginal cost**

### Channel Comparison

| Feature | SMS | Telegram Bot API | WhatsApp Business |
| :--- | :--- | :--- | :--- |
| **Delivery Cost** | $0.004-$0.08/message | **$0.00 (Free)** | ~$0.015-$0.045/conversation |
| **SaaS Margin** | 70-80% | **100%** | 60-70% |
| **Character Limit** | 160 chars | 4,096 chars | 1,024 chars (templates) |
| **Rich Media** | MMS required ($$$) | Native inline keyboards | Quick reply buttons, CTAs |
| **Compliance** | US 10DLC registration | Zero hurdles | Meta Business verification |

### Shared Bot vs. Custom Bot Model

#### Shared Platform Bot (Included in Starter & Growth)
- One official bot (`@BunyaanNotificationsBot`)
- Deep links with tenant ID: `https://t.me/BunyaanNotificationsBot?start=auth_{tenantId}_{userId}`
- Brand name displayed in message titles
- **Cost to You**: $0.00

#### Custom Branded Bot Add-on ($10/month)
- Business owner creates their own bot via `@BotFather`
- Pastes token into Payload CMS settings
- All notifications arrive under their brand identity
- **Wholesale Cost**: $0.00 → **100% profit margin**

### WhatsApp Business Considerations

#### 24-Hour Customer Service Window
1. **User-Initiated**: 24-hour window opens for freeform text and rich media
2. **Business-Initiated**: Must use pre-approved message templates

#### Template Categories
| Category | Use Case | Cost |
| :--- | :--- | :--- |
| **UTILITY** | Order confirmation, appointment reminder, billing | ~$0.015-$0.025/window |
| **AUTHENTICATION** | OTPs, 2FA verification | Low |
| **MARKETING** | Promotions, abandoned cart, discounts | ~$0.035-$0.075/conversation |

#### WhatsApp Credit Accounting
- **1 Utility WhatsApp = 4 SMS Credits** (~$0.016 wholesale)
- Gateway checks credit balance, deducts atomically, dispatches template

---

## 9. Production Maintenance & Scale

| Concern | Implementation |
| :--- | :--- |
| **Dead Push Token Pruning** | BullMQ worker intercepts `HTTP 410/404`, auto-deletes from Postgres |
| **Telegram User Blocks** | Catch `HTTP 403 (bot blocked)`, mark `isActive = false` |
| **WhatsApp Delivery Webhooks** | Listen for `whatsapp.message.delivered/read` via Telnyx webhooks |
| **Email Bounce/Complaint** | Webhook endpoint for `email.bounced/complained`, auto-suppress addresses |
| **Telecom Balance Alerts** | Automated alert when Telnyx/Twilio balance < $50 |
| **Health Monitoring** | Dokploy container health checks, Traefik access logs for latency/queue depth |
