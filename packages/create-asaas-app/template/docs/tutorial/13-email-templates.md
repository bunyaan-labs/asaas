← [Back to Documentation](../README.md)

---

# Part 13: Customize Email Templates

Let's customize the email notifications sent when patients book appointments or send contact messages.

## What Emails We'll Customize

| Event | Recipients | Purpose |
|-------|------------|---------|
| Booking Confirmed | Patient + Admin | Appointment details |
| Booking Reminder | Patient | Day-before reminder |
| Contact Form Submitted | Admin + Sender | Message received |

## Email Template Architecture

Asaas uses React Email for templates. Each template:
- Receives data as props
- Renders HTML email
- Supports localization
- Can include dynamic content

## Create Email Templates Folder

```bash
mkdir -p src/emails
```

## Booking Confirmation Email

### Admin Notification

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
  Hr,
  Link,
  Img,
} from '@react-email/components'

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
}

export function BookingConfirmedAdminEmail({
  booking,
  customer,
  doctor,
  notes,
  adminUrl,
  locale,
}: BookingConfirmedAdminEmailProps) {
  const isRTL = locale === 'ar'
  
  return (
    <Html lang={locale} dir={isRTL ? 'rtl' : 'ltr'}>
      <Head />
      <Body style={main}>
        <Container style={container}>
          {/* Header */}
          <Section style={header}>
            <Img
              src="https://yoursite.com/logo.png"
              alt="Bright Smile Clinic"
              width={150}
              style={logo}
            />
          </Section>

          {/* Title */}
          <Heading style={heading}>
            🗓️ New Booking Received
          </Heading>

          <Text style={paragraph}>
            A new appointment has been booked. Here are the details:
          </Text>

          {/* Booking Details Card */}
          <Section style={card}>
            <Text style={cardTitle}>Appointment Details</Text>
            
            <table style={table}>
              <tbody>
                <tr>
                  <td style={labelCell}>Service:</td>
                  <td style={valueCell}>{booking.service}</td>
                </tr>
                <tr>
                  <td style={labelCell}>Date:</td>
                  <td style={valueCell}>{booking.date}</td>
                </tr>
                <tr>
                  <td style={labelCell}>Time:</td>
                  <td style={valueCell}>{booking.time}</td>
                </tr>
                <tr>
                  <td style={labelCell}>Duration:</td>
                  <td style={valueCell}>{booking.duration} minutes</td>
                </tr>
                <tr>
                  <td style={labelCell}>Doctor:</td>
                  <td style={valueCell}>{doctor.name}</td>
                </tr>
              </tbody>
            </table>
          </Section>

          {/* Customer Details Card */}
          <Section style={card}>
            <Text style={cardTitle}>Patient Information</Text>
            
            <table style={table}>
              <tbody>
                <tr>
                  <td style={labelCell}>Name:</td>
                  <td style={valueCell}>{customer.name}</td>
                </tr>
                <tr>
                  <td style={labelCell}>Email:</td>
                  <td style={valueCell}>
                    <Link href={`mailto:${customer.email}`} style={link}>
                      {customer.email}
                    </Link>
                  </td>
                </tr>
                <tr>
                  <td style={labelCell}>Phone:</td>
                  <td style={valueCell}>
                    <Link href={`tel:${customer.phone}`} style={link}>
                      {customer.phone}
                    </Link>
                  </td>
                </tr>
              </tbody>
            </table>
          </Section>

          {/* Notes */}
          {notes && (
            <Section style={card}>
              <Text style={cardTitle}>Patient Notes</Text>
              <Text style={notesText}>{notes}</Text>
            </Section>
          )}

          <Hr style={hr} />

          {/* Action Button */}
          <Section style={buttonSection}>
            <Link href={`${adminUrl}/admin/collections/bookings/${booking.id}`} style={button}>
              View in Admin Panel
            </Link>
          </Section>

          {/* Footer */}
          <Text style={footer}>
            This is an automated notification from Bright Smile Clinic booking system.
          </Text>
        </Container>
      </Body>
    </Html>
  )
}

// Styles
const main = {
  backgroundColor: '#f6f9fc',
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
}

const container = {
  backgroundColor: '#ffffff',
  margin: '0 auto',
  padding: '20px 0 48px',
  marginBottom: '64px',
  maxWidth: '600px',
}

const header = {
  padding: '20px 30px',
  textAlign: 'center' as const,
}

const logo = {
  margin: '0 auto',
}

const heading = {
  fontSize: '24px',
  fontWeight: 'bold',
  textAlign: 'center' as const,
  margin: '30px 0 20px',
  color: '#1a1a1a',
}

const paragraph = {
  fontSize: '16px',
  lineHeight: '26px',
  color: '#525252',
  padding: '0 30px',
}

const card = {
  backgroundColor: '#f9fafb',
  borderRadius: '8px',
  padding: '20px',
  margin: '20px 30px',
}

const cardTitle = {
  fontSize: '14px',
  fontWeight: 'bold',
  color: '#6b7280',
  textTransform: 'uppercase' as const,
  letterSpacing: '0.5px',
  marginBottom: '12px',
}

const table = {
  width: '100%',
}

const labelCell = {
  color: '#6b7280',
  fontSize: '14px',
  padding: '4px 0',
  width: '100px',
}

const valueCell = {
  color: '#1a1a1a',
  fontSize: '14px',
  fontWeight: '500',
  padding: '4px 0',
}

const notesText = {
  fontSize: '14px',
  color: '#525252',
  fontStyle: 'italic',
  margin: 0,
}

const link = {
  color: '#2563eb',
  textDecoration: 'none',
}

const hr = {
  borderColor: '#e5e7eb',
  margin: '30px',
}

const buttonSection = {
  textAlign: 'center' as const,
  padding: '0 30px',
}

const button = {
  backgroundColor: '#2563eb',
  borderRadius: '8px',
  color: '#ffffff',
  fontSize: '14px',
  fontWeight: 'bold',
  textDecoration: 'none',
  padding: '12px 24px',
  display: 'inline-block',
}

const footer = {
  color: '#9ca3af',
  fontSize: '12px',
  textAlign: 'center' as const,
  padding: '0 30px',
}

export default BookingConfirmedAdminEmail
```

### Patient Confirmation Email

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
  Img,
  Button,
} from '@react-email/components'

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
  clinic: {
    name: string
    address: string
    phone: string
  }
  calendarLink: string
  manageBookingUrl: string
  locale: string
}

// Translations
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
    team: 'The Bright Smile Team',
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
    team: 'فريق برايت سمايل',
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
    doctor: 'Dottore',
    minutes: 'minuti',
    location: 'Luogo',
    addToCalendar: 'Aggiungi al Calendario',
    manageBooking: 'Gestisci Prenotazione',
    needToChange: 'Hai bisogno di riprogrammare o cancellare?',
    manageText: 'Puoi gestire la tua prenotazione online in qualsiasi momento.',
    reminder: 'Ti invieremo un promemoria il giorno prima del tuo appuntamento.',
    questions: 'Se hai domande, contattaci al',
    seeYouSoon: 'Non vediamo l\'ora di vederti!',
    team: 'Il Team Bright Smile',
  },
}

export function BookingConfirmedCustomerEmail({
  booking,
  customer,
  doctor,
  clinic,
  calendarLink,
  manageBookingUrl,
  locale = 'en',
}: BookingConfirmedCustomerEmailProps) {
  const t = translations[locale as keyof typeof translations] || translations.en
  const isRTL = locale === 'ar'
  
  return (
    <Html lang={locale} dir={isRTL ? 'rtl' : 'ltr'}>
      <Head />
      <Body style={main}>
        <Container style={container}>
          {/* Header with Logo */}
          <Section style={header}>
            <Img
              src="https://yoursite.com/logo.png"
              alt={clinic.name}
              width={150}
              style={logo}
            />
          </Section>

          {/* Success Icon & Title */}
          <Section style={{ textAlign: 'center' }}>
            <Text style={checkmark}>✓</Text>
            <Heading style={heading}>{t.confirmed}</Heading>
          </Section>

          {/* Greeting */}
          <Text style={paragraph}>
            {t.greeting} {customer.name},
          </Text>
          <Text style={paragraph}>
            {t.intro}
          </Text>

          {/* Appointment Card */}
          <Section style={appointmentCard}>
            <Text style={cardTitle}>{t.appointmentDetails}</Text>
            
            <table style={table}>
              <tbody>
                <tr>
                  <td style={labelCell}>{t.service}:</td>
                  <td style={valueCell}>{booking.service}</td>
                </tr>
                <tr>
                  <td style={labelCell}>{t.date}:</td>
                  <td style={valueCellHighlight}>{booking.date}</td>
                </tr>
                <tr>
                  <td style={labelCell}>{t.time}:</td>
                  <td style={valueCellHighlight}>{booking.time}</td>
                </tr>
                <tr>
                  <td style={labelCell}>{t.duration}:</td>
                  <td style={valueCell}>{booking.duration} {t.minutes}</td>
                </tr>
                <tr>
                  <td style={labelCell}>{t.doctor}:</td>
                  <td style={valueCell}>{doctor.name}</td>
                </tr>
              </tbody>
            </table>

            <Hr style={cardHr} />

            {/* Location */}
            <Text style={locationLabel}>{t.location}</Text>
            <Text style={locationText}>{clinic.address}</Text>
          </Section>

          {/* Action Buttons */}
          <Section style={buttonSection}>
            <Link href={calendarLink} style={primaryButton}>
              📅 {t.addToCalendar}
            </Link>
          </Section>

          {/* Manage Booking */}
          <Section style={manageSection}>
            <Text style={manageTitle}>{t.needToChange}</Text>
            <Text style={manageText}>{t.manageText}</Text>
            <Link href={manageBookingUrl} style={secondaryButton}>
              {t.manageBooking}
            </Link>
          </Section>

          <Hr style={hr} />

          {/* Reminder Note */}
          <Text style={reminderText}>
            💡 {t.reminder}
          </Text>

          {/* Contact */}
          <Text style={contactText}>
            {t.questions}{' '}
            <Link href={`tel:${clinic.phone}`} style={link}>
              {clinic.phone}
            </Link>
          </Text>

          {/* Sign-off */}
          <Text style={signOff}>
            {t.seeYouSoon}
            <br />
            <strong>{t.team}</strong>
          </Text>
        </Container>
      </Body>
    </Html>
  )
}

// Styles
const main = {
  backgroundColor: '#f6f9fc',
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
}

const container = {
  backgroundColor: '#ffffff',
  margin: '0 auto',
  padding: '20px 0 48px',
  maxWidth: '600px',
  borderRadius: '8px',
  boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
}

const header = {
  padding: '30px 30px 10px',
  textAlign: 'center' as const,
}

const logo = {
  margin: '0 auto',
}

const checkmark = {
  fontSize: '48px',
  color: '#22c55e',
  margin: '0',
}

const heading = {
  fontSize: '24px',
  fontWeight: 'bold',
  textAlign: 'center' as const,
  margin: '10px 0 30px',
  color: '#1a1a1a',
}

const paragraph = {
  fontSize: '16px',
  lineHeight: '26px',
  color: '#525252',
  padding: '0 30px',
  margin: '0 0 16px',
}

const appointmentCard = {
  backgroundColor: '#f0fdf4',
  borderRadius: '12px',
  padding: '24px',
  margin: '20px 30px',
  border: '1px solid #bbf7d0',
}

const cardTitle = {
  fontSize: '12px',
  fontWeight: 'bold',
  color: '#166534',
  textTransform: 'uppercase' as const,
  letterSpacing: '1px',
  marginBottom: '16px',
}

const table = {
  width: '100%',
}

const labelCell = {
  color: '#6b7280',
  fontSize: '14px',
  padding: '6px 0',
  width: '80px',
}

const valueCell = {
  color: '#1a1a1a',
  fontSize: '14px',
  padding: '6px 0',
}

const valueCellHighlight = {
  color: '#166534',
  fontSize: '14px',
  fontWeight: 'bold',
  padding: '6px 0',
}

const cardHr = {
  borderColor: '#bbf7d0',
  margin: '16px 0',
}

const locationLabel = {
  fontSize: '12px',
  color: '#6b7280',
  margin: '0 0 4px',
}

const locationText = {
  fontSize: '14px',
  color: '#1a1a1a',
  margin: 0,
}

const buttonSection = {
  textAlign: 'center' as const,
  padding: '10px 30px 20px',
}

const primaryButton = {
  backgroundColor: '#2563eb',
  borderRadius: '8px',
  color: '#ffffff',
  fontSize: '14px',
  fontWeight: 'bold',
  textDecoration: 'none',
  padding: '14px 28px',
  display: 'inline-block',
}

const manageSection = {
  backgroundColor: '#f9fafb',
  padding: '20px 30px',
  textAlign: 'center' as const,
}

const manageTitle = {
  fontSize: '14px',
  fontWeight: 'bold',
  color: '#1a1a1a',
  margin: '0 0 8px',
}

const manageText = {
  fontSize: '14px',
  color: '#6b7280',
  margin: '0 0 16px',
}

const secondaryButton = {
  backgroundColor: '#ffffff',
  borderRadius: '8px',
  border: '1px solid #d1d5db',
  color: '#374151',
  fontSize: '14px',
  fontWeight: '500',
  textDecoration: 'none',
  padding: '10px 20px',
  display: 'inline-block',
}

const hr = {
  borderColor: '#e5e7eb',
  margin: '30px',
}

const reminderText = {
  fontSize: '14px',
  color: '#525252',
  textAlign: 'center' as const,
  padding: '0 30px',
  margin: '0 0 20px',
}

const contactText = {
  fontSize: '14px',
  color: '#6b7280',
  textAlign: 'center' as const,
  padding: '0 30px',
}

const link = {
  color: '#2563eb',
  textDecoration: 'none',
}

const signOff = {
  fontSize: '16px',
  color: '#525252',
  textAlign: 'center' as const,
  padding: '20px 30px 0',
  lineHeight: '24px',
}

export default BookingConfirmedCustomerEmail
```

## Contact Form Email

### Admin Notification

Create `src/emails/contact-form-admin.tsx`:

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
  Img,
} from '@react-email/components'

interface ContactFormAdminEmailProps {
  sender: {
    name: string
    email: string
    phone?: string
  }
  subject: string
  message: string
  submittedAt: string
  locale: string
}

export function ContactFormAdminEmail({
  sender,
  subject,
  message,
  submittedAt,
  locale,
}: ContactFormAdminEmailProps) {
  const isRTL = locale === 'ar'

  return (
    <Html lang={locale} dir={isRTL ? 'rtl' : 'ltr'}>
      <Head />
      <Body style={main}>
        <Container style={container}>
          {/* Header */}
          <Section style={header}>
            <Img
              src="https://yoursite.com/logo.png"
              alt="Bright Smile Clinic"
              width={120}
            />
          </Section>

          {/* Title */}
          <Heading style={heading}>
            📬 New Contact Form Submission
          </Heading>

          <Text style={timestamp}>
            Received: {submittedAt}
          </Text>

          {/* Sender Details */}
          <Section style={card}>
            <Text style={cardTitle}>From</Text>
            
            <Text style={senderName}>{sender.name}</Text>
            <Text style={senderDetail}>
              <Link href={`mailto:${sender.email}`} style={link}>
                {sender.email}
              </Link>
            </Text>
            {sender.phone && (
              <Text style={senderDetail}>
                <Link href={`tel:${sender.phone}`} style={link}>
                  {sender.phone}
                </Link>
              </Text>
            )}
          </Section>

          {/* Subject */}
          <Section style={subjectSection}>
            <Text style={subjectLabel}>Subject</Text>
            <Text style={subjectText}>{subject}</Text>
          </Section>

          {/* Message */}
          <Section style={messageSection}>
            <Text style={messageLabel}>Message</Text>
            <Text style={messageText}>{message}</Text>
          </Section>

          <Hr style={hr} />

          {/* Quick Actions */}
          <Section style={actionsSection}>
            <Text style={actionsTitle}>Quick Actions</Text>
            <table style={actionsTable}>
              <tbody>
                <tr>
                  <td>
                    <Link href={`mailto:${sender.email}?subject=Re: ${subject}`} style={actionButton}>
                      ✉️ Reply via Email
                    </Link>
                  </td>
                  {sender.phone && (
                    <td>
                      <Link href={`tel:${sender.phone}`} style={actionButtonSecondary}>
                        📞 Call
                      </Link>
                    </td>
                  )}
                </tr>
              </tbody>
            </table>
          </Section>

          {/* Footer */}
          <Text style={footer}>
            This message was sent via the contact form on your website.
          </Text>
        </Container>
      </Body>
    </Html>
  )
}

// Styles
const main = {
  backgroundColor: '#f6f9fc',
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
}

const container = {
  backgroundColor: '#ffffff',
  margin: '0 auto',
  padding: '20px 0 48px',
  maxWidth: '600px',
}

const header = {
  padding: '20px 30px',
  textAlign: 'center' as const,
}

const heading = {
  fontSize: '22px',
  fontWeight: 'bold',
  textAlign: 'center' as const,
  margin: '20px 0 10px',
  color: '#1a1a1a',
}

const timestamp = {
  fontSize: '12px',
  color: '#9ca3af',
  textAlign: 'center' as const,
  margin: '0 0 30px',
}

const card = {
  backgroundColor: '#f9fafb',
  borderRadius: '8px',
  padding: '20px',
  margin: '0 30px 20px',
}

const cardTitle = {
  fontSize: '11px',
  fontWeight: 'bold',
  color: '#6b7280',
  textTransform: 'uppercase' as const,
  letterSpacing: '0.5px',
  marginBottom: '12px',
}

const senderName = {
  fontSize: '18px',
  fontWeight: 'bold',
  color: '#1a1a1a',
  margin: '0 0 4px',
}

const senderDetail = {
  fontSize: '14px',
  color: '#525252',
  margin: '0 0 2px',
}

const link = {
  color: '#2563eb',
  textDecoration: 'none',
}

const subjectSection = {
  padding: '0 30px',
  marginBottom: '20px',
}

const subjectLabel = {
  fontSize: '11px',
  fontWeight: 'bold',
  color: '#6b7280',
  textTransform: 'uppercase' as const,
  letterSpacing: '0.5px',
  marginBottom: '8px',
}

const subjectText = {
  fontSize: '16px',
  fontWeight: '600',
  color: '#1a1a1a',
  margin: 0,
}

const messageSection = {
  backgroundColor: '#fffbeb',
  border: '1px solid #fef3c7',
  borderRadius: '8px',
  padding: '20px',
  margin: '0 30px',
}

const messageLabel = {
  fontSize: '11px',
  fontWeight: 'bold',
  color: '#92400e',
  textTransform: 'uppercase' as const,
  letterSpacing: '0.5px',
  marginBottom: '12px',
}

const messageText = {
  fontSize: '15px',
  lineHeight: '24px',
  color: '#1a1a1a',
  margin: 0,
  whiteSpace: 'pre-wrap' as const,
}

const hr = {
  borderColor: '#e5e7eb',
  margin: '30px',
}

const actionsSection = {
  textAlign: 'center' as const,
  padding: '0 30px',
}

const actionsTitle = {
  fontSize: '12px',
  color: '#6b7280',
  marginBottom: '12px',
}

const actionsTable = {
  margin: '0 auto',
}

const actionButton = {
  backgroundColor: '#2563eb',
  borderRadius: '6px',
  color: '#ffffff',
  fontSize: '13px',
  fontWeight: '500',
  textDecoration: 'none',
  padding: '10px 16px',
  display: 'inline-block',
  marginRight: '8px',
}

const actionButtonSecondary = {
  backgroundColor: '#ffffff',
  border: '1px solid #d1d5db',
  borderRadius: '6px',
  color: '#374151',
  fontSize: '13px',
  fontWeight: '500',
  textDecoration: 'none',
  padding: '10px 16px',
  display: 'inline-block',
}

const footer = {
  color: '#9ca3af',
  fontSize: '12px',
  textAlign: 'center' as const,
  padding: '20px 30px 0',
}

export default ContactFormAdminEmail
```

### Sender Confirmation (Auto-Reply)

Create `src/emails/contact-form-confirmation.tsx`:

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
  Img,
} from '@react-email/components'

interface ContactFormConfirmationEmailProps {
  sender: {
    name: string
  }
  subject: string
  message: string
  clinic: {
    name: string
    phone: string
    email: string
    address: string
  }
  locale: string
}

const translations = {
  en: {
    title: 'We Received Your Message',
    greeting: 'Hi',
    received: 'Thank you for contacting us. We have received your message and will get back to you as soon as possible.',
    yourMessage: 'Your Message',
    subject: 'Subject',
    responseTime: 'We typically respond within 24-48 hours during business days.',
    urgent: 'For urgent matters, please call us directly at',
    visitUs: 'Visit Us',
    thanks: 'Thank you for choosing',
  },
  ar: {
    title: 'استلمنا رسالتك',
    greeting: 'مرحباً',
    received: 'شكراً لتواصلك معنا. لقد استلمنا رسالتك وسنرد عليك في أقرب وقت ممكن.',
    yourMessage: 'رسالتك',
    subject: 'الموضوع',
    responseTime: 'نرد عادةً خلال 24-48 ساعة في أيام العمل.',
    urgent: 'للأمور العاجلة، يرجى الاتصال بنا مباشرة على',
    visitUs: 'زورونا',
    thanks: 'شكراً لاختياركم',
  },
  it: {
    title: 'Abbiamo Ricevuto il Tuo Messaggio',
    greeting: 'Ciao',
    received: 'Grazie per averci contattato. Abbiamo ricevuto il tuo messaggio e ti risponderemo il prima possibile.',
    yourMessage: 'Il Tuo Messaggio',
    subject: 'Oggetto',
    responseTime: 'Rispondiamo generalmente entro 24-48 ore nei giorni lavorativi.',
    urgent: 'Per questioni urgenti, chiamaci direttamente al',
    visitUs: 'Vieni a Trovarci',
    thanks: 'Grazie per aver scelto',
  },
}

export function ContactFormConfirmationEmail({
  sender,
  subject,
  message,
  clinic,
  locale = 'en',
}: ContactFormConfirmationEmailProps) {
  const t = translations[locale as keyof typeof translations] || translations.en
  const isRTL = locale === 'ar'

  return (
    <Html lang={locale} dir={isRTL ? 'rtl' : 'ltr'}>
      <Head />
      <Body style={main}>
        <Container style={container}>
          {/* Header */}
          <Section style={header}>
            <Img
              src="https://yoursite.com/logo.png"
              alt={clinic.name}
              width={150}
            />
          </Section>

          {/* Title */}
          <Section style={{ textAlign: 'center' }}>
            <Text style={checkmark}>✓</Text>
            <Heading style={heading}>{t.title}</Heading>
          </Section>

          {/* Greeting */}
          <Text style={paragraph}>
            {t.greeting} {sender.name},
          </Text>
          <Text style={paragraph}>
            {t.received}
          </Text>

          {/* Message Summary */}
          <Section style={messageCard}>
            <Text style={messageLabel}>{t.yourMessage}</Text>
            <Text style={subjectLine}>
              <strong>{t.subject}:</strong> {subject}
            </Text>
            <Hr style={messageHr} />
            <Text style={messageText}>{message}</Text>
          </Section>

          {/* Response Time */}
          <Text style={responseText}>
            ⏱️ {t.responseTime}
          </Text>

          {/* Urgent Contact */}
          <Text style={urgentText}>
            {t.urgent}{' '}
            <Link href={`tel:${clinic.phone}`} style={link}>
              {clinic.phone}
            </Link>
          </Text>

          <Hr style={hr} />

          {/* Clinic Info */}
          <Section style={clinicSection}>
            <Text style={clinicTitle}>{t.visitUs}</Text>
            <Text style={clinicName}>{clinic.name}</Text>
            <Text style={clinicDetail}>{clinic.address}</Text>
            <Text style={clinicDetail}>
              <Link href={`tel:${clinic.phone}`} style={link}>{clinic.phone}</Link>
              {' • '}
              <Link href={`mailto:${clinic.email}`} style={link}>{clinic.email}</Link>
            </Text>
          </Section>

          {/* Footer */}
          <Text style={footer}>
            {t.thanks} {clinic.name}
          </Text>
        </Container>
      </Body>
    </Html>
  )
}

// Styles
const main = {
  backgroundColor: '#f6f9fc',
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
}

const container = {
  backgroundColor: '#ffffff',
  margin: '0 auto',
  padding: '20px 0 48px',
  maxWidth: '600px',
  borderRadius: '8px',
}

const header = {
  padding: '30px 30px 10px',
  textAlign: 'center' as const,
}

const checkmark = {
  fontSize: '40px',
  color: '#22c55e',
  margin: '0',
}

const heading = {
  fontSize: '22px',
  fontWeight: 'bold',
  textAlign: 'center' as const,
  margin: '10px 0 30px',
  color: '#1a1a1a',
}

const paragraph = {
  fontSize: '16px',
  lineHeight: '26px',
  color: '#525252',
  padding: '0 30px',
  margin: '0 0 16px',
}

const messageCard = {
  backgroundColor: '#f9fafb',
  borderRadius: '8px',
  padding: '20px',
  margin: '20px 30px',
}

const messageLabel = {
  fontSize: '11px',
  fontWeight: 'bold',
  color: '#6b7280',
  textTransform: 'uppercase' as const,
  letterSpacing: '0.5px',
  marginBottom: '12px',
}

const subjectLine = {
  fontSize: '14px',
  color: '#1a1a1a',
  margin: '0 0 12px',
}

const messageHr = {
  borderColor: '#e5e7eb',
  margin: '12px 0',
}

const messageText = {
  fontSize: '14px',
  lineHeight: '22px',
  color: '#525252',
  margin: 0,
  fontStyle: 'italic',
}

const responseText = {
  fontSize: '14px',
  color: '#525252',
  textAlign: 'center' as const,
  padding: '0 30px',
  margin: '20px 0 10px',
}

const urgentText = {
  fontSize: '14px',
  color: '#6b7280',
  textAlign: 'center' as const,
  padding: '0 30px',
}

const link = {
  color: '#2563eb',
  textDecoration: 'none',
}

const hr = {
  borderColor: '#e5e7eb',
  margin: '30px',
}

const clinicSection = {
  textAlign: 'center' as const,
  padding: '0 30px',
}

const clinicTitle = {
  fontSize: '12px',
  color: '#6b7280',
  marginBottom: '8px',
}

const clinicName = {
  fontSize: '16px',
  fontWeight: 'bold',
  color: '#1a1a1a',
  margin: '0 0 4px',
}

const clinicDetail = {
  fontSize: '14px',
  color: '#525252',
  margin: '0 0 2px',
}

const footer = {
  color: '#9ca3af',
  fontSize: '14px',
  textAlign: 'center' as const,
  padding: '20px 30px 0',
}

export default ContactFormConfirmationEmail
```

## Register Email Templates

Create `src/emails/index.ts`:

```typescript
// Booking emails
export { BookingConfirmedAdminEmail } from './booking-confirmed-admin'
export { BookingConfirmedCustomerEmail } from './booking-confirmed-customer'

// Contact form emails
export { ContactFormAdminEmail } from './contact-form-admin'
export { ContactFormConfirmationEmail } from './contact-form-confirmation'
```

## Configure Email Sending

Create `src/lib/email.ts` to wire up the templates:

```typescript
import { render } from '@react-email/render'
import { sendEmail } from '@bunyaan/asaas/notifications'
import {
  BookingConfirmedAdminEmail,
  BookingConfirmedCustomerEmail,
  ContactFormAdminEmail,
  ContactFormConfirmationEmail,
} from '@/emails'

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@brightsmile.com'
const SITE_URL = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3030'

export async function sendBookingConfirmationEmails(booking: any, locale: string) {
  const clinic = {
    name: 'Bright Smile Clinic',
    address: '123 Dental Street, London, UK',
    phone: '+44 20 1234 5678',
  }

  // Send to admin
  const adminHtml = await render(
    BookingConfirmedAdminEmail({
      booking: {
        id: booking.id,
        service: booking.service.title,
        date: booking.date,
        time: booking.time,
        duration: booking.service.duration,
      },
      customer: {
        name: `${booking.customer.firstName} ${booking.customer.lastName}`,
        email: booking.customer.email,
        phone: booking.customer.phone,
      },
      doctor: {
        name: booking.resource.name,
      },
      notes: booking.notes,
      adminUrl: SITE_URL,
      locale,
    })
  )

  await sendEmail({
    to: ADMIN_EMAIL,
    subject: `New Booking: ${booking.service.title} - ${booking.date}`,
    html: adminHtml,
  })

  // Send to customer
  const customerHtml = await render(
    BookingConfirmedCustomerEmail({
      booking: {
        id: booking.id,
        service: booking.service.title,
        date: booking.date,
        time: booking.time,
        duration: booking.service.duration,
      },
      customer: {
        name: booking.customer.firstName,
      },
      doctor: {
        name: booking.resource.name,
      },
      clinic,
      calendarLink: `${SITE_URL}/api/calendar/${booking.id}`,
      manageBookingUrl: `${SITE_URL}/bookings/${booking.id}`,
      locale,
    })
  )

  await sendEmail({
    to: booking.customer.email,
    subject: getBookingSubject(locale),
    html: customerHtml,
  })
}

export async function sendContactFormEmails(submission: any, locale: string) {
  const clinic = {
    name: 'Bright Smile Clinic',
    phone: '+44 20 1234 5678',
    email: 'info@brightsmile.com',
    address: '123 Dental Street, London, UK',
  }

  // Send to admin
  const adminHtml = await render(
    ContactFormAdminEmail({
      sender: {
        name: submission.name,
        email: submission.email,
        phone: submission.phone,
      },
      subject: submission.subject,
      message: submission.message,
      submittedAt: new Date().toLocaleString(),
      locale,
    })
  )

  await sendEmail({
    to: ADMIN_EMAIL,
    subject: `Contact Form: ${submission.subject}`,
    html: adminHtml,
  })

  // Send confirmation to sender
  const confirmationHtml = await render(
    ContactFormConfirmationEmail({
      sender: {
        name: submission.name,
      },
      subject: submission.subject,
      message: submission.message,
      clinic,
      locale,
    })
  )

  await sendEmail({
    to: submission.email,
    subject: getContactConfirmationSubject(locale),
    html: confirmationHtml,
  })
}

// Localized subjects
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

## Install React Email

```bash
pnpm add @react-email/components
```

## Hook Into Booking Flow

Update your booking webhook or action to send emails:

```typescript
// In your booking confirmation handler
import { sendBookingConfirmationEmails } from '@/lib/email'

// After booking is confirmed and paid:
await sendBookingConfirmationEmails(booking, locale)
```

## Hook Into Contact Form

Update your contact form action:

```typescript
// src/app/actions/contact.action.ts
'use server'

import { sendContactFormEmails } from '@/lib/email'
import { getRequestLocale } from '@bunyaan/asaas/core'

export async function submitContactForm(data: ContactFormData) {
  const locale = await getRequestLocale()
  
  // Save to database (optional)
  // await payload.create({ collection: 'contact-submissions', data })
  
  // Send emails
  await sendContactFormEmails(data, locale)
  
  return { success: true }
}
```

## Test the Emails

### Preview Locally

Create a preview page at `src/app/(frontend)/email-preview/page.tsx`:

```tsx
import { BookingConfirmedCustomerEmail } from '@/emails'

export default function EmailPreview() {
  return (
    <BookingConfirmedCustomerEmail
      booking={{
        id: 'test-123',
        service: 'General Consultation',
        date: 'Monday, March 15, 2024',
        time: '10:00 AM',
        duration: 30,
      }}
      customer={{ name: 'John' }}
      doctor={{ name: 'Dr. Sarah Smith' }}
      clinic={{
        name: 'Bright Smile Clinic',
        address: '123 Dental St, London',
        phone: '+44 20 1234 5678',
      }}
      calendarLink="#"
      manageBookingUrl="#"
      locale="en"
    />
  )
}
```

Visit [http://localhost:3030/email-preview](http://localhost:3030/email-preview) to see the email.

### Test with Real Email

1. Configure SMTP in `.env`:
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your-email@gmail.com
   SMTP_PASS=your-app-password
   ```
2. Make a test booking
3. Check your inbox

## What We've Done

✅ Created booking confirmation email for admin  
✅ Created booking confirmation email for customer  
✅ Created contact form notification for admin  
✅ Created contact form auto-reply for sender  
✅ Added translations (EN, AR, IT)  
✅ Styled emails with professional design  
✅ Integrated emails into booking and contact flows

## Email Best Practices

1. **Always test** in multiple email clients (Gmail, Outlook, Apple Mail)
2. **Use inline styles** (email clients strip `<style>` tags)
3. **Keep images small** and host them on a CDN
4. **Include plain text** fallback for accessibility
5. **Add unsubscribe** links for marketing emails
6. **Respect locale** for RTL and translations

## Customization Ideas

- Add clinic logo from media uploads
- Include appointment QR code
- Add social media links in footer
- Create reminder emails (1 day before, 1 hour before)
- Add cancellation confirmation email
- Create booking modification email

## Next Step

Your clinic website is complete! Let's deploy it.

→ [Part 10: Launch to Production](./10-launch.md)

---

← [Back to Documentation](../README.md)
