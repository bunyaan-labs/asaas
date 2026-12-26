import type { Payload } from 'payload'
import type { SeedResult } from './seedPages'
import { createRichLexical } from './website/helpers'

export interface SeedClinicOptions {
  silent?: boolean
  override?: boolean
  includeBookings?: boolean
}

const clinicResourcesData = [
  {
    name: 'Dr. Sarah Jenkins, MD',
    title: 'Lead Cardiologist & Internal Medicine Specialist',
    location: 'Main Medical Wing — Suite 301',
    resourceType: 'doctor',
    quantity: 1,
    active: true,
  },
  {
    name: 'Dr. Michael Chang, MD',
    title: 'Consultant Dermatologist & Aesthetician',
    location: 'Dermatology Wing — Suite 204',
    resourceType: 'doctor',
    quantity: 1,
    active: true,
  },
  {
    name: 'Dr. Emily Rivera, MD',
    title: 'Senior Pediatrician & Child Health Consultant',
    location: 'Pediatrics Wing — Suite 105',
    resourceType: 'doctor',
    quantity: 1,
    active: true,
  },
  {
    name: 'Dr. Alexander Brooks, MD',
    title: 'Orthopedic Surgeon & Sports Medicine Specialist',
    location: 'Sports & Rehab Clinic — Room 102',
    resourceType: 'doctor',
    quantity: 1,
    active: true,
  },
  {
    name: 'Diagnostic Imaging & Ultrasound Suite A',
    title: 'High-Resolution Diagnostic Suite',
    location: 'Radiology & Testing Floor — Room B-12',
    resourceType: 'room',
    quantity: 1,
    active: true,
  },
]

const clinicRecurringSlots = [
  { day: 'mon', startTime: '09:00', endTime: '17:00' },
  { day: 'tue', startTime: '09:00', endTime: '17:00' },
  { day: 'wed', startTime: '09:00', endTime: '17:00' },
  { day: 'thu', startTime: '09:00', endTime: '17:00' },
  { day: 'fri', startTime: '09:00', endTime: '16:00' },
  { day: 'sat', startTime: '10:00', endTime: '14:00' },
]

/**
 * Seed Clinic, Specialists, Operating Schedules & Healthcare Appointments
 */
export async function seedClinic(
  payload: Payload,
  options: SeedClinicOptions = {},
): Promise<SeedResult> {
  const log = options.silent ? () => {} : console.log
  const created: string[] = []
  const skipped: string[] = []
  const errors: string[] = []
  const includeBookings = options.includeBookings !== false

  log('\n🏥 Seeding Clinic Specialists, Services & Appointments...')

  const hasResources = payload.config.collections.some((c) => c.slug === 'resources')
  const hasServices = payload.config.collections.some((c) => c.slug === 'services')

  if (!hasResources || !hasServices) {
    const message = 'Reservations module is disabled or collections not found. Skipping services seed.'
    log(`  ℹ️ ${message}`)
    return {
      success: true,
      created,
      skipped,
      errors,
      message,
    }
  }

  // A. Create Specialists & Medical Resources
  log('  👨‍⚕️ Setting up Medical Specialists & Suites...')
  const createdResources: Record<string, any> = {}

  for (const res of clinicResourcesData) {
    try {
      const existing = await payload.find({
        collection: 'resources' as any,
        where: { name: { equals: res.name } },
        limit: 1,
        overrideAccess: true,
      })

      if (existing.docs.length > 0) {
        if (options.override) {
          createdResources[res.name] = await payload.update({
            collection: 'resources' as any,
            id: existing.docs[0].id,
            data: res,
            overrideAccess: true,
          })
          created.push(`Resource (updated): ${res.name}`)
          log(`  ✓ Updated resource: ${res.name}`)
        } else {
          createdResources[res.name] = existing.docs[0]
          skipped.push(`Resource: ${res.name}`)
          log(`  - Skipped existing resource: ${res.name}`)
        }
      } else {
        const doc = await payload.create({
          collection: 'resources' as any,
          data: res,
          overrideAccess: true,
        })
        createdResources[res.name] = doc
        created.push(`Resource: ${res.name}`)
        log(`  + Created resource: ${res.name} (ID: ${doc.id})`)
      }
    } catch (err: any) {
      errors.push(`Resource "${res.name}": ${err?.message || String(err)}`)
    }
  }

  // B. Create Working Schedules (if schedules collection exists)
  const hasSchedules = payload.config.collections.some((c) => c.slug === 'schedules')
  if (hasSchedules) {
    log('  📅 Setting up Weekly Operating Schedules...')
    for (const [name, resource] of Object.entries(createdResources)) {
      try {
        const existingSchedule = await payload.find({
          collection: 'schedules' as any,
          where: { resource: { equals: resource.id } },
          limit: 1,
          overrideAccess: true,
        })

        if (existingSchedule.docs.length === 0) {
          await payload.create({
            collection: 'schedules' as any,
            data: {
              name: `${name} — Standard Clinic Schedule`,
              resource: resource.id,
              scheduleType: 'recurring',
              recurringSlots: clinicRecurringSlots,
              active: true,
            },
            overrideAccess: true,
          })
          created.push(`Schedule: ${name}`)
          log(`  + Created weekly schedule for ${name}`)
        } else {
          skipped.push(`Schedule: ${name}`)
        }
      } catch (err: any) {
        errors.push(`Schedule "${name}": ${err?.message || String(err)}`)
      }
    }
  }

  // C. Medical Treatments & Clinical Services
  log('  🩺 Setting up Medical Treatments & Clinical Services...')
  const clinicServicesData = [
    {
      name: 'Comprehensive Cardiology Consultation & ECG',
      description:
        'Complete cardiovascular evaluation including resting ECG, blood pressure analysis, and personalized preventative cardiac plan.',
      shortDescription:
        'Complete cardiovascular evaluation including resting ECG, blood pressure analysis, and personalized preventative cardiac plan.',
      businessType: 'clinic',
      duration: 45,
      durationType: 'fixed',
      priceInUSD: 18000,
      priceInUSDEnabled: true,
      paymentRequirement: 'deposit',
      depositType: 'fixed',
      depositAmount: 5000,
      featured: true,
      badge: 'Recommended',
      leadTimeHours: 2,
      minGuests: 1,
      maxGuests: 1,
      benefits: [
        { text: 'Resting 12-lead diagnostic ECG analysis' },
        { text: 'Blood pressure & pulse pressure assessment' },
        { text: 'Detailed cardiovascular risk profile' },
        { text: 'Digital consultation summary & prescription' },
      ],
      resources: [
        createdResources['Dr. Sarah Jenkins, MD']?.id,
        createdResources['Diagnostic Imaging & Ultrasound Suite A']?.id,
      ].filter(Boolean),
      active: true,
    },
    {
      name: 'Advanced Dermatology & Clinical Skin Assessment',
      description:
        'Detailed dermatological examination, dermoscopic mole check, acne evaluation, and tailored skin treatment strategy.',
      shortDescription:
        'Detailed dermatological examination, dermoscopic mole check, acne evaluation, and tailored skin treatment strategy.',
      businessType: 'clinic',
      duration: 30,
      durationType: 'fixed',
      priceInUSD: 12000,
      priceInUSDEnabled: true,
      paymentRequirement: 'deposit',
      depositType: 'percentage',
      depositAmount: 25,
      featured: true,
      badge: 'Popular',
      leadTimeHours: 1,
      minGuests: 1,
      maxGuests: 1,
      benefits: [
        { text: 'Full dermoscopic skin & lesion examination' },
        { text: 'Acne, rosacea & eczema diagnostic protocol' },
        { text: 'Personalized medical skincare regimen' },
        { text: 'Same-day biopsy or prescription if required' },
      ],
      resources: [createdResources['Dr. Michael Chang, MD']?.id].filter(Boolean),
      active: true,
    },
    {
      name: 'Pediatric Wellness & Growth Checkup',
      description:
        'Routine wellness examination for infants, children, and teens, covering developmental milestones, vaccinations, and growth charts.',
      shortDescription:
        'Routine wellness examination for infants, children, and teens, covering developmental milestones, vaccinations, and growth charts.',
      businessType: 'clinic',
      duration: 30,
      durationType: 'fixed',
      priceInUSD: 8000,
      priceInUSDEnabled: true,
      paymentRequirement: 'pay_on_arrival', // Book now, pay full price on arrival
      depositType: 'fixed',
      depositAmount: 0,
      featured: false,
      badge: 'Family Care',
      leadTimeHours: 1,
      minGuests: 1,
      maxGuests: 2,
      benefits: [
        { text: 'Comprehensive physical examination' },
        { text: 'Growth, weight & developmental milestone tracking' },
        { text: 'Immunization review & booster administration' },
        { text: 'Childhood nutrition & sleep guidance' },
      ],
      resources: [createdResources['Dr. Emily Rivera, MD']?.id].filter(Boolean),
      active: true,
    },
    {
      name: 'Orthopedic & Sports Injury Evaluation',
      description:
        'Specialist orthopedic assessment for joint pain, tendonitis, sports injuries, post-fracture recovery, and mobility rehabilitation.',
      shortDescription:
        'Specialist orthopedic assessment for joint pain, tendonitis, sports injuries, post-fracture recovery, and mobility rehabilitation.',
      businessType: 'clinic',
      duration: 45,
      durationType: 'fixed',
      priceInUSD: 15000,
      priceInUSDEnabled: true,
      paymentRequirement: 'deposit',
      depositType: 'fixed',
      depositAmount: 4000,
      featured: false,
      badge: 'Sports Medicine',
      leadTimeHours: 2,
      minGuests: 1,
      maxGuests: 1,
      benefits: [
        { text: 'Targeted joint & musculoskeletal mobility test' },
        { text: 'Ultrasound or X-ray referral coordination' },
        { text: 'Non-surgical rehabilitation roadmap' },
        { text: 'Ergonomic & athletic performance guidance' },
      ],
      resources: [createdResources['Dr. Alexander Brooks, MD']?.id].filter(Boolean),
      active: true,
    },
    {
      name: 'Executive Full-Body Health Screening',
      description:
        'All-inclusive comprehensive wellness checkup combining multi-specialist evaluations, ECG, lab panels, and lifestyle longevity consulting.',
      shortDescription:
        'All-inclusive comprehensive wellness checkup combining multi-specialist evaluations, ECG, lab panels, and lifestyle longevity consulting.',
      businessType: 'clinic',
      duration: 90,
      durationType: 'fixed',
      priceInUSD: 35000,
      priceInUSDEnabled: true,
      paymentRequirement: 'full',
      depositType: 'fixed',
      depositAmount: 35000,
      featured: true,
      badge: 'Executive Package',
      leadTimeHours: 4,
      minGuests: 1,
      maxGuests: 1,
      benefits: [
        { text: 'Multi-specialist clinical evaluation (Heart & Skin)' },
        { text: 'Resting ECG & Ultrasound body scan' },
        { text: 'Comprehensive metabolic & lipid blood work review' },
        { text: 'Executive longevity report & personalized plan' },
      ],
      resources: [
        createdResources['Dr. Sarah Jenkins, MD']?.id,
        createdResources['Dr. Michael Chang, MD']?.id,
        createdResources['Diagnostic Imaging & Ultrasound Suite A']?.id,
      ].filter(Boolean),
      active: true,
    },
    {
      name: 'Virtual Telehealth Follow-up Consultation',
      description:
        'Convenient high-definition video consultation for follow-ups, lab results review, medication adjustments, and second opinions.',
      shortDescription:
        'Convenient high-definition video consultation for follow-ups, lab results review, medication adjustments, and second opinions.',
      businessType: 'consultation',
      duration: 20,
      durationType: 'fixed',
      priceInUSD: 5000,
      priceInUSDEnabled: true,
      paymentRequirement: 'full',
      depositType: 'fixed',
      depositAmount: 5000,
      featured: false,
      badge: 'Online Video Call',
      leadTimeHours: 1,
      minGuests: 1,
      maxGuests: 1,
      benefits: [
        { text: 'HD encrypted video conference with specialist' },
        { text: 'Electronic prescription sent directly to your pharmacy' },
        { text: 'Lab test results interpretation' },
        { text: 'No waiting room or clinic travel needed' },
      ],
      resources: [
        createdResources['Dr. Sarah Jenkins, MD']?.id,
        createdResources['Dr. Michael Chang, MD']?.id,
        createdResources['Dr. Emily Rivera, MD']?.id,
      ].filter(Boolean),
      active: true,
    },
  ]

  const createdServices: Record<string, any> = {}

  for (const s of clinicServicesData) {
    try {
      const serviceData = {
        ...s,
        description: createRichLexical([s.description]),
      }
      const existing = await payload.find({
        collection: 'services' as any,
        where: { name: { equals: s.name } },
        limit: 1,
        overrideAccess: true,
      })

      if (existing.docs.length > 0) {
        if (options.override) {
          createdServices[s.name] = await payload.update({
            collection: 'services' as any,
            id: existing.docs[0].id,
            data: serviceData,
            overrideAccess: true,
          })
          created.push(`Service (updated): ${s.name}`)
          log(`  ✓ Updated service: ${s.name}`)
        } else {
          createdServices[s.name] = existing.docs[0]
          skipped.push(`Service: ${s.name}`)
          log(`  - Skipped existing service: ${s.name}`)
        }
      } else {
        const doc = await payload.create({
          collection: 'services' as any,
          data: serviceData,
          overrideAccess: true,
        })
        createdServices[s.name] = doc
        created.push(`Service: ${s.name}`)
        log(`  + Created service: ${s.name} (ID: ${doc.id})`)
      }
    } catch (err: any) {
      errors.push(`Service "${s.name}": ${err?.message || String(err)}`)
    }
  }

  // D. Sample Confirmed Patient Appointments (if reservations collection exists)
  const hasReservations = payload.config.collections.some((c) => c.slug === 'reservations')
  if (includeBookings && hasReservations) {
    log('  🗓️ Creating Sample Confirmed Appointments...')
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    tomorrow.setHours(10, 0, 0, 0)

    const tomorrowEnd = new Date(tomorrow)
    tomorrowEnd.setMinutes(tomorrowEnd.getMinutes() + 45)

    const nextWeek = new Date()
    nextWeek.setDate(nextWeek.getDate() + 4)
    nextWeek.setHours(14, 30, 0, 0)

    const nextWeekEnd = new Date(nextWeek)
    nextWeekEnd.setMinutes(nextWeekEnd.getMinutes() + 30)

    const cardiologyService = createdServices['Comprehensive Cardiology Consultation & ECG']
    const dermatologyService = createdServices['Advanced Dermatology & Clinical Skin Assessment']

    const sampleBookings = [
      {
        service: cardiologyService?.id,
        resource: createdResources['Dr. Sarah Jenkins, MD']?.id,
        startTime: tomorrow.toISOString(),
        endTime: tomorrowEnd.toISOString(),
        status: 'confirmed',
        paymentStatus: 'deposit_paid',
        amountPaid: 50,
        remainingBalance: 130,
        transactionReference: 'TXN_MED_CARD_7891',
        customerNotes: 'Experiencing mild palpitations after morning workouts. Routine follow-up.',
        guest: {
          name: 'James Harrison',
          email: 'james.harrison@example.com',
          phone: '+1 (555) 234-5678',
        },
      },
      {
        service: dermatologyService?.id,
        resource: createdResources['Dr. Michael Chang, MD']?.id,
        startTime: nextWeek.toISOString(),
        endTime: nextWeekEnd.toISOString(),
        status: 'confirmed',
        paymentStatus: 'deposit_paid',
        amountPaid: 30,
        remainingBalance: 90,
        transactionReference: 'TXN_MED_DERM_4512',
        customerNotes: 'Annual mole checkup and consultation for dry skin treatment.',
        guest: {
          name: 'Sophia Martinez',
          email: 'sophia.martinez@example.com',
          phone: '+1 (555) 876-5432',
        },
      },
    ]

    for (const b of sampleBookings) {
      if (b.service && b.resource) {
        try {
          const existingRes = await payload.find({
            collection: 'reservations' as any,
            where: { transactionReference: { equals: b.transactionReference } },
            limit: 1,
            overrideAccess: true,
          })

          if (existingRes.docs.length > 0) {
            if (options.override) {
              await payload.update({
                collection: 'reservations' as any,
                id: existingRes.docs[0].id,
                data: b,
                context: { skipReservationHooks: true },
                overrideAccess: true,
              })
              log(`  ✓ Updated sample appointment for ${b.guest.name}`)
            } else {
              log(`  - Skipped existing appointment for ${b.guest.name}`)
            }
          } else {
            await payload.create({
              collection: 'reservations' as any,
              data: b,
              context: { skipReservationHooks: true },
              overrideAccess: true,
            })
            log(`  + Created sample appointment for ${b.guest.name}`)
          }
        } catch (err: any) {
          if (!options.silent) {
            console.warn(`  ! Note on reservation for ${b.guest.name}:`, err?.message)
          }
        }
      }
    }
  }

  const message = `Services seeding complete: ${created.length} created/updated, ${skipped.length} existing skipped, ${errors.length} errors.`
  log(`✅ ${message}`)

  return {
    success: errors.length === 0,
    created,
    skipped,
    errors,
    message,
  }
}
