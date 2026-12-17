← [Back to Documentation](../README.md)

---

# Media Storage

Configure file uploads and cloud storage for your Asaas application.

## Overview

Asaas provides multiple upload collections for different content types:
- `page-media`: Page content images
- `post-media`: Blog post images
- `product-media`: Product photos
- `service-media`: Service images
- `profile-media`: User avatars
- `richtext-media`: Rich text editor uploads

## Storage Options

### Local Storage (Development)

By default, files are stored in the local filesystem:

```
/public/media/
├── page-media/
├── post-media/
├── product-media/
└── ...
```

**Warning**: Local storage doesn't persist across container restarts. Use cloud storage for production.

### Cloudflare R2 (Recommended)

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
import { createAsaasUploadCollection } from '@bunyaan/asaas/core'

const DocumentMedia = createAsaasUploadCollection({
  slug: 'document-media',
  labels: { singular: 'Document', plural: 'Documents' },
  mimeTypes: ['application/pdf', 'application/msword'],
  maxFileSize: 10 * 1024 * 1024, // 10MB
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
- You're using local storage. Switch to S3/R2.

**Upload fails with size error**
- Check `upload.limits.fileSize` in config
- Verify server body size limits

**403 on S3 URLs**
- Check bucket policy and CORS configuration
- Verify access key permissions

## Related

- [Frontend Editor Guide](./frontend-editor.md) — Editable images
- [Blocks Guide](./blocks.md) — Using images in blocks

---

← [Back to Documentation](../README.md)
