← [Back to Documentation](../README.md)

---

# Lesson 14: Customize Email Templates

Let's customize the email notifications using Asaas's email system and your custom translations.

## Asaas Email Architecture

Asaas provides a unified email system that:
- Uses React Email for template rendering
- Integrates with your localization system
- Pulls theme colors for consistent branding
- Works with Asaas's notification hooks

## What Emails We'll Customize

| Event | Recipients | Purpose |
|-------|------------|---------|
| Booking Confirmed | Patient + Admin | Appointment details |
| Booking Reminder | Patient | Day-before reminder |
| Contact Form Submitted | Admin + Sender | Message received |

## Understanding Asaas Email Integration

Asaas emails integrate with:
- **Locale system**: Use `getLocaleMessages()` for translations
- **Theme system**: Pull colors from your theme config
- **Notification system**: Hook into `onBookingConfirmed`, `onContactSubmitted`
- **Media system**: Reference uploaded logos and images

## Create Email Templates Folder

```bash
mkdir -p src/emails
mkdir -p src/emails/components
```

## Create Shared Email Components

First, create reusable components that follow Asaas patterns.

### Email Header Component

Create `src/emails/components/EmailHeader.tsx`:

```tsx
import { Section, Img, Text } from '@react-email/components'
import type { ThemeColors } from '@bunyaan/asaas/theme'

interface EmailHeaderProps {
  logoUrl: string
  siteName: string
  theme: ThemeColors
}

export function EmailHeader({ logoUrl, siteName, theme }: EmailHeaderProps) {
  return (
    <Section style={{
      padding: '30px 30px 10px',
      textAlign: 'center' as const,
      backgroundColor: theme.background,
    }}>
      <Img
        src={logoUrl}
        alt={siteName}
        width={150}
        style={{ margin: '0 auto' }}
      />
    </Section>
  )
}
```

### Email Footer Component

Create `src/emails/components/EmailFooter.tsx`:

```tsx
import { Section, Text, Link, Hr } from '@react-email/components'
import type { ThemeColors } from '@bunyaan/asaas/theme'

interface EmailFooterProps {
  clinic: {
    name: string
    address: string
    phone: string
    email: string
  }
  theme: ThemeColors
  locale: string
}

// Footer translations
const footerText = {
  en: {
    visitUs: 'Visit Us',
    contact: 'Contact',
    automated: 'This is an automated message from',
  },
  ar: {
    visitUs: 'زورونا',
    contact: 'اتصل بنا',
    automated: 'هذه رسالة آلية من',
  },
  it: {
    visitUs: 'Vieni a Trovarci',
    contact: 'Contattaci',
    automated: 'Questo è un messaggio automatico da',
  },
}

export function EmailFooter({ clinic, theme, locale }: EmailFooterProps) {
  const t = footerText[locale as keyof typeof footerText] || footerText.en
  const isRTL = locale === 'ar'

  return (
    <>
      <Hr style={{ borderColor: theme.border, margin: '30px' }} />
      <Section style={{ 
        textAlign: 'center' as const, 
        padding: '0 30px 30px',
        direction: isRTL ? 'rtl' : 'ltr',
      }}>
        <Text style={{ 
          fontSize: '12px', 
          color: theme.mutedForeground,
          marginBottom: '8px',
        }}>
          {t.visitUs}
        </Text>
        <Text style={{ 
          fontSize: '14px', 
          fontWeight: 'bold',
          color: theme.foreground,
          margin: '0 0 4px',
        }}>
          {clinic.name}
        </Text>
        <Text style={{ 
          fontSize: '14px', 
          color: theme.mutedForeground,
          margin: '0 0 4px',
        }}>
          {clinic.address}
        </Text>
        <Text style={{ fontSize: '14px', margin: 0 }}>
          <Link href={`tel:${clinic.phone}`} style={{ color: theme.primary }}>
            {clinic.phone}
          </Link>
          {' • '}
          <Link href={`mailto:${clinic.email}`} style={{ color: theme.primary }}>
            {clinic.email}
          </Link>
        </Text>
        <Text style={{ 
          fontSize: '11px', 
          color: theme.mutedForeground,
          marginTop: '20px',
        }}>
          {t.automated} {clinic.name}
        </Text>
      </Section>
    </>
  )
}
```

### Email Button Component

Create `src/emails/components/EmailButton.tsx`:

```tsx
import { Link } from '@react-email/components'
import type { ThemeColors } from '@bunyaan/asaas/theme'

interface EmailButtonProps {
  href: string
  children: React.ReactNode
  theme: ThemeColors
  variant?: 'primary' | 'secondary'
}

export function EmailButton({ 
  href, 
  children, 
  theme, 
  variant = 'primary' 
}: EmailButtonProps) {
  const isPrimary = variant === 'primary'
  
  return (
    <Link
      href={href}
      style={{
        backgroundColor: isPrimary ? theme.primary : theme.background,
        borderRadius: '8px',
        border: isPrimary ? 'none' : `1px solid ${theme.border}`,
        color: isPrimary ? theme.primaryForeground : theme.foreground,
        fontSize: '14px',
        fontWeight: 'bold',
        textDecoration: 'none',
        padding: '12px 24px',
        display: 'inline-block',
      }}
    >
      {children}
    </Link>
  )
}
```

## Booking Confirmation Email (Admin)

Create `src/emails/booking-confirmed-admin.tsx`:

```tsx
import {
  Html,
  Head,
  Body,
  Container,
  Section,
  Text,
  Heading,
  Link,
  Hr,
} from '@react-email/components'
import { EmailHeader } from './components/EmailHeader'
import { EmailFooter } from './components/EmailFooter'
import { EmailButton } from './components/EmailButton'
import type { ThemeColors } from '@bunyaan/asaas/theme'

interface BookingConfirmedAdminEmailProps {
  booking: {
    id: string
    service: string
    date: string
    time: string
    duration: number
  }
  customer: {
    name: string
    email: string
    phone: string
  }
  doctor: {
    name: string
  }
  notes?: string
  adminUrl: string
  locale: string
  // Asaas integration
  theme: ThemeColors
  clinic: {
    name: string
    address: string
    phone: string
    email: string
  }
  logoUrl: string
}

export function BookingConfirmedAdminEmail({
  booking,
  customer,
  doctor,
  notes,
  adminUrl,
  locale,
  theme,
  clinic,
  logoUrl,
}: BookingConfirmedAdminEmailProps) {
  const isRTL = locale === 'ar'

  return (
    <Html lang={locale} dir={isRTL ? 'rtl' : 'ltr'}>
      <Head />
      <Body style={{
        backgroundColor: theme.surface,
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        margin: 0,
        padding: '20px 0',
      }}>
        <Container style={{
          backgroundColor: theme.background,
          margin: '0 auto',
          maxWidth: '600px',
          borderRadius: '12px',
          overflow: 'hidden',
        }}>
          <EmailHeader logoUrl={logoUrl} siteName={clinic.name} theme={theme} />

          {/* Title */}
          <Heading style={{
            fontSize: '24px',
            fontWeight: 'bold',
            textAlign: 'center' as const,
            margin: '30px 0 20px',
            color: theme.foreground,
          }}>
            🗓️ New Booking Received
          </Heading>

          <Text style={{
            fontSize: '16px',
            color: theme.mutedForeground,
            padding: '0 30px',
            textAlign: 'center' as const,
          }}>
            A new appointment has been booked. Here are the details:
          </Text>

          {/* Booking Details Card */}
          <Section style={{
            backgroundColor: theme.card,
            border: `1px solid ${theme.border}`,
            borderRadius: '12px',
            padding: '24px',
            margin: '20px 30px',
          }}>
            <Text style={{
              fontSize: '12px',
              fontWeight: 'bold',
              color: theme.primary,
              textTransform: 'uppercase' as const,
              letterSpacing: '1px',
              marginBottom: '16px',
            }}>
              Appointment Details
            </Text>

            <table style={{ width: '100%' }}>
              <tbody>
                <DetailRow label="Service" value={booking.service} theme={theme} />
                <DetailRow label="Date" value={booking.date} theme={theme} />
                <DetailRow label="Time" value={booking.time} theme={theme} />
                <DetailRow label="Duration" value={`${booking.duration} minutes`} theme={theme} />
                <DetailRow label="Doctor" value={doctor.name} theme={theme} />
              </tbody>
            </table>
          </Section>

          {/* Customer Details Card */}
          <Section style={{
            backgroundColor: theme.card,
            border: `1px solid ${theme.border}`,
            borderRadius: '12px',
            padding: '24px',
            margin: '20px 30px',
          }}>
            <Text style={{
              fontSize: '12px',
              fontWeight: 'bold',
              color: theme.primary,
              textTransform: 'uppercase' as const,
              letterSpacing: '1px',
              marginBottom: '16px',
            }}>
              Patient Information
            </Text>

            <table style={{ width: '100%' }}>
              <tbody>
                <DetailRow label="Name" value={customer.name} theme={theme} />
                <DetailRow 
                  label="Email" 
                  value={
                    <Link href={`mailto:${customer.email}`} style={{ color: theme.primary }}>
                      {customer.email}
                    </Link>
                  } 
                  theme={theme} 
                />
                <DetailRow 
                  label="Phone" 
                  value={
                    <Link href={`tel:${customer.phone}`} style={{ color: theme.primary }}>
                      {customer.phone}
                    </Link>
                  } 
                  theme={theme} 
                />
              </tbody>
            </table>
          </Section>

          {/* Notes */}
          {notes && (
            <Section style={{
              backgroundColor: theme.muted,
              borderRadius: '12px',
              padding: '20px',
              margin: '20px 30px',
            }}>
              <Text style={{
                fontSize: '12px',
                fontWeight: 'bold',
                color: theme.mutedForeground,
                marginBottom: '8px',
              }}>
                Patient Notes
              </Text>
              <Text style={{
                fontSize: '14px',
                color: theme.foreground,
                fontStyle: 'italic',
                margin: 0,
              }}>
                {notes}
              </Text>
            </Section>
          )}

          {/* Action Button */}
          <Section style={{ textAlign: 'center' as const, padding: '10px 30px 30px' }}>
            <EmailButton 
              href={`${adminUrl}/admin/collections/bookings/${booking.id}`}
              theme={theme}
            >
              View in Admin Panel
            </EmailButton>
          </Section>

          <EmailFooter clinic={clinic} theme={theme} locale={locale} />
        </Container>
      </Body>
    </Html>
  )
}

// Helper component for detail rows
function DetailRow({ 
  label, 
  value, 
  theme 
}: { 
  label: string
  value: React.ReactNode
  theme: ThemeColors 
}) {
  return (
    <tr>
      <td style={{
        color: theme.mutedForeground,
        fontSize: '14px',
        padding: '6px 0',
        width: '100px',
      }}>
        {label}:
      </td>
      <td style={{
        color: theme.foreground,
        fontSize: '14px',
        fontWeight: 500,
        padding: '6px 0',
      }}>
        {value}
      </td>
    </tr>
  )
}

export default BookingConfirmedAdminEmail
```

## Booking Confirmation Email (Customer)

Create `src/emails/booking-confirmed-customer.tsx`:

```tsx
import {
  Html,
  Head,
  Body,
  Container,
  Section,
  Text,
  Heading,
  Hr,
  Link,
} from '@react-email/components'
import { EmailHeader } from './components/EmailHeader'
import { EmailFooter } from './components/EmailFooter'
import { EmailButton } from './components/EmailButton'
import type { ThemeColors } from '@bunyaan/asaas/theme'

interface BookingConfirmedCustomerEmailProps {
  booking: {
    id: string
    service: string
    date: string
    time: string
    duration: number
  }
  customer: {
    name: string
  }
  doctor: {
    name: string
  }
  calendarLink: string
  manageBookingUrl: string
  locale: string
  // Asaas integration
  theme: ThemeColors
  clinic: {
    name: string
    address: string
    phone: string
    email: string
  }
  logoUrl: string
}

// Translations from Asaas locale system
const translations = {
  en: {
    greeting: 'Hi',
    confirmed: 'Your Appointment is Confirmed!',
    intro: 'Thank you for booking with us. Here are your appointment details:',
    appointmentDetails: 'Appointment Details',
    service: 'Service',
    date: 'Date',
    time: 'Time',
    duration: 'Duration',
    doctor: 'Doctor',
    minutes: 'minutes',
    location: 'Location',
    addToCalendar: 'Add to Calendar',
    manageBooking: 'Manage Booking',
    needToChange: 'Need to reschedule or cancel?',
    manageText: 'You can manage your booking online anytime.',
    reminder: 'We\'ll send you a reminder the day before your appointment.',
    questions: 'If you have any questions, please contact us at',
    seeYouSoon: 'We look forward to seeing you!',
  },
  ar: {
    greeting: 'مرحباً',
    confirmed: 'تم تأكيد موعدك!',
    intro: 'شكراً لحجزك معنا. إليك تفاصيل موعدك:',
    appointmentDetails: 'تفاصيل الموعد',
    service: 'الخدمة',
    date: 'التاريخ',
    time: 'الوقت',
    duration: 'المدة',
    doctor: 'الطبيب',
    minutes: 'دقيقة',
    location: 'الموقع',
    addToCalendar: 'إضافة للتقويم',
    manageBooking: 'إدارة الحجز',
    needToChange: 'هل تحتاج لإعادة الجدولة أو الإلغاء؟',
    manageText: 'يمكنك إدارة حجزك عبر الإنترنت في أي وقت.',
    reminder: 'سنرسل لك تذكيراً قبل موعدك بيوم.',
    questions: 'إذا كان لديك أي أسئلة، يرجى الاتصال بنا على',
    seeYouSoon: 'نتطلع لرؤيتك!',
  },
  it: {
    greeting: 'Ciao',
    confirmed: 'Il Tuo Appuntamento è Confermato!',
    intro: 'Grazie per aver prenotato con noi. Ecco i dettagli del tuo appuntamento:',
    appointmentDetails: 'Dettagli Appuntamento',
    service: 'Servizio',
    date: 'Data',
    time: 'Ora',
    duration: 'Durata',
    doctor: 'Medico',
    minutes: 'minuti',
    location: 'Luogo',
    addToCalendar: 'Aggiungi al Calendario',
    manageBooking: 'Gestisci Prenotazione',
    needToChange: 'Hai bisogno di riprogrammare o cancellare?',
    manageText: 'Puoi gestire la tua prenotazione online in qualsiasi momento.',
    reminder: 'Ti invieremo un promemoria il giorno prima del tuo appuntamento.',
    questions: 'Se hai domande, contattaci al',
    seeYouSoon: 'Non vediamo l\'ora di vederti!',
  },
}

export function BookingConfirmedCustomerEmail({
  booking,
  customer,
  doctor,
  calendarLink,
  manageBookingUrl,
  locale = 'en',
  theme,
  clinic,
  logoUrl,
}: BookingConfirmedCustomerEmailProps) {
  const t = translations[locale as keyof typeof translations] || translations.en
  const isRTL = locale === 'ar'

  // Success green that works with any theme
  const successBg = '#f0fdf4'
  const successBorder = '#bbf7d0'
  const successText = '#166534'

  return (
    <Html lang={locale} dir={isRTL ? 'rtl' : 'ltr'}>
      <Head />
      <Body style={{
        backgroundColor: theme.surface,
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        margin: 0,
        padding: '20px 0',
      }}>
        <Container style={{
          backgroundColor: theme.background,
          margin: '0 auto',
          maxWidth: '600px',
          borderRadius: '12px',
          overflow: 'hidden',
        }}>
          <EmailHeader logoUrl={logoUrl} siteName={clinic.name} theme={theme} />

          {/* Success Icon & Title */}
          <Section style={{ textAlign: 'center' as const }}>
            <Text style={{
              fontSize: '48px',
              color: successText,
              margin: '20px 0 0',
            }}>
              ✓
            </Text>
            <Heading style={{
              fontSize: '24px',
              fontWeight: 'bold',
              textAlign: 'center' as const,
              margin: '10px 0 30px',
              color: theme.foreground,
            }}>
              {t.confirmed}
            </Heading>
          </Section>

          {/* Greeting */}
          <Text style={{
            fontSize: '16px',
            color: theme.foreground,
            padding: '0 30px',
            margin: '0 0 16px',
          }}>
            {t.greeting} {customer.name},
          </Text>
          <Text style={{
            fontSize: '16px',
            color: theme.mutedForeground,
            padding: '0 30px',
            margin: '0 0 20px',
          }}>
            {t.intro}
          </Text>

          {/* Appointment Card */}
          <Section style={{
            backgroundColor: successBg,
            border: `1px solid ${successBorder}`,
            borderRadius: '12px',
            padding: '24px',
            margin: '0 30px 20px',
          }}>
            <Text style={{
              fontSize: '12px',
              fontWeight: 'bold',
              color: successText,
              textTransform: 'uppercase' as const,
              letterSpacing: '1px',
              marginBottom: '16px',
            }}>
              {t.appointmentDetails}
            </Text>

            <table style={{ width: '100%' }}>
              <tbody>
                <tr>
                  <td style={{ color: theme.mutedForeground, fontSize: '14px', padding: '6px 0' }}>
                    {t.service}:
                  </td>
                  <td style={{ color: theme.foreground, fontSize: '14px', fontWeight: 500, padding: '6px 0' }}>
                    {booking.service}
                  </td>
                </tr>
                <tr>
                  <td style={{ color: theme.mutedForeground, fontSize: '14px', padding: '6px 0' }}>
                    {t.date}:
                  </td>
                  <td style={{ color: successText, fontSize: '14px', fontWeight: 'bold', padding: '6px 0' }}>
                    {booking.date}
                  </td>
                </tr>
                <tr>
                  <td style={{ color: theme.mutedForeground, fontSize: '14px', padding: '6px 0' }}>
                    {t.time}:
                  </td>
                  <td style={{ color: successText, fontSize: '14px', fontWeight: 'bold', padding: '6px 0' }}>
                    {booking.time}
                  </td>
                </tr>
                <tr>
                  <td style={{ color: theme.mutedForeground, fontSize: '14px', padding: '6px 0' }}>
                    {t.duration}:
                  </td>
                  <td style={{ color: theme.foreground, fontSize: '14px', padding: '6px 0' }}>
                    {booking.duration} {t.minutes}
                  </td>
                </tr>
                <tr>
                  <td style={{ color: theme.mutedForeground, fontSize: '14px', padding: '6px 0' }}>
                    {t.doctor}:
                  </td>
                  <td style={{ color: theme.foreground, fontSize: '14px', padding: '6px 0' }}>
                    {doctor.name}
                  </td>
                </tr>
              </tbody>
            </table>

            <Hr style={{ borderColor: successBorder, margin: '16px 0' }} />

            {/* Location */}
            <Text style={{ fontSize: '12px', color: theme.mutedForeground, margin: '0 0 4px' }}>
              {t.location}
            </Text>
            <Text style={{ fontSize: '14px', color: theme.foreground, margin: 0 }}>
              {clinic.address}
            </Text>
          </Section>

          {/* Action Buttons */}
          <Section style={{ textAlign: 'center' as const, padding: '10px 30px 20px' }}>
            <EmailButton href={calendarLink} theme={theme}>
              📅 {t.addToCalendar}
            </EmailButton>
          </Section>

          {/* Manage Booking */}
          <Section style={{
            backgroundColor: theme.muted,
            padding: '20px 30px',
            textAlign: 'center' as const,
          }}>
            <Text style={{
              fontSize: '14px',
              fontWeight: 'bold',
              color: theme.foreground,
              margin: '0 0 8px',
            }}>
              {t.needToChange}
            </Text>
            <Text style={{
              fontSize: '14px',
              color: theme.mutedForeground,
              margin: '0 0 16px',
            }}>
              {t.manageText}
            </Text>
            <EmailButton href={manageBookingUrl} theme={theme} variant="secondary">
              {t.manageBooking}
            </EmailButton>
          </Section>

          {/* Reminder Note */}
          <Text style={{
            fontSize: '14px',
            color: theme.mutedForeground,
            textAlign: 'center' as const,
            padding: '20px 30px 0',
          }}>
            💡 {t.reminder}
          </Text>

          {/* Contact */}
          <Text style={{
            fontSize: '14px',
            color: theme.mutedForeground,
            textAlign: 'center' as const,
            padding: '10px 30px',
          }}>
            {t.questions}{' '}
            <Link href={`tel:${clinic.phone}`} style={{ color: theme.primary }}>
              {clinic.phone}
            </Link>
          </Text>

          {/* Sign-off */}
          <Text style={{
            fontSize: '16px',
            color: theme.foreground,
            textAlign: 'center' as const,
            padding: '10px 30px 0',
          }}>
            {t.seeYouSoon}
          </Text>

          <EmailFooter clinic={clinic} theme={theme} locale={locale} />
        </Container>
      </Body>
    </Html>
  )
}

export default BookingConfirmedCustomerEmail
```

## Contact Form Emails

Create `src/emails/contact-form-admin.tsx` and `src/emails/contact-form-confirmation.tsx` following the same patterns with theme integration.

## Export All Templates

Create `src/emails/index.ts`:

```typescript
export { BookingConfirmedAdminEmail } from './booking-confirmed-admin'
export { BookingConfirmedCustomerEmail } from './booking-confirmed-customer'
export { ContactFormAdminEmail } from './contact-form-admin'
export { ContactFormConfirmationEmail } from './contact-form-confirmation'

// Re-export components for custom templates
export { EmailHeader } from './components/EmailHeader'
export { EmailFooter } from './components/EmailFooter'
export { EmailButton } from './components/EmailButton'
```

## Integrate with Asaas Email System

Create `src/lib/email.ts`:

```typescript
import { render } from '@react-email/render'
import { 
  sendEmail, 
  getThemeColors,
  getLocaleMessages,
  getSiteSettings,
} from '@bunyaan/asaas/server'
import {
  BookingConfirmedAdminEmail,
  BookingConfirmedCustomerEmail,
  ContactFormAdminEmail,
  ContactFormConfirmationEmail,
} from '@/emails'

/**
 * Get email configuration from Asaas settings
 */
async function getEmailConfig(locale: string) {
  const siteSettings = await getSiteSettings()
  const themeColors = await getThemeColors()
  
  return {
    theme: themeColors,
    clinic: {
      name: siteSettings.siteName,
      address: siteSettings.address,
      phone: siteSettings.phone,
      email: siteSettings.email,
    },
    logoUrl: siteSettings.logo?.url || '',
    adminEmail: siteSettings.adminEmail,
    siteUrl: siteSettings.siteUrl,
  }
}

/**
 * Send booking confirmation emails
 */
export async function sendBookingConfirmationEmails(
  booking: any, 
  locale: string
) {
  const config = await getEmailConfig(locale)

  // Render and send admin email
  const adminHtml = await render(
    BookingConfirmedAdminEmail({
      booking: {
        id: booking.id,
        service: booking.service.title,
        date: formatDate(booking.date, locale),
        time: formatTime(booking.time, locale),
        duration: booking.service.duration,
      },
      customer: {
        name: `${booking.customer.firstName} ${booking.customer.lastName}`,
        email: booking.customer.email,
        phone: booking.customer.phone,
      },
      doctor: { name: booking.resource.name },
      notes: booking.notes,
      adminUrl: config.siteUrl,
      locale,
      theme: config.theme,
      clinic: config.clinic,
      logoUrl: config.logoUrl,
    })
  )

  await sendEmail({
    to: config.adminEmail,
    subject: `New Booking: ${booking.service.title} - ${formatDate(booking.date, locale)}`,
    html: adminHtml,
  })

  // Render and send customer email
  const customerHtml = await render(
    BookingConfirmedCustomerEmail({
      booking: {
        id: booking.id,
        service: booking.service.title,
        date: formatDate(booking.date, locale),
        time: formatTime(booking.time, locale),
        duration: booking.service.duration,
      },
      customer: { name: booking.customer.firstName },
      doctor: { name: booking.resource.name },
      calendarLink: `${config.siteUrl}/api/calendar/${booking.id}`,
      manageBookingUrl: `${config.siteUrl}/bookings/${booking.id}`,
      locale,
      theme: config.theme,
      clinic: config.clinic,
      logoUrl: config.logoUrl,
    })
  )

  await sendEmail({
    to: booking.customer.email,
    subject: getBookingSubject(locale),
    html: customerHtml,
  })
}

/**
 * Send contact form emails
 */
export async function sendContactFormEmails(
  submission: any, 
  locale: string
) {
  const config = await getEmailConfig(locale)

  // Admin notification
  const adminHtml = await render(
    ContactFormAdminEmail({
      sender: {
        name: submission.name,
        email: submission.email,
        phone: submission.phone,
      },
      subject: submission.subject,
      message: submission.message,
      submittedAt: new Date().toLocaleString(locale),
      locale,
      theme: config.theme,
      clinic: config.clinic,
      logoUrl: config.logoUrl,
    })
  )

  await sendEmail({
    to: config.adminEmail,
    subject: `Contact Form: ${submission.subject}`,
    html: adminHtml,
  })

  // Sender confirmation
  const confirmationHtml = await render(
    ContactFormConfirmationEmail({
      sender: { name: submission.name },
      subject: submission.subject,
      message: submission.message,
      locale,
      theme: config.theme,
      clinic: config.clinic,
      logoUrl: config.logoUrl,
    })
  )

  await sendEmail({
    to: submission.email,
    subject: getContactConfirmationSubject(locale),
    html: confirmationHtml,
  })
}

// Helpers
function formatDate(date: string, locale: string): string {
  return new Date(date).toLocaleDateString(locale, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function formatTime(time: string, locale: string): string {
  const [hours, minutes] = time.split(':')
  const date = new Date()
  date.setHours(parseInt(hours), parseInt(minutes))
  return date.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getBookingSubject(locale: string): string {
  const subjects: Record<string, string> = {
    en: 'Your Appointment is Confirmed ✓',
    ar: 'تم تأكيد موعدك ✓',
    it: 'Il Tuo Appuntamento è Confermato ✓',
  }
  return subjects[locale] || subjects.en
}

function getContactConfirmationSubject(locale: string): string {
  const subjects: Record<string, string> = {
    en: 'We Received Your Message',
    ar: 'استلمنا رسالتك',
    it: 'Abbiamo Ricevuto il Tuo Messaggio',
  }
  return subjects[locale] || subjects.en
}
```

## Hook Into Asaas Notifications

Update `src/payload.config.ts` to hook into Asaas events:

```typescript
import { sendBookingConfirmationEmails, sendContactFormEmails } from '@/lib/email'

export default buildConfig({
  plugins: [
    asaasPlugin({
      // ... other config
      
      notifications: {
        // Hook into booking confirmation
        onBookingConfirmed: async ({ booking, locale }) => {
          await sendBookingConfirmationEmails(booking, locale)
        },
        
        // Hook into contact form submission
        onContactSubmitted: async ({ submission, locale }) => {
          await sendContactFormEmails(submission, locale)
        },
      },
    }),
  ],
})
```

## Install Dependencies

```bash
pnpm add @react-email/components
```

## Preview Emails Locally

Create `src/app/(frontend)/email-preview/page.tsx`:

```tsx
import { BookingConfirmedCustomerEmail } from '@/emails'
import { getThemeColors, getSiteSettings } from '@bunyaan/asaas/server'

export default async function EmailPreview() {
  const theme = await getThemeColors()
  const settings = await getSiteSettings()

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Email Preview</h1>
      <div className="border rounded-lg overflow-hidden">
        <BookingConfirmedCustomerEmail
          booking={{
            id: 'preview-123',
            service: 'General Consultation',
            date: 'Monday, March 15, 2024',
            time: '10:00 AM',
            duration: 30,
          }}
          customer={{ name: 'John' }}
          doctor={{ name: 'Dr. Sarah Smith' }}
          calendarLink="#"
          manageBookingUrl="#"
          locale="en"
          theme={theme}
          clinic={{
            name: settings.siteName,
            address: settings.address || '123 Clinic St',
            phone: settings.phone || '+1 234 567 890',
            email: settings.email || 'info@clinic.com',
          }}
          logoUrl={settings.logo?.url || ''}
        />
      </div>
    </div>
  )
}
```

Visit [http://localhost:3030/email-preview](http://localhost:3030/email-preview) to see the email with your actual theme colors.

## Test With Real Email

1. Configure SMTP in `.env`:
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your-email@gmail.com
   SMTP_PASS=your-app-password
   ```
2. Make a test booking
3. Check both admin and customer inboxes

## Asaas Features Used in Emails

| Feature | Usage |
|---------|-------|
| `getThemeColors()` | Pull theme colors for consistent branding |
| `getSiteSettings()` | Get clinic name, logo, contact info |
| `sendEmail()` | Asaas unified email sending |
| `onBookingConfirmed` | Hook into booking events |
| `onContactSubmitted` | Hook into contact events |
| Locale-aware formatting | `formatDate()`, `formatTime()` |
| RTL support | `dir={isRTL ? 'rtl' : 'ltr'}` |
| Translations | Inline translation objects |

## What We've Done

✅ Created reusable email components (Header, Footer, Button)  
✅ Built booking confirmation emails with theme integration  
✅ Built contact form emails with localization  
✅ Integrated with Asaas notification hooks  
✅ Used Asaas theme colors throughout  
✅ Added RTL support for Arabic  
✅ Created email preview page

## Customization Ideas

- Add appointment QR code for easy check-in
- Create reminder emails (1 day, 1 hour before)
- Add cancellation confirmation email
- Include social media links in footer
- Add promotional banner for first-time customers

## Tutorial Complete!

Congratulations! You've built a complete clinic website with:

| Part | What You Built |
|------|----------------|
| 1-2 | Project setup and configuration |
| 3 | Multilingual pages (EN, AR, IT) |
| 4 | Services with booking |
| 5 | Contact form |
| 6 | Navigation and layout |
| 7 | Theme customization |
| 8 | Custom DoctorCard block (Asaas features) |
| 9 | User authentication |
| 10 | Production deployment |
| 11 | Custom booking block (Asaas features) |
| 12 | Custom checkout block (Asaas features) |
| 13 | Email templates with theme integration |

## Next Steps

→ [Lesson 15: Patient Reports](./15-patient-reports.md)

---

← [Back to Documentation](../README.md)
