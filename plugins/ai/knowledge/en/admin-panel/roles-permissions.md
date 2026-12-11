# Roles & Permissions

Roles control what users can do in the admin panel and on the frontend.

## Built-in Roles

### Admin
- Full access to all collections and globals
- Can create, read, update, delete any content
- Can manage users and roles
- Can access AI settings and proposal review queue
- Can manage system configuration

### Editor
- Can create, edit, and publish content in most collections
- Can access marketing and content collections
- Cannot delete content (requires admin)
- Cannot access user management
- Limited access to system settings
- Can propose AI changes but cannot approve them

### Support Agent
- Read-only access to orders and users
- Can view customer information
- Cannot modify customer data
- Can create support tickets or notes
- Limited to support-related collections

### Customer / User
- Can view and update own profile
- Can view own orders (e-commerce only)
- Limited frontend-only access
- Cannot access admin panel

## Managing Roles

**Location:** `/admin/collections/users`

### Viewing User Roles
1. Go to Users collection
2. Each user has a "Role" field
3. Roles determine admin panel access

### Assigning Roles
1. Open a user record
2. Change the "Role" dropdown
3. Save

### Role-Based Access
The system automatically restricts what collections and globals each role can access based on their permissions.

## Collection-Level Access

Each role has specific access to collections:

- **Admin** — Full access to all collections
- **Editor** — Access to Posts, Pages, Products, Forms, etc.
- **Support Agent** — Read-only access to Orders, Users, Contacts
- **Customer** — Can only see own data on frontend

## Field-Level Restrictions

Some fields are hidden or restricted:
- **Password fields** — Admins only
- **API keys** — Admins only
- **Payment tokens** — Admins only
- **Email notifications** — Visible to user receiving them

## AI & Proposal Approvals

- **Admin** — Can approve and reject AI proposals
- **Editor** — Can view proposals but cannot approve
- **Support Agent** — No proposal access
- **Customer** — No admin access

## Best Practices

1. **Use least privilege** — Give users the minimum role needed
2. **Regular audits** — Review user roles periodically
3. **Separate duties** — Consider splitting admin duties among multiple users
4. **Draft before publish** — Have editors use drafts, admins approve

## Role Customization

Contact your system administrator to:
- Create custom roles
- Adjust collection access per role
- Modify field visibility by role
- Configure approval requirements
