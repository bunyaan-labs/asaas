[← Back to Feature Guides](../README.md#-feature-guides)

---

# Bookings & Reservations

Set up appointment booking for services like clinics, salons, or consultations.

---

## Powered by Payload Reserve

Asaas bookings are built on [Payload Reserve](https://github.com/innovixx/payload-reserve), a comprehensive scheduling and reservation plugin for Payload CMS.

**Why Payload Reserve?**
- **Purpose-built**: Designed specifically for service booking workflows
- **Conflict-free**: Automatic slot management prevents double-bookings
- **Flexible scheduling**: Support for recurring schedules, exceptions, and buffer times
- **Resource management**: Handle multiple resources (staff, rooms, equipment)

This integration provides a production-ready booking system out of the box.

---

## Out-of-the-Box Booking System

**Asaas provides a complete booking system with zero coding required.**

Everything is pre-built and works immediately:

| Feature | Description | Configuration |
|---------|-------------|---------------|
| **Service Catalog** | Services with pricing, duration, descriptions | Admin panel |
| **Resource Management** | Staff, rooms, equipment with availability | Admin panel |
| **Schedule Builder** | Working hours, breaks, holidays per resource | Admin panel |
| **Booking Wizard** | Multi-step booking flow for customers | Built-in block |
| **Calendar View** | Admin calendar to manage appointments | Built-in |
| **Buffer Times** | Prep time before, cleanup after appointments | Configurable |
| **Payment Options** | Full payment, deposit, pay on arrival, free | Per-service |
| **Notifications** | Confirmation, reminder, cancellation emails | Built-in |

**To set up**: Create services in admin, add resources, configure schedules, add Booking Wizard block to a page.

**To customize**: Override booking wizard UI, add custom fields to bookings, integrate external calendars.

**To disable**: Set `modules.reservations: false` in plugin options.

---

## Overview

The Asaas booking system includes:
- Services with pricing and duration
- Resources (staff, rooms, equipment)
- Schedules with availability
- Booking wizard
- Calendar management

## Enable Bookings

```typescript
// payload.config.ts
asaasPlugin({
  modules: {
    reservations: true,
  },
})
```

## Admin Setup

### 1. Create Services

1. Go to `/admin` → **Collections** → **Services**
2. Click **Create New**
3. Configure:
   - **Title**: Service name (e.g., "General Consultation")
   - **Duration**: Length in minutes
   - **Price**: Set per currency
   - **Payment**: Full, deposit, pay on arrival, or free
   - **Description**: Service details
4. Save and publish

**Service Duration Types:**

| Type | Description |
|------|-------------|
| **Fixed** | Set duration (e.g., 30 mins) |
| **Flexible** | Customer chooses duration |
| **Full Day** | Entire day booking |

**Payment Modes:**

| Mode | Description |
|------|-------------|
| `full` | Pay full amount upfront |
| `deposit` | Pay deposit, rest on arrival |
| `pay_on_arrival` | Pay at appointment |
| `free` | No payment required |

### 2. Create Resources

Resources are what gets booked (doctors, stylists, rooms):

1. Go to `/admin` → **Collections** → **Resources**
2. Create resources:
   - **Name**: e.g., "Dr. Smith"
   - **Services**: Which services they provide
   - **Capacity**: Min/max guests per booking
3. Save

### 3. Set Up Schedules

Define when resources are available:

1. Go to `/admin` → **Collections** → **Schedules**
2. Create a schedule:
   - **Resource**: Link to resource
   - **Weekly Hours**: Set availability per day
   - **Break Times**: Lunch, etc.
   - **Exceptions**: Holidays, days off
3. Save

**Example Weekly Schedule:**

| Day | Hours | Break |
|-----|-------|-------|
| Monday | 9:00 - 17:00 | 12:00 - 13:00 |
| Tuesday | 9:00 - 17:00 | 12:00 - 13:00 |
| Wednesday | 9:00 - 13:00 | — |
| Thursday | 9:00 - 17:00 | 12:00 - 13:00 |
| Friday | 9:00 - 17:00 | 12:00 - 13:00 |
| Saturday | Closed | — |
| Sunday | Closed | — |

## Booking Flow

### Customer Journey

```
Browse Services (/services)
        ↓
Select Service
        ↓
Choose Date & Time (available slots)
        ↓
Select Resource (if multiple)
        ↓
Enter Details (name, email, phone)
        ↓
Payment (if required)
        ↓
Confirmation (email + calendar invite)
```

### Booking Wizard

The built-in `BookingWizard` handles the entire flow:

```tsx
import { BookingWizard } from '@bunyaan/asaas/reservations'

// On /booking page (via page template)
<BookingWizard />
```

### Programmatic Booking

```tsx
'use client'
import { useBookingFlow } from '@bunyaan/asaas/sdk'

function CustomBookingUI() {
  const {
    services,
    selectedService,
    setSelectedService,
    availableSlots,
    selectedSlot,
    setSelectedSlot,
    confirmBooking,
    isProcessing,
  } = useBookingFlow()
  
  // Build custom booking UI
}
```

## Availability API

### Check Available Slots

```typescript
// Server action or API
const slots = await fetch('/api/reserve/availability', {
  method: 'POST',
  body: JSON.stringify({
    serviceId: 'service-123',
    resourceId: 'resource-456',
    date: '2024-03-15',
  }),
})
```

### Hold a Slot

Temporarily reserve while customer completes booking:

```typescript
await fetch('/api/reserve/hold', {
  method: 'POST',
  body: JSON.stringify({
    serviceId: 'service-123',
    resourceId: 'resource-456',
    startTime: '2024-03-15T10:00:00Z',
  }),
})
```

## Guest vs. Member Booking

### Guest Booking

Enable in services:
- Set `allowGuestBooking` to `enabled`
- Guests enter details without account

### Member Booking

Require login:
- Set `allowGuestBooking` to `disabled`
- Pre-fills customer details from profile

## Admin Calendar

Manage bookings in the admin panel:

1. Go to `/admin` → **Collections** → **Bookings**
2. Use calendar view to see appointments
3. Filter by resource, service, or status

**Booking Status:**

| Status | Meaning |
|--------|---------|
| `pending` | Awaiting confirmation |
| `confirmed` | Booking confirmed |
| `cancelled` | Cancelled by customer or admin |
| `completed` | Appointment finished |
| `no_show` | Customer didn't attend |

## Notifications

Automatic notifications:
- **Booking Confirmation**: Sent immediately
- **Reminder**: Day before appointment
- **Cancellation**: When booking cancelled

Configure in Notification Settings.

## Calendar Integration

Bookings include `.ics` file for:
- Google Calendar
- Apple Calendar
- Outlook

## Deposits & Payments

### Fixed Deposit

```
Service Price: $100
Deposit: $25 (fixed amount)
Due on Arrival: $75
```

### Percentage Deposit

```
Service Price: $100
Deposit: 25%
Due on Arrival: $75
```

Configure per service in admin.

## Buffer Time

Add time between appointments:

| Setting | Description |
|---------|-------------|
| **Buffer Before** | Prep time before appointment |
| **Buffer After** | Cleanup time after |

Example: 30-min service + 15-min buffer = 45-min slot.

## Best Practices

1. **Set realistic durations**: Include prep and cleanup time
2. **Configure buffers**: Prevent back-to-back stress
3. **Use exceptions**: Mark holidays and vacations
4. **Enable reminders**: Reduce no-shows
5. **Allow cancellation**: Set cancellation policy

## Learn More

- **[Payload Reserve](https://github.com/innovixx/payload-reserve)** — Underlying booking plugin documentation

## Related

- [E-commerce Guide](./ecommerce.md) — Product checkout
- [Currency Guide](./currency.md) — Service pricing
- [Notifications Guide](./notifications.md) — Booking emails
- [Plugin Ecosystem Guide](./plugins.md) — All bundled plugins

---

[← Back to Feature Guides](../README.md#-feature-guides)
