← [Back to Documentation](../README.md)

---

# Tutorial: Build a Clinic Website

Welcome! In this tutorial, you'll build a complete medical clinic website using Asaas.

## What You'll Build

A fully functional clinic website with:

- **Home page** with hero, services overview, and testimonials
- **About Us page** with team information
- **Contact page** with form and location
- **Booking system** for appointments
- **User accounts** for patients to manage bookings
- **Multi-language** support (English, Arabic, Italian)
- **Multi-currency** pricing (GBP, USD, EUR)
- **Stripe payments** for deposits
- **Custom block** displaying doctors

## Final Result

By the end, you'll have a website where:

1. Visitors browse the clinic and services
2. Patients book appointments online
3. Users switch between 3 languages
4. Prices display in their preferred currency
5. Payments process through Stripe
6. Content is editable inline by editors

## Prerequisites

- Node.js ≥ 20
- pnpm ≥ 10
- MongoDB (local or Atlas)
- Basic knowledge of React and TypeScript
- Stripe account (for payments)

## Time Estimate

About 2-3 hours to complete all parts.

## Tutorial Parts

| Part | Topic | What You'll Do |
|------|-------|----------------|
| [1. Setup](./01-setup.md) | Project Setup | Scaffold and configure the project |
| [2. Pages](./02-pages.md) | Create Pages | Build Home, About, Contact pages |
| [3. Locale](./03-locale.md) | Multi-Language | Add English, Arabic, Italian |
| [4. Currency](./04-currency.md) | Multi-Currency | Enable GBP, USD, EUR |
| [5. Services](./05-services.md) | Clinic Services | Create consultation services |
| [6. Booking](./06-booking.md) | Appointment System | Set up doctors and schedules |
| [7. Payments](./07-payments.md) | Stripe Integration | Configure payment gateway |
| [8. Custom Block](./08-custom-block.md) | DoctorCard Block | Build a custom block |
| [9. Auth](./09-auth.md) | User Accounts | Enable patient registration |
| [10. Launch](./10-launch.md) | Deployment | Deploy to production |

## Project Structure

```
bright-smile-clinic/
├── src/
│   ├── app/
│   │   └── (frontend)/
│   ├── blocks/
│   │   └── DoctorCard/        # Custom block we'll create
│   ├── i18n/
│   │   └── userLocales.ts     # Custom translations
│   └── payload.config.ts
├── .env
└── package.json
```

## Let's Get Started

Ready? Let's begin with [Part 1: Setup](./01-setup.md).

---

> **Tip**: Each part builds on the previous one. Complete them in order for the best experience.

---

← [Back to Documentation](../README.md)
