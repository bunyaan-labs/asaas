[← Back to Feature Guides](../README.md#-feature-guides)

---

# Admin Panel & Experience

The enhanced Asaas admin panel with dashboard widgets, bulk operations, and real-time monitoring.

---

## Asaas Admin Enhancements

Asaas extends the standard Payload CMS admin panel with productivity features designed for content editors and site administrators:

- **Dashboard Widgets**: At-a-glance KPIs and quick actions
- **Bulk Product Editor**: Mass-update products in a spreadsheet view
- **Live Visitor Map**: Real-time geographic visitor visualization
- **Improved Navigation**: Grouped sidebar with feature-based organization
- **Quick Actions**: Common tasks accessible from the dashboard
- **Bilingual Support**: Full RTL support for Arabic admin users

---

## What's Included Out-of-the-Box

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **Dashboard Widgets** | Revenue, orders, visitors, bookings KPIs | Built-in, customizable |
| **Bulk Product Editor** | Spreadsheet-style mass product editing | Admin → Bulk Editor |
| **Live Visitor Map** | Real-time world map of active visitors | Admin → Live Map |
| **Quick Stats** | Today's orders, revenue, new users | Dashboard |
| **Recent Activity** | Latest orders, bookings, reviews | Dashboard |
| **Low Stock Alerts** | Products needing restock | Dashboard widget |
| **Pending Reviews** | Reviews awaiting moderation | Dashboard widget |
| **System Health** | Server status, cache, queue | Dashboard widget |

**To configure:** Admin → Dashboard Settings (drag/drop widgets, choose visible KPIs)

**To extend:** Create custom widgets with `defineAdminWidget()`

**To disable:** Set `admin.dashboard.widgets: false` in `asaasPlugin` config

---

## Dashboard Widgets

The admin dashboard displays configurable widgets showing key business metrics.

### Default Widgets

| Widget | Description | Data Source |
|--------|-------------|-------------|
| **Revenue Today** | Total revenue for current day | Orders collection |
| **Orders Today** | Number of orders placed today | Orders collection |
| **Active Visitors** | Currently online users | Realtime analytics |
| **New Users** | Users registered today | Users collection |
| **Bookings Today** | Appointments scheduled today | Bookings collection |
| **Low Stock** | Products below threshold | Products collection |
| **Pending Reviews** | Reviews awaiting approval | Reviews collection |
| **Recent Orders** | Last 5 orders with status | Orders collection |

### Widget Configuration

Customize which widgets appear and their order:

```typescript
asaasPlugin({
  admin: {
    dashboard: {
      widgets: [
        'revenue-today',
        'orders-today',
        'active-visitors',
        'bookings-today',
        'low-stock',
        'recent-orders',
      ],
    },
  },
})
```

### Custom Widgets

Create your own dashboard widgets:

```typescript
import { defineAdminWidget } from '@bunyaan/asaas/admin'

export const CustomSalesWidget = defineAdminWidget({
  slug: 'sales-by-category',
  label: 'Sales by Category',
  
  // Data fetching
  getData: async ({ payload }) => {
    const orders = await payload.find({
      collection: 'orders',
      where: {
        createdAt: { greater_than: startOfMonth() },
      },
    })
    
    return groupByCategory(orders.docs)
  },
  
  // React component
  Component: ({ data }) => (
    <div className="widget-card">
      <h3>Sales by Category</h3>
      <PieChart data={data} />
    </div>
  ),
})
```

Register in config:

```typescript
asaasPlugin({
  admin: {
    dashboard: {
      customWidgets: [CustomSalesWidget],
    },
  },
})
```

---

## Bulk Product Editor

Mass-edit products in a spreadsheet-like interface — update prices, stock, and attributes across hundreds of products at once.

### Accessing the Bulk Editor

1. Go to `/admin` → **Tools** → **Bulk Product Editor**
2. Or navigate to `/admin/bulk-editor/products`

### Features

| Feature | Description |
|---------|-------------|
| **Spreadsheet View** | Excel-like grid with inline editing |
| **Multi-Select** | Select multiple rows for batch operations |
| **Bulk Price Update** | Change prices by percentage or fixed amount |
| **Bulk Stock Update** | Adjust inventory levels |
| **Category Assignment** | Assign categories to multiple products |
| **Status Toggle** | Publish/unpublish in bulk |
| **Export/Import** | CSV export and import |
| **Undo/Redo** | Revert recent changes |
| **Filters** | Filter by category, status, stock level |

### Bulk Operations

#### Update Prices

1. Select products (checkbox or Ctrl+click)
2. Click **Bulk Actions** → **Update Prices**
3. Choose operation:
   - **Increase by %**: Add percentage to current price
   - **Decrease by %**: Reduce by percentage
   - **Set fixed price**: Override with specific amount
   - **Round to nearest**: Round to .99, .95, etc.
4. Preview changes
5. Click **Apply**

#### Update Inventory

1. Select products
2. Click **Bulk Actions** → **Update Stock**
3. Choose operation:
   - **Set quantity**: Exact stock level
   - **Add quantity**: Increment stock
   - **Subtract quantity**: Decrement stock
   - **Set infinite**: Remove stock tracking
4. Apply changes

#### Assign Categories

1. Select products
2. Click **Bulk Actions** → **Assign Categories**
3. Select categories to add or remove
4. Apply

### Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+A` | Select all visible |
| `Ctrl+S` | Save changes |
| `Ctrl+Z` | Undo |
| `Ctrl+Y` | Redo |
| `Delete` | Clear selected cells |
| `Enter` | Edit cell |
| `Tab` | Move to next cell |
| `Arrow keys` | Navigate cells |

### CSV Import/Export

#### Export Products

1. Click **Export** → **CSV**
2. Choose fields to include
3. Download file

#### Import Products

1. Click **Import** → **CSV**
2. Upload file
3. Map columns to fields
4. Preview changes
5. Import

**CSV Format:**

```csv
id,title,priceInUSD,priceInGBP,stock,status
prod_123,Blue Widget,2999,1999,50,published
prod_456,Red Widget,3499,2499,25,published
```

### Programmatic Access

```typescript
import { bulkUpdateProducts } from '@bunyaan/asaas/admin'

// Increase all prices by 10%
await bulkUpdateProducts({
  where: { category: { equals: 'electronics' } },
  update: {
    priceInUSD: { multiply: 1.1 },
    priceInGBP: { multiply: 1.1 },
  },
})

// Set stock for specific products
await bulkUpdateProducts({
  ids: ['prod_123', 'prod_456', 'prod_789'],
  update: {
    stock: 100,
  },
})
```

---

## Live Visitor Map

Real-time visualization of active visitors on a world map.

### Accessing the Live Map

1. Go to `/admin` → **Analytics** → **Live Visitor Map**
2. Or navigate to `/admin/live-map`

### Features

| Feature | Description |
|---------|-------------|
| **Real-Time Updates** | Visitors appear as they browse |
| **Geographic Clustering** | Group nearby visitors |
| **Visitor Details** | Click marker for page, device, referrer |
| **Heat Zones** | Intensity overlay for traffic concentration |
| **Time Filter** | View last 5/15/30 minutes |
| **Country Breakdown** | Side panel with visitor counts per country |
| **Active Pages** | See which pages are being viewed |

### Map Markers

| Marker | Meaning |
|--------|---------|
| 🟢 Green | Active visitor (page loaded < 2 min ago) |
| 🟡 Yellow | Idle visitor (2-5 min since activity) |
| 🔵 Blue | Returning visitor (has previous sessions) |
| ⭐ Star | Currently in checkout |

### Visitor Details Panel

Click a marker to see:
- **Current Page**: URL being viewed
- **Device**: Desktop/Mobile/Tablet
- **Browser**: Chrome, Safari, Firefox, etc.
- **Referrer**: Where they came from
- **Session Duration**: Time on site
- **Pages Viewed**: Count this session
- **Cart Value**: If items in cart

### Configuration

```typescript
asaasPlugin({
  admin: {
    liveMap: {
      enabled: true,
      refreshInterval: 5000, // 5 seconds
      maxMarkers: 500,
      clustering: true,
      heatmap: true,
    },
  },
})
```

### Privacy Considerations

The live map respects user privacy:
- **No PII displayed**: Only country/city level
- **IP anonymization**: Last octet removed
- **Opt-out respected**: Honors DNT headers
- **GDPR compliant**: No personal data stored

---

## Admin Navigation

Asaas organizes the admin sidebar into logical feature groups.

### Default Navigation Structure

```
📊 Dashboard
├── Overview
├── Live Map
└── Analytics

📦 Commerce
├── Products
├── Orders
├── Customers
├── Inventory
├── Shipping Zones
└── Tax Rates

📅 Bookings
├── Appointments
├── Services
├── Resources
└── Schedules

📄 Content
├── Pages
├── Posts
├── Categories
├── Tags
└── Media

👥 Users
├── All Users
├── Roles
└── Sessions

📢 Marketing
├── Newsletters
├── Subscribers
├── Announcements
├── Coupons
└── Campaigns

⚙️ Settings
├── Website Settings
├── Payment Settings
├── Auth Settings
├── Email Settings
└── Feature Toggles
```

### Customizing Navigation

```typescript
asaasPlugin({
  admin: {
    navigation: {
      groups: [
        {
          label: 'My Custom Group',
          items: ['custom-collection', 'another-collection'],
        },
      ],
      // Hide specific items
      hide: ['tags', 'sessions'],
    },
  },
})
```

---

## Quick Actions

One-click actions accessible from the dashboard and toolbar.

### Available Quick Actions

| Action | Description | Location |
|--------|-------------|----------|
| **New Product** | Create product | Dashboard + Toolbar |
| **New Page** | Create page | Dashboard + Toolbar |
| **New Post** | Create blog post | Dashboard + Toolbar |
| **View Orders** | Jump to orders list | Dashboard |
| **Process Refund** | Quick refund action | Order detail |
| **Send Newsletter** | Open newsletter composer | Dashboard |
| **Clear Cache** | Purge site cache | Toolbar |
| **Preview Site** | Open frontend in new tab | Toolbar |

### Custom Quick Actions

```typescript
import { defineQuickAction } from '@bunyaan/asaas/admin'

export const ExportOrdersAction = defineQuickAction({
  slug: 'export-orders',
  label: 'Export Orders',
  icon: 'Download',
  
  handler: async ({ payload }) => {
    const orders = await payload.find({
      collection: 'orders',
      limit: 1000,
    })
    
    return generateCSV(orders.docs)
  },
})
```

---

## Admin Search

Global search across all collections from the admin toolbar.

### Features

- **Universal Search**: Search all collections at once
- **Quick Results**: Shows top 5 results per collection
- **Keyboard Shortcut**: `Cmd+K` / `Ctrl+K` to open
- **Recent Searches**: Remember last 10 searches
- **Jump To**: Type collection name to navigate directly

### Search Configuration

```typescript
asaasPlugin({
  admin: {
    search: {
      collections: ['products', 'orders', 'users', 'pages', 'posts'],
      // Fields to search within each collection
      fields: {
        products: ['title', 'sku', 'description'],
        orders: ['orderNumber', 'customer.email'],
        users: ['email', 'name'],
      },
    },
  },
})
```

---

## Admin Themes

Customize the admin panel appearance.

### Built-in Themes

| Theme | Description |
|-------|-------------|
| **Light** | Default light theme |
| **Dark** | Dark mode |
| **System** | Follow OS preference |
| **Custom** | Your brand colors |

### Custom Admin Theme

```typescript
asaasPlugin({
  admin: {
    theme: {
      // Brand colors
      colors: {
        primary: '#6366f1',
        secondary: '#8b5cf6',
        success: '#22c55e',
        warning: '#f59e0b',
        error: '#ef4444',
      },
      // Logo
      logo: {
        light: '/admin-logo-light.svg',
        dark: '/admin-logo-dark.svg',
      },
      // Favicon
      favicon: '/admin-favicon.ico',
    },
  },
})
```

---

## RTL Support

Full right-to-left support for Arabic admin users.

### Automatic Detection

The admin panel automatically:
- Detects user's language preference
- Applies RTL layout for Arabic
- Mirrors navigation and forms
- Adjusts icon positions

### Manual Override

```typescript
asaasPlugin({
  admin: {
    rtl: {
      enabled: true,
      locales: ['ar', 'he', 'fa'], // RTL locales
    },
  },
})
```

---

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Cmd/Ctrl + K` | Global search |
| `Cmd/Ctrl + S` | Save document |
| `Cmd/Ctrl + N` | New document |
| `Cmd/Ctrl + D` | Duplicate document |
| `Cmd/Ctrl + Shift + P` | Preview |
| `Esc` | Close modal / Cancel |
| `?` | Show all shortcuts |

---

---

## Collection Icons

Add custom icons to your collections so they appear in the admin sidebar navigation.

### Setting a Collection Icon

Use `admin.custom.icon` with an SVG string:

```typescript
// src/collections/Courses.ts
import type { CollectionConfig } from 'payload'

const COURSE_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/>
  <path d="M22 10v6"/>
  <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>
</svg>`

export const Courses: CollectionConfig = {
  slug: 'courses',
  labels: {
    singular: { en: 'Course', ar: 'دورة' },
    plural: { en: 'Courses', ar: 'الدورات' },
  },
  admin: {
    useAsTitle: 'title',
    group: 'Platform',  // Navigation group
    custom: {
      icon: COURSE_ICON_SVG,  // ← SVG icon for sidebar
    },
  },
  fields: [
    // ... your fields
  ],
}
```

### Icon Requirements

| Requirement | Details |
|-------------|---------|
| **Format** | SVG string (not a file path or React component) |
| **Size** | Viewbox should be 24x24 for consistency |
| **Colors** | Use `currentColor` for stroke/fill to match theme |
| **Complexity** | Keep icons simple — they render at ~16-20px |

### Recommended Icon Sources

- [Lucide Icons](https://lucide.dev/) — Copy SVG source directly
- [Heroicons](https://heroicons.com/) — Click icon → Copy SVG
- [Tabler Icons](https://tabler-icons.io/) — Free SVG icons
- [Feather Icons](https://feathericons.com/) — Simple, clean icons

### Example Icons

```typescript
// Document icon
const DOC_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>'

// Users icon
const USERS_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>'

// Calendar icon
const CALENDAR_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>'

// Shopping bag icon
const SHOP_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>'
```

### Navigation Groups

Combine icons with navigation groups to organize the sidebar:

```typescript
export const Courses: CollectionConfig = {
  slug: 'courses',
  admin: {
    group: 'Learning',  // Groups collections under "Learning" header
    custom: {
      icon: COURSE_ICON_SVG,
    },
  },
  // ...
}

export const Lessons: CollectionConfig = {
  slug: 'lessons',
  admin: {
    group: 'Learning',  // Same group as Courses
    custom: {
      icon: LESSON_ICON_SVG,
    },
  },
  // ...
}
```

Result in sidebar:
```
📚 Learning
├── 🎓 Courses
└── 📖 Lessons
```

---

## Adding Dashboard Summary Cards (Quick Stats)

Add custom summary cards to the Quick Stats widget on the admin dashboard.

### Method 1: Via Payload Config (Recommended)

Add stats in your `payload.config.ts`:

```typescript
// payload.config.ts
import { buildConfig } from 'payload'
import { asaasPlugin } from '@bunyaan/asaas'

export default buildConfig({
  // ... other config
  
  custom: {
    dashboardOptions: {
      quickStats: [
        {
          id: 'courses',
          label: { en: 'Courses', ar: 'الدورات' },
          collection: 'courses',  // Auto-counts documents
          icon: '🎓',
          color: 'purple',
          href: '/admin/collections/courses',
          order: 25,  // Position in the grid
          details: [
            {
              label: { en: 'Published', ar: 'منشور' },
              where: { status: { equals: 'published' } },
            },
            {
              label: { en: 'Draft', ar: 'مسودة' },
              where: { status: { equals: 'draft' } },
            },
          ],
        },
        {
          id: 'enrollments',
          label: 'Enrollments',
          collection: 'course-enrollments',
          icon: '📝',
          color: 'green',
          order: 26,
          details: [
            {
              label: 'Active',
              where: { status: { equals: 'active' } },
            },
            {
              label: 'Completed',
              where: { status: { equals: 'completed' } },
            },
          ],
        },
      ],
    },
  },
  
  plugins: [asaasPlugin({ /* ... */ })],
})
```

### Method 2: Via registerQuickStat() Function

Register stats programmatically (useful for plugins):

```typescript
// src/lib/registerDashboardWidgets.ts
import { registerQuickStat, registerQuickStats } from '@bunyaan/asaas/admin'

// Register a single stat
registerQuickStat({
  id: 'revenue-today',
  label: { en: 'Revenue Today', ar: 'إيرادات اليوم' },
  icon: '💰',
  color: 'emerald',
  href: '/admin/collections/transactions',
  order: 5,
  // Dynamic value calculation
  value: async (payload) => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    
    const result = await payload.find({
      collection: 'transactions',
      where: {
        createdAt: { greater_than: today.toISOString() },
        status: { equals: 'completed' },
      },
      limit: 0,
    })
    
    // Calculate sum (simplified)
    let total = 0
    for (const doc of result.docs) {
      total += doc.amount || 0
    }
    
    return `$${total.toFixed(2)}`
  },
})

// Register multiple stats at once
registerQuickStats([
  {
    id: 'active-students',
    label: 'Active Students',
    collection: 'users',
    where: { role: { equals: 'student' }, status: { equals: 'active' } },
    icon: '👨‍🎓',
    color: 'blue',
    order: 30,
  },
  {
    id: 'pending-reviews',
    label: 'Pending Reviews',
    collection: 'reviews',
    where: { status: { equals: 'pending' } },
    icon: '⏳',
    color: 'amber',
    order: 31,
  },
])
```

Then import in your app entry point:

```typescript
// src/payload.config.ts or src/lib/init.ts
import './lib/registerDashboardWidgets'
```

### QuickStatItem Options

| Property | Type | Description |
|----------|------|-------------|
| `id` | `string` | Unique identifier |
| `label` | `string \| { en, ar, ... }` | Display label (supports i18n) |
| `collection` | `string` | Collection slug for auto-counting |
| `where` | `object` | Payload where query for filtering count |
| `value` | `number \| string \| (payload) => Promise<number \| string>` | Static or dynamic value |
| `icon` | `string` | Emoji or icon character |
| `color` | `string` | Card color: `indigo`, `blue`, `purple`, `rose`, `green`, `amber`, `emerald`, `cyan`, `orange` |
| `href` | `string` | Link when card is clicked |
| `order` | `number` | Sort order (lower = first) |
| `permission` | `(user) => boolean` | Show/hide based on user role |
| `details` | `QuickStatDetail[]` | Sub-metrics breakdown |

### QuickStatDetail Options

| Property | Type | Description |
|----------|------|-------------|
| `label` | `string \| { en, ar }` | Detail label |
| `where` | `object` | Filter for counting subset of collection |
| `value` | `number \| string` | Static value |
| `count` | `(payload) => Promise<number>` | Dynamic count function |

### Filtering Default Stats

Hide or filter built-in stats:

```typescript
// payload.config.ts
custom: {
  dashboardOptions: {
    // Filter out specific default stats
    filterQuickStats: (stat) => {
      // Hide products if not using e-commerce
      if (stat.collection === 'products') return false
      // Hide reservations if not using bookings
      if (stat.collection === 'reservations') return false
      return true
    },
  },
},
```

### Permission-Based Stats

Show stats only to certain users:

```typescript
registerQuickStat({
  id: 'revenue-sensitive',
  label: 'Monthly Revenue',
  icon: '💵',
  color: 'emerald',
  value: async (payload) => {
    // Calculate revenue...
    return '$12,345'
  },
  // Only show to admin users
  permission: (user) => user?.role === 'admin',
})
```

---

## Adding Quick Actions

Add custom action buttons to the Quick Actions widget.

### Method 1: Via Payload Config

```typescript
// payload.config.ts
custom: {
  dashboardOptions: {
    quickActions: [
      {
        id: 'new-course',
        label: { en: 'New Course', ar: 'دورة جديدة' },
        href: '/admin/collections/courses/create',
        icon: '🎓',
        order: 15,
      },
      {
        id: 'export-report',
        label: 'Export Report',
        href: '/admin/tools/export',
        icon: '📊',
        order: 100,
        target: '_blank',  // Open in new tab
      },
      {
        id: 'admin-only-action',
        label: 'Admin Settings',
        href: '/admin/globals/admin-settings',
        icon: '⚙️',
        permission: (user) => user?.role === 'admin',
      },
    ],
  },
},
```

### Method 2: Via registerQuickAction() Function

```typescript
// src/lib/registerDashboardWidgets.ts
import { registerQuickAction, registerQuickActions } from '@bunyaan/asaas/admin'

registerQuickAction({
  id: 'create-announcement',
  label: { en: 'Send Announcement', ar: 'إرسال إعلان' },
  href: '/admin/collections/announcements/create',
  icon: '📢',
  order: 45,
})

registerQuickActions([
  {
    label: 'View Analytics',
    href: '/admin/analytics',
    icon: '📈',
    order: 50,
  },
  {
    label: 'Manage Coupons',
    href: '/admin/collections/coupons',
    icon: '🎟️',
    order: 55,
  },
])
```

### QuickActionItem Options

| Property | Type | Description |
|----------|------|-------------|
| `id` | `string` | Optional unique identifier |
| `label` | `string \| { en, ar, ... }` | Button label (supports i18n) |
| `href` | `string` | Link URL (admin path or external) |
| `icon` | `string` | Emoji or icon character |
| `order` | `number` | Sort order (lower = first) |
| `permission` | `(user) => boolean` | Show/hide based on user |
| `target` | `'_blank' \| '_self'` | Link target window |

### Filtering Default Actions

```typescript
custom: {
  dashboardOptions: {
    filterQuickActions: (action) => {
      // Hide "New Product" if not using e-commerce
      if (action.href?.includes('products/create')) return false
      return true
    },
  },
},
```

---

## Complete Dashboard Customization Example

```typescript
// payload.config.ts
import { buildConfig } from 'payload'
import { asaasPlugin } from '@bunyaan/asaas'

export default buildConfig({
  // ... collections, globals, etc.
  
  custom: {
    dashboardOptions: {
      // Custom summary cards
      quickStats: [
        {
          id: 'courses',
          label: { en: 'Courses', ar: 'الدورات' },
          collection: 'courses',
          icon: '🎓',
          color: 'purple',
          order: 25,
          details: [
            { label: 'Published', where: { status: { equals: 'published' } } },
            { label: 'Draft', where: { status: { equals: 'draft' } } },
          ],
        },
        {
          id: 'students',
          label: 'Students',
          collection: 'users',
          where: { role: { equals: 'student' } },
          icon: '👨‍🎓',
          color: 'blue',
          order: 26,
        },
      ],
      
      // Hide default stats you don't need
      filterQuickStats: (stat) => {
        const hideStats = ['products', 'reservations']
        return !hideStats.includes(stat.collection || '')
      },
      
      // Custom action buttons
      quickActions: [
        {
          label: { en: 'New Course', ar: 'دورة جديدة' },
          href: '/admin/collections/courses/create',
          icon: '🎓',
          order: 15,
        },
        {
          label: 'Send Newsletter',
          href: '/admin/collections/newsletters/create',
          icon: '📧',
          order: 25,
        },
      ],
      
      // Hide default actions you don't need
      filterQuickActions: (action) => {
        if (action.href?.includes('products/create')) return false
        return true
      },
    },
  },
  
  plugins: [asaasPlugin({ /* ... */ })],
})
```

---

## Best Practices

1. **Customize dashboard**: Show only relevant widgets for your business
2. **Use bulk editor**: Save time with mass updates
3. **Monitor live map**: Understand real-time traffic patterns
4. **Learn shortcuts**: Speed up daily tasks
5. **Organize navigation**: Group related collections with icons
6. **Enable dark mode**: Reduce eye strain for long sessions
7. **Use permissions**: Show sensitive stats only to appropriate roles

## Related

- [Authentication Guide — Admin Login Protection](./authentication.md#admin-login-protection) — Block `/admin/login` and `/admin/create-first-user` with `ADMIN_LOGIN_PROTECTION`
- [Features & Visibility Guide](./features-visibility.md) — Hide collections and features
- [Analytics Guide](./analytics.md) — Detailed analytics documentation
- [E-commerce Guide](./ecommerce.md) — Product management

---

[← Back to Feature Guides](../README.md#-feature-guides)
