[← Back to Feature Guides](../README.md#-feature-guides)

---

# Media Storage

Configure file uploads and cloud storage for your Asaas application.

---

## Powered by Payload Storage Adapters

Asaas media storage uses Payload's official storage adapters, primarily [`@payloadcms/storage-s3`](https://payloadcms.com/docs/upload/storage-adapters#s3-storage-adapter) for cloud storage.

**Supported backends:**
- **AWS S3**: Native Amazon S3
- **Cloudflare R2**: S3-compatible with zero egress fees
- **MinIO**: Self-hosted S3-compatible storage
- **DigitalOcean Spaces**: S3-compatible object storage
- **Local filesystem**: Development default (no config needed)

---

## What's Included Out-of-the-Box

Asaas handles media uploads automatically with smart defaults:

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **Auto Storage Detection** | Local or S3 based on environment | Automatic |
| **Local Fallback** | Filesystem storage in development | No config needed |
| **S3 Compatible** | AWS S3, Cloudflare R2, MinIO, DigitalOcean Spaces | Environment variables |
| **Dev/Prod Separation** | Automatic `dev/` prefix in development | Automatic |
| **Multi-App Root Folder** | Scope S3 & local media under a shared root folder | `MEDIA_ROOT_FOLDER` |
| **Multiple Collections** | page-media, post-media, product-media, etc. | Pre-configured |
| **Image Optimization** | Auto-generated sizes and formats | Built-in |
| **Upload Security** | File type validation, size limits | Per-collection settings |
| **CDN Ready** | Configure custom domains for delivery | Environment variables |

**To configure:** Set `S3_*` environment variables for cloud storage, or leave empty for local

**To extend:** Add custom upload collections, configure custom image sizes

**To disable:** Individual collections via `hideCollections` option

## Overview

Asaas provides multiple upload collections for different content types:
- `page-media`: Page content images
- `post-media`: Blog post images
- `product-media`: Product photos
- `service-media`: Service images
- `profile-media`: User avatars
- `richtext-media`: Rich text editor uploads
- `icon-media`: Icons and small graphics
- `badge-media`: Gamification badges
- `review-media`: User review attachments
- `contact-media`: Contact form attachments

## Storage Behavior

Asaas automatically detects your storage configuration:

| S3 Keys Provided? | Storage Location |
|-------------------|------------------|
| No | Local filesystem (`/public/media/`) |
| Yes | S3-compatible cloud storage |

**No configuration needed for local development** — just start coding. Asaas defaults to local filesystem storage when no S3 environment variables are set.

## Local Storage (Default)

When no S3 credentials are provided, files are stored locally:

```
/public/media/
├── page-media/
├── post-media/
├── product-media/
├── service-media/
├── profile-media/
└── ...
```

This is perfect for:
- Local development
- Quick prototyping
- Testing without cloud setup

**⚠️ Important**: Local storage doesn't persist across container restarts or deployments. Always use cloud storage for production.

## Development vs Production Prefixes

When using S3 storage, Asaas automatically separates development and production uploads:

| Environment | S3 Prefix | Example Path |
|-------------|-----------|--------------|
| Development (`NODE_ENV=development`) | `dev/<collection>/` | `dev/page-media/image.jpg` |
| Production (`NODE_ENV=production`) | `<collection>/` | `page-media/image.jpg` |

**Why this matters:**
- Development uploads don't pollute your production bucket
- Easy to identify and clean up test files
- Same bucket can safely serve both environments
- No risk of accidentally overwriting production assets

```
your-bucket/
├── dev/                    # Development uploads
│   ├── page-media/
│   ├── product-media/
│   └── ...
├── page-media/             # Production uploads
├── product-media/
└── ...
```

## S3 Environment Variables

Asaas auto-enables S3 storage when these variables are set:

```env
# Required
S3_BUCKET_NAME=my-bucket
S3_ENDPOINT=https://s3.amazonaws.com
S3_ACCESS_KEY=your-access-key        # or S3_KEY
S3_SECRET_KEY=your-secret-key        # or S3_SECRET_ACCESS_KEY or S3_SECRET

# Optional
S3_REGION=us-east-1                  # Defaults to 'auto'
NEXT_PUBLIC_S3_URL=https://cdn.example.com  # Public URL for serving files
MEDIA_ROOT_FOLDER=my-app             # Optional root folder for S3 & local storage
```

The plugin checks for these keys at startup. If all required keys are present, S3 storage is enabled automatically.

## Multi-App Root Folder (`MEDIA_ROOT_FOLDER`)

Set `MEDIA_ROOT_FOLDER` to scope all media reads, writes, and deletes for the current application under a single folder — allowing multiple Asaas apps to share one S3 bucket or local storage volume cleanly without colliding.

```env
MEDIA_ROOT_FOLDER=raritas
```

Nested paths are also supported (e.g., `MEDIA_ROOT_FOLDER=apps/raritas`). Leading/trailing slashes, backslashes, whitespace, and `.`/`..` traversal segments are sanitized automatically.

When `MEDIA_ROOT_FOLDER` is **unset or empty**, Asaas keeps its exact default S3 prefixes and local `staticDir` paths unchanged.

### S3 Storage Behavior

| Environment | `MEDIA_ROOT_FOLDER` | S3 Prefix | Example Object Key |
|-------------|---------------------|-----------|--------------------|
| Production | *(unset)* | `<collection>/` | `page-media/hero.jpg` |
| Development | *(unset)* | `dev/<collection>/` | `dev/page-media/hero.jpg` |
| Production | `raritas` | `raritas/<collection>/` | `raritas/page-media/hero.jpg` |
| Development | `raritas` | `raritas/dev/<collection>/` | `raritas/dev/page-media/hero.jpg` |

With `NEXT_PUBLIC_S3_URL=https://cdn.example.com` and `MEDIA_ROOT_FOLDER=raritas`, generated public URLs resolve to:

```text
https://cdn.example.com/raritas/page-media/hero.jpg
```

All default collections, `uploadCollections`, `extraCollections`, and custom `s3Storage.collections` entries are scoped under `MEDIA_ROOT_FOLDER` automatically without duplicating the prefix.

### Local Storage Behavior

When running without S3 credentials, `MEDIA_ROOT_FOLDER` scopes each upload collection's local `staticDir`:

| Collection `staticDir` | With `MEDIA_ROOT_FOLDER=raritas` |
|------------------------|----------------------------------|
| `/app/public/media` | `/app/public/media/raritas` |
| `C:\app\public\media` | `C:\app\public\media\raritas` |
| `/app/public/media/products` | `/app/public/media/raritas/products` |
| `media/projects-media` | `media/raritas/projects-media` |
| `/app/public/badge-media` | `/app/public/badge-media/raritas` |
| *(undefined)* | `raritas/<collection>` |

Files continue to be served via `/api/<collection>/file/<filename>` transparently.

## Cloud Storage Providers

### Cloudflare R2 (Recommended)

R2 offers S3-compatible storage with no egress fees:

```env
S3_ENDPOINT=https://ACCOUNT_ID.r2.cloudflarestorage.com
S3_BUCKET_NAME=my-bucket
S3_ACCESS_KEY=your-access-key
S3_SECRET_KEY=your-secret-key
S3_REGION=auto
NEXT_PUBLIC_S3_URL=https://cdn.yourdomain.com
```

### AWS S3

```env
S3_ENDPOINT=https://s3.us-east-1.amazonaws.com
S3_BUCKET_NAME=my-bucket
S3_ACCESS_KEY=your-access-key
S3_SECRET_KEY=your-secret-key
S3_REGION=us-east-1
NEXT_PUBLIC_S3_URL=https://my-bucket.s3.us-east-1.amazonaws.com
```

### Other S3-Compatible Providers

Asaas works with any S3-compatible storage:
- **MinIO**: Self-hosted object storage
- **DigitalOcean Spaces**: `S3_ENDPOINT=https://nyc3.digitaloceanspaces.com`
- **Backblaze B2**: `S3_ENDPOINT=https://s3.us-west-000.backblazeb2.com`
- **Wasabi**: `S3_ENDPOINT=https://s3.wasabisys.com`

## Upload Collections

### Using Existing Collections

```tsx
import { MediaRenderer } from '@bunyaan/asaas/ui'

function ProductImage({ product }) {
  return (
    <MediaRenderer
      media={product.image}
      className="w-full h-64 object-cover"
    />
  )
}
```

### Creating Custom Upload Collections

```typescript
import { createAsaasUploadCollection } from '@bunyaan/asaas'

const DocumentMedia = createAsaasUploadCollection({
  slug: 'document-media',
  labels: { singular: 'Document', plural: 'Documents' },
  mimeTypes: ['application/pdf', 'application/msword'],
  maxFileSize: 10 * 1024 * 1024, // 10MB
})

// Register in payload.config.ts
asaasPlugin({
  uploadCollections: [DocumentMedia],
})
```

Custom upload collections automatically:
- Use S3 storage when configured (with `dev/` prefix in development)
- Fall back to local storage when no S3 keys are present
- Generate proper public URLs via `NEXT_PUBLIC_S3_URL`

### Adding S3 to Custom Collections

For collections created outside `createAsaasUploadCollection`:

```typescript
asaasPlugin({
  plugins: {
    s3Storage: {
      extraCollections: {
        'my-uploads': {
          prefix: process.env.NODE_ENV === 'development' 
            ? 'dev/my-uploads/' 
            : 'my-uploads/',
          disableLocalStorage: true,
        },
      },
    },
  },
})
```

## File Types

### Images

Supported formats:
- JPEG, PNG, WebP, GIF, SVG
- Auto-optimized via Sharp
- Responsive sizes generated

### Documents

Supported formats:
- PDF
- Word (.doc, .docx)
- Excel (.xls, .xlsx)
- PowerPoint (.ppt, .pptx)

### Videos

Supported formats:
- MP4, WebM
- Stored as-is (no server transcoding)

## Upload Limits

Configure in `payload.config.ts`:

```typescript
import { getUploadLimit } from '@bunyaan/asaas/upload-limits'

export default buildConfig({
  // ...
  upload: {
    limits: {
      fileSize: getUploadLimit('image'), // 5MB default
    },
  },
})
```

Default limits:
- Images: 5MB
- Documents: 10MB
- Videos: 50MB

## Image Optimization

Asaas auto-generates responsive image sizes:

| Size | Width | Usage |
|------|-------|-------|
| thumbnail | 300px | Thumbnails |
| small | 600px | Mobile |
| medium | 1200px | Tablet |
| large | 1920px | Desktop |

Access specific sizes:

```tsx
<img
  src={media.sizes?.medium?.url || media.url}
  alt={media.alt}
/>
```

## Admin Media Hub

Browse and manage all uploads:

1. Go to `/admin` → **Media Hub** (or specific collection)
2. Upload, search, filter, delete files
3. View file metadata

## Image Fields in Blocks

```typescript
import { editableImageField } from '@bunyaan/asaas/fields'

const HeroBlock: Block = {
  slug: 'hero',
  fields: [
    editableImageField({
      name: 'backgroundImage',
      relationTo: 'page-media',
      required: true,
    }),
  ],
}
```

## Rendering Images

### Basic

```tsx
<img src={media.url} alt={media.alt || ''} />
```

### With MediaRenderer

```tsx
import { MediaRenderer } from '@bunyaan/asaas/ui'

<MediaRenderer
  media={media}
  className="w-full h-64"
  imgClassName="object-cover"
/>
```

### With Next.js Image

```tsx
import Image from 'next/image'

<Image
  src={media.url}
  alt={media.alt || ''}
  width={media.width}
  height={media.height}
/>
```

## CDN Configuration

For best performance, serve media through a CDN:

1. Create a CDN distribution pointing to your S3 bucket
2. Set `NEXT_PUBLIC_S3_URL` to your CDN domain
3. Configure CORS on your bucket

```json
// R2/S3 CORS configuration
{
  "AllowedOrigins": ["https://yourdomain.com"],
  "AllowedMethods": ["GET", "HEAD"],
  "AllowedHeaders": ["*"]
}
```

## Security

### Access Control

Upload collections respect Payload access control:

```typescript
createAsaasUploadCollection({
  slug: 'private-documents',
  access: {
    read: ({ req }) => !!req.user, // Only authenticated users
    create: ({ req }) => req.user?.role === 'admin',
  },
})
```

### File Validation

Asaas validates:
- File type (MIME type)
- File size
- Image dimensions (optional)

## Best Practices

1. **Use cloud storage in production**: Local storage doesn't persist
2. **Configure CDN**: Faster global delivery
3. **Set appropriate limits**: Balance user needs with server resources
4. **Use correct collection**: `product-media` for products, etc.
5. **Add alt text**: For accessibility and SEO
6. **Optimize before upload**: Consider client-side compression

## Troubleshooting

**Images not loading after redeploy**
- You're likely using local storage. Set S3 environment variables for persistent storage.
- Verify `NEXT_PUBLIC_S3_URL` is set correctly for public file access.

**Upload fails with size error**
- Check `upload.limits.fileSize` in config
- Verify server body size limits (nginx, Cloudflare, etc.)
- Default limits: Images 5MB, Documents 10MB, Videos 50MB

**403 Forbidden on S3 URLs**
- Check bucket policy allows public read (or use signed URLs)
- Verify CORS configuration includes your domain
- Confirm access key has `s3:GetObject` and `s3:PutObject` permissions

**Files uploading to wrong prefix**
- Check `NODE_ENV` is set correctly (`development` vs `production`)
- Development uses `dev/<collection>/`, production uses `<collection>/`

**S3 not being used despite credentials**
- All four required variables must be set: `S3_BUCKET_NAME`, `S3_ENDPOINT`, `S3_ACCESS_KEY` (or `S3_KEY`), `S3_SECRET_KEY` (or `S3_SECRET`)
- Check for typos or extra whitespace in environment variables

**Local storage filling up disk**
- Local storage is at `/public/media/` — clear periodically in development
- Switch to S3 for production to avoid disk space issues

## Related

- [Frontend Editor Guide](./frontend-editor.md) — Editable images
- [Blocks Guide](./blocks.md) — Using images in blocks

---

[← Back to Feature Guides](../README.md#-feature-guides)
