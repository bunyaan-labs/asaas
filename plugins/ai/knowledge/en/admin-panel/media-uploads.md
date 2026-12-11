# Media & File Uploads

Upload and manage images, documents, and other files in Asaas.

## Media Collection

**Location:** `/admin/collections/media`

The Media collection stores all uploaded files (images, PDFs, documents, etc.).

## Uploading Files

### Using the Media Collection
1. Go to **Admin → Collections → Media**
2. Click **Create**
3. Upload a file using the file input
4. Add title and description (optional)
5. Save

### Uploading via Product/Post Fields
Many collections have image/file fields:

1. Open a document (e.g., a Product or Post)
2. Find the image or upload field
3. Click **Upload** or drag-drop a file
4. The file is stored in Media and linked to the document

## File Types Supported

- **Images** — JPG, PNG, GIF, WebP, SVG
- **Documents** — PDF, DOC, DOCX
- **Other** — Depends on system configuration

## Image Optimization

Uploaded images are automatically:
- Resized to appropriate dimensions
- Compressed for web
- Stored with multiple sizes for different contexts
- Served with appropriate MIME types

## Media Relationships

Files can be related to:
- **Products** — Product images, media
- **Posts/Pages** — Featured images, gallery
- **User Profiles** — Profile pictures
- **Collections** — Any collection with file fields

## Managing Uploads

### Viewing Files
1. Go to Media collection
2. Browse uploaded files
3. Click to view or edit

### Editing Metadata
1. Open a media file
2. Edit title, description, alt text
3. Save

### Deleting Files
1. Open the media file
2. Click Delete
3. Confirm

**Warning:** Deleting a file removes it from storage and any document links.

### Finding Files
1. Use the search box in Media collection
2. Filter by upload date
3. Sort by name or date

## Featured Images

Many collections support featured images:

1. Open a document (Post, Product, Page)
2. Find "Featured Image" field
3. Upload or select from Media
4. The image appears in listings and previews

## Favicon Upload

**Location:** `/admin/globals/settings`

1. Go to Website Settings
2. Find "Favicon" field
3. Click "Upload New Favicon"
4. Select a .ico file (preferably 32x32 pixels)
5. Save

The favicon appears in browser tabs site-wide.

## Logo Uploads

**Location:** `/admin/globals/theme`

1. Go to Theme global
2. Find Logo section
3. Upload light variant (default theme)
4. Upload dark variant (dark mode)
5. Save

Logos appear in header and footer.

## File Storage

Files are stored in:
- **Local storage** — On your server
- **Cloud storage** — Depends on configuration (AWS S3, Cloudinary, etc.)
- **CDN** — Content delivery network for fast loading

## Best Practices

- **Compression** — Use appropriately sized images
- **Alt text** — Add alt text to images for accessibility
- **Naming** — Use descriptive file names
- **Organization** — Group related files
- **Cleanup** — Remove unused/old files periodically

## Troubleshooting

### Upload Fails
- Check file size limits
- Verify file type is supported
- Ensure sufficient storage space
- Check permissions

### Image Not Showing
- Verify file upload completed
- Check image field is properly configured
- Ensure media is published/visible
- Check file permissions

### Slow Loading
- Compress images
- Use appropriate image sizes
- Enable CDN caching
- Check file format
