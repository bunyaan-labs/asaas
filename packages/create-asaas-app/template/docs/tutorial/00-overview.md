← [Back to Documentation](../README.md)

---

# Tutorial: Build a Clinic Website

Welcome! In this tutorial, you'll build a complete medical clinic website using Asaas.

## What You'll Build

A fully functional clinic website with:

- **Home page** with hero, services overview, and testimonials
- **About Us page** with team information
- **Contact page** with form and location
- **Website settings** with branding, theme, and contact info
- **Multi-language** support (English, Arabic, Italian)
- **Multi-currency** pricing (GBP, USD, EUR)
- **Booking system** for appointments
- **Stripe payments** for deposits
- **User authentication** with 2FA and email verification
- **Patient reports** collection with email notifications
- **Custom blocks** (DoctorCard, Reports List, Booking, Checkout)
- **Custom header & footer** with the clinic's branding

## Final Result

By the end, you'll have a website where:

1. Visitors browse the clinic and services
2. Patients book appointments online
3. Users switch between 3 languages
4. Prices display in their preferred currency
5. Payments process through Stripe
6. Doctors publish patient reports with file attachments
7. Patients receive email notifications when reports are ready
8. Content is editable inline by editors

## Prerequisites

- Node.js ≥ 20
- pnpm ≥ 10
- MongoDB (local or Atlas)
- Basic knowledge of React and TypeScript
- Stripe account (for payments)

## Time Estimate

About 4-5 hours to complete all parts.

## Tutorial Parts

| Lesson | Topic | What You'll Do |
|--------|-------|----------------|
| [01. Setup](./01-setup.md) | Project Setup | Scaffold, configure, and explore seed pages |
| [02. Website Settings](./02-website-settings.md) | Site Configuration | Set identity, theme, locale, currency, contact |
| [03. Pages](./03-pages.md) | Create Pages | Build Home, About, Contact pages |
| [04. Locale](./04-locale.md) | Multi-Language | Add English, Arabic, Italian |
| [05. Currency](./05-currency.md) | Multi-Currency | Enable GBP, USD, EUR |
| [06. Services](./06-services.md) | Clinic Services | Create consultation services |
| [07. Booking](./07-booking.md) | Appointment System | Set up doctors and schedules |
| [08. Payments](./08-payments.md) | Stripe Integration | Configure payment gateway |
| [09. Custom Block](./09-custom-block.md) | DoctorCard Block | Build a custom block |
| [10. Auth](./10-auth.md) | User Accounts | Enable patient registration |
| [11. Auth Settings](./11-auth-settings.md) | Security Options | Configure 2FA, verification, password reset |
| [12. Custom Booking UI](./12-custom-booking.md) | Booking Block | Create branded booking wizard |
| [13. Custom Checkout UI](./13-custom-checkout.md) | Checkout Block | Create branded checkout form |
| [14. Email Templates](./14-email.md) | Notifications | Customize booking & contact emails |
| [15. Patient Reports](./15-patient-reports.md) | Reports Collection | Create reports with rich text and notifications |
| [16. Report Media](./16-report-media.md) | File Attachments | Attach files to patient reports |
| [17. Reports Block](./17-reports-block.md) | Custom UI Block | Display patient reports on account page |
| [18. Custom Header](./18-custom-header.md) | Header Component | Build a branded header with navigation |
| [19. Custom Footer](./19-custom-footer.md) | Footer Component | Build a branded footer with newsletter |
| [20. Launch](./20-launch.md) | Deployment | Deploy to production |

## Project Structure

```
bright-smile-clinic/
├── src/
│   ├── app/
│   │   └── (frontend)/
│   │       └── account/
│   │           └── reports/
│   │               └── [id]/
│   ├── blocks/
│   │   ├── DoctorCard/           # Doctor display block
│   │   ├── PatientReportsBlock/  # Reports list block
│   │   ├── ClinicBookingCard/    # Custom booking UI
│   │   └── ClinicCheckout/       # Custom checkout UI
│   ├── collections/
│   │   ├── PatientReports.ts     # Patient reports collection
│   │   └── ReportMedia.ts        # Report attachments
│   ├── components/
│   │   ├── Header/               # Custom header
│   │   │   ├── HeaderServer.tsx
│   │   │   ├── HeaderClient.tsx
│   │   │   └── Header.css
│   │   ├── Footer/               # Custom footer
│   │   │   ├── FooterServer.tsx
│   │   │   ├── FooterClient.tsx
│   │   │   └── Footer.css
│   │   └── ReportAttachments.tsx
│   ├── emails/                   # Custom email templates
│   │   ├── booking-confirmed-admin.tsx
│   │   ├── booking-confirmed-customer.tsx
│   │   ├── contact-form-admin.tsx
│   │   ├── contact-form-confirmation.tsx
│   │   └── report-ready.tsx
│   ├── i18n/
│   │   └── userLocales.ts        # Custom translations
│   ├── lib/
│   │   └── email.ts              # Email sending utilities
│   └── payload.config.ts
├── media/
│   └── reports/                  # Patient report attachments
├── .env
└── package.json
```

## Learning Path

The tutorial is organized in three phases:

### Phase 1: Foundation (Lessons 1-5)
Set up the project, configure website settings, create pages, and enable multi-language/multi-currency support.

### Phase 2: Features (Lessons 6-14)
Build the booking system, integrate payments, create custom blocks, set up authentication, and customize emails.

### Phase 3: Advanced (Lessons 15-20)
Create custom collections with notifications, build branded header/footer components, and deploy to production.

## Let's Get Started

Ready? Let's begin with [Lesson 1: Setup](./01-setup.md).

---

> **Tip**: Each lesson builds on the previous one. Complete them in order for the best experience. Each lesson ends with a checkpoint to verify your progress.

---

← [Back to Documentation](../README.md)
