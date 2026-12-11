# Collections Overview

Collections are the main data storage in Asaas. Each collection holds a specific type of content.

## What Are Collections?

A collection is a group of similar documents. For example, "Products" is a collection of all product listings, "Users" is a collection of all user accounts, and "Orders" is a collection of all customer orders.

## Key Collections in Asaas

### Content Collections
- **Posts** — Blog posts and articles (`/admin/collections/posts`)
- **Pages** — Static pages like About and Contact (`/admin/collections/pages`)
- **FAQs** — Frequently asked questions (`/admin/collections/faqs`)

### User Management
- **Users** — Admin and customer user accounts (`/admin/collections/users`)
- **Profiles** — Extended user profile information (`/admin/collections/profiles`)
- **Subscribers** — Email newsletter subscribers (`/admin/collections/subscribers`)

### E-commerce (if enabled)
- **Products** — Product catalog with variants and pricing (`/admin/collections/products`)
- **Orders** — Customer orders and order history (`/admin/collections/orders`)
- **Carts** — Active shopping carts (`/admin/collections/carts`)
- **Product Media** — Product images and media (`/admin/collections/product-media`)

### CRM & Marketing
- **Contacts** — CRM contacts (`/admin/collections/contacts`)
- **Forms** — Form definitions and submissions (`/admin/collections/forms`)
- **Form Submissions** — User form submissions (`/admin/collections/form-submissions`)
- **Newsletters** — Email newsletter campaigns (`/admin/collections/newsletters`)

### Social & Reviews
- **Social Reviews** — User reviews and ratings (`/admin/collections/social-reviews`)
- **Social Review Replies** — Replies to reviews (`/admin/collections/social-review-replies`)
- **Social Testimonials** — Customer testimonials (`/admin/collections/social-testimonials`)
- **Social Ratings** — Numeric star ratings (`/admin/collections/social-ratings`)
- **Social Likes** — Content likes tracking (`/admin/collections/social-likes`)
- **Social Dislikes** — Content dislikes tracking (`/admin/collections/social-dislikes`)
- **Social Favourites** — Saved favorites (`/admin/collections/social-favourites`)

### Payment & Transactions
- **Transactions** — Payment transaction records (`/admin/collections/transactions`)
- **Subscriptions** — Recurring subscription records (`/admin/collections/subscriptions`)
- **Refunds** — Refund records (`/admin/collections/refunds`)

### Reservations (if enabled)
- **Reservations** — Booking and reservation records (`/admin/collections/reservations`)

### Gamification (if enabled)
- **Badges** — Achievement badges (`/admin/collections/badges`)
- **Leaderboards** — User ranking and leaderboards (`/admin/collections/leaderboards`)

## Common Collection Operations

### Viewing Collections
Navigate to `/admin/collections/{slug}` where `{slug}` is the collection name.

### Searching & Filtering
- Use the search box to find documents by title or content
- Click column headers to sort
- Use filters for specific fields

### Creating Documents
1. Click "Create" button in the collection
2. Fill in required fields (marked with *)
3. Save as draft or publish immediately

### Editing Documents
1. Find the document in the collection
2. Click to open
3. Make changes
4. Save

### Deleting Documents
1. Open the document or select from list
2. Click Delete button (may require admin confirmation)
3. Confirm the action

## Collection Settings

Most collections support:
- **Draft/Publish** — Save as draft before publishing
- **Status** — Document status (published, draft, archived)
- **Versioning** — Track changes over time
- **Timestamps** — Created and updated dates
- **Relationships** — Links to other collections
