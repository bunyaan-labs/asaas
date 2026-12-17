← [Back to Documentation](../README.md)

---

# Deployment

Deploy your Asaas application to production.

## Production Requirements

- Docker installed on your server
- MongoDB or PostgreSQL database (managed or self-hosted)
- Object storage for uploads (S3 or Cloudflare R2)
- Domain with SSL certificate

## Environment Variables

Create production environment variables:

```env
# Required
DATABASE_URL=mongodb://user:password@host:27017/db?authSource=admin
PAYLOAD_SECRET=your-32-character-production-secret
BETTER_AUTH_SECRET=your-better-auth-secret
NEXT_PUBLIC_SERVER_URL=https://yourdomain.com

# Email (required for password resets, notifications)
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=user@example.com
SMTP_PASS=password
SMTP_FROM_EMAIL=noreply@yourdomain.com

# Object Storage (required for persistent uploads)
S3_ENDPOINT=https://account.r2.cloudflarestorage.com
S3_BUCKET_NAME=my-bucket
S3_ACCESS_KEY=your-access-key
S3_SECRET_KEY=your-secret-key
S3_REGION=auto
NEXT_PUBLIC_S3_URL=https://cdn.yourdomain.com

# Payment Gateways (if using payments)
STRIPE_SECRET_KEY=sk_live_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
```

## Docker Build

Build the production image:

```bash
docker build -t my-asaas-app .
```

Run the container:

```bash
docker run -d \
  --name my-asaas-app \
  -p 3030:3030 \
  --env-file .env.production \
  my-asaas-app
```

## Deploy to Dokploy

[Dokploy](https://dokploy.com) provides easy Docker deployments:

1. **Create Application**: Select Git source, enter your repo URL
2. **Build Settings**:
   - Build Type: `Dockerfile`
   - Port: `3030`
3. **Environment**: Paste your production env vars
4. **Domain**: Add your domain, enable HTTPS
5. **Deploy**: Click deploy

> **Tip**: Enable "Create .env file" in Dokploy's Environment tab so `NEXT_PUBLIC_*` variables are available at build time.

## Post-Deployment Checklist

After deployment:

1. **Create admin user**: Visit `/admin` and register the first user
2. **Verify settings**: Check Website Settings match your domain
3. **Test payments**: If using Stripe, make a test purchase
4. **Check uploads**: Upload an image and verify it persists

## Health Check

Verify deployment:

```bash
curl https://yourdomain.com/api/health
```

## Seed Production Data (Optional)

If starting fresh, seed essential pages:

```bash
# Inside container or via Dokploy terminal
pnpm seed --pages
```

## Common Issues

**502 Bad Gateway**
- Verify port `3030` is exposed and routed correctly

**Images don't persist**
- Configure S3/R2 environment variables
- Uploads stored in container filesystem are lost on redeploy

**NEXT_PUBLIC_* not working**
- These variables must be set at build time, not just runtime
- Rebuild the image with the variables set

## Next Steps

→ [Themes Guide](../guides/themes.md) — Customize appearance  
→ [Locale Guide](../guides/locale.md) — Add languages

---

← [Back to Documentation](../README.md)
