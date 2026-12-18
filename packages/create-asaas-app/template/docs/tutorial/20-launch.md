← [Back to Documentation](../README.md)

---

# Lesson 20: Launch to Production

Congratulations! Let's deploy your clinic website to production.

## Pre-Launch Checklist

### Content
- [ ] All pages created and published
- [ ] Content translated to all languages
- [ ] Images uploaded and optimized
- [ ] SEO meta titles and descriptions set
- [ ] Contact information accurate

### Configuration
- [ ] Site name and logo configured
- [ ] All currencies enabled
- [ ] Exchange rates set (if static)
- [ ] Payment gateway in LIVE mode
- [ ] Email (SMTP) configured

### Services & Booking
- [ ] All services created and priced
- [ ] Doctors/resources added
- [ ] Schedules configured
- [ ] Holiday exceptions added

### Security
- [ ] Strong admin password
- [ ] Email verification enabled
- [ ] 2FA enabled for admins (optional)

## Production Environment Variables

Create `.env.production`:

```env
# Server
NODE_ENV=production
PORT=3030
NEXT_PUBLIC_SERVER_URL=https://brightsmile-clinic.com

# Database (use managed MongoDB like Atlas)
DATABASE_URL=mongodb+srv://user:password@cluster.mongodb.net/bright-smile?retryWrites=true

# Security (use strong random strings)
PAYLOAD_SECRET=generate-a-32-character-random-string-here
BETTER_AUTH_SECRET=another-32-character-random-string-here
BETTER_AUTH_ALLOWED_HOSTS=brightsmile-clinic.com
PREVIEW_SECRET=your-preview-secret
CRON_SECRET=your-cron-secret

# Email
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=your-sendgrid-api-key
SMTP_FROM_EMAIL=noreply@brightsmile-clinic.com
SMTP_FROM_NAME="Bright Smile Clinic"

# Stripe (LIVE keys!)
STRIPE_SECRET_KEY=sk_live_your_live_secret_key
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_your_live_publishable_key
STRIPE_WEBHOOK_SECRET=whsec_your_live_webhook_secret

# Cloud Storage (Cloudflare R2 or AWS S3)
S3_ENDPOINT=https://account-id.r2.cloudflarestorage.com
S3_BUCKET_NAME=bright-smile-media
S3_ACCESS_KEY=your-access-key
S3_SECRET_KEY=your-secret-key
S3_REGION=auto
NEXT_PUBLIC_S3_URL=https://cdn.brightsmile-clinic.com
```

## Build for Production

```bash
pnpm build
```

This creates an optimized production build.

## Deploy Options

### Option A: Dokploy (Recommended)

1. Push code to GitHub/GitLab
2. Create Dokploy application
3. Configure:
   - Build Type: Dockerfile
   - Port: 3030
4. Add environment variables
5. Deploy

See [Deployment Guide](../getting-started/04-deployment.md) for details.

### Option B: Docker

```bash
# Build image
docker build -t bright-smile-clinic .

# Run container
docker run -d \
  --name bright-smile \
  -p 3030:3030 \
  --env-file .env.production \
  bright-smile-clinic
```

### Option C: Vercel/Railway

Deploy as a standard Next.js app:
- Connect repository
- Set environment variables
- Deploy

Note: Ensure your database and storage are externally accessible.

## Domain & SSL

1. Purchase domain (e.g., brightsmile-clinic.com)
2. Point DNS to your server
3. Configure SSL (Let's Encrypt via Dokploy, or manually)
4. Update `NEXT_PUBLIC_SERVER_URL` to your domain

## Configure Production Webhook

1. Go to Stripe Dashboard (LIVE mode)
2. Add webhook endpoint: `https://brightsmile-clinic.com/api/stripe-webhook`
3. Select events
4. Update `STRIPE_WEBHOOK_SECRET`

## Seed Production Data (Optional)

If starting with fresh database:

```bash
# Inside container or server
pnpm seed --pages
```

## Post-Launch Verification

After deployment, verify:

### Frontend
- [ ] Homepage loads at https://brightsmile-clinic.com
- [ ] All pages accessible
- [ ] Language switcher works
- [ ] Currency switcher works
- [ ] Images load from CDN

### Booking
- [ ] Services display correctly
- [ ] Available slots appear
- [ ] Payment processes (use small real transaction)
- [ ] Confirmation email received
- [ ] Booking appears in admin

### Admin
- [ ] Admin panel accessible at /admin
- [ ] Can edit pages
- [ ] Media uploads work
- [ ] Bookings visible

## Monitor & Maintain

### Regular Tasks
- Monitor booking calendar
- Respond to contact form submissions
- Update schedules for holidays
- Check payment reports

### Backups
- Database: Configure automatic backups in MongoDB Atlas
- Media: S3/R2 has built-in redundancy

### Updates
```bash
# Update Asaas and dependencies
pnpm update @bunyaan/asaas
pnpm build
# Redeploy
```

## What We've Built

🎉 Congratulations! You've built a complete clinic website:

| Feature | Status |
|---------|--------|
| Multi-page website | ✅ |
| 3 languages (EN, AR, IT) | ✅ |
| RTL support | ✅ |
| 3 currencies (GBP, USD, EUR) | ✅ |
| Service booking | ✅ |
| Stripe payments | ✅ |
| User accounts | ✅ |
| Custom DoctorCard block | ✅ |
| Custom Booking UI block | ✅ |
| Custom Checkout UI block | ✅ |
| Custom email templates | ✅ |
| Admin panel | ✅ |
| Frontend editing | ✅ |
| Production deployment | ✅ |

## Next Steps

Now that you've completed the tutorial:

1. **Explore more blocks**: Browse built-in blocks in admin
2. **Add more features**: Reviews, newsletters, gamification
3. **Customize theme**: Create unique branding
4. **Read the guides**: Deep-dive into specific features

## Resources

- [Feature Guides](../guides/themes.md) — Detailed documentation
- [API Reference](../api/README.md) — Technical reference
- [GitHub Issues](https://github.com/bunyaan-labs/asaas) — Get help

---

## Thank You!

You've successfully completed the Asaas tutorial. You now have the skills to build complete, multilingual, commerce-ready web applications.

Happy building! 🚀

---

← [Back to Documentation](../README.md)
