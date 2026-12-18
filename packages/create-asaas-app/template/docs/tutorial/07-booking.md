← [Back to Documentation](../README.md)

---

# Lesson 7: Set Up Booking

Let's create doctors (resources) and schedules so patients can book appointments.

## Plan Our Resources

| Doctor | Specialization | Services |
|--------|---------------|----------|
| Dr. Sarah Smith | General Dentist | All services |
| Dr. Ahmed Hassan | Oral Surgeon | Extraction, X-Ray |

## Create Resources (Doctors)

1. Go to `/admin` → **Collections** → **Resources**
2. Click **Create New**

### Dr. Sarah Smith

- **Name**: "Dr. Sarah Smith"
- **Description**: "General Dentist with 10 years experience"
- **Services**: Select all 4 services
- **Capacity**: Min 1, Max 1 (one patient at a time)
- **Image**: Upload a professional photo

**Translate:**
- Arabic: "د. سارة سميث"
- Italian: "Dott.ssa Sarah Smith"

3. Save

### Dr. Ahmed Hassan

- **Name**: "Dr. Ahmed Hassan"
- **Description**: "Specialist in oral surgery"
- **Services**: Select "X-Ray" and "Tooth Extraction"
- **Capacity**: Min 1, Max 1
- **Image**: Upload photo

**Translate for Arabic and Italian**

3. Save

## Create Schedules

Each doctor needs a schedule defining when they're available.

1. Go to `/admin` → **Collections** → **Schedules**
2. Click **Create New**

### Dr. Sarah Smith's Schedule

- **Resource**: Select "Dr. Sarah Smith"
- **Name**: "Dr. Smith - Regular Hours"

**Weekly Schedule:**

| Day | Start | End | Break Start | Break End |
|-----|-------|-----|-------------|-----------|
| Monday | 09:00 | 17:00 | 12:00 | 13:00 |
| Tuesday | 09:00 | 17:00 | 12:00 | 13:00 |
| Wednesday | 09:00 | 13:00 | — | — |
| Thursday | 09:00 | 17:00 | 12:00 | 13:00 |
| Friday | 09:00 | 17:00 | 12:00 | 13:00 |
| Saturday | Closed |
| Sunday | Closed |

**Slot Increment**: 15 minutes

3. Save

### Dr. Ahmed Hassan's Schedule

- **Resource**: Select "Dr. Ahmed Hassan"
- **Name**: "Dr. Hassan - Regular Hours"

| Day | Start | End | Break |
|-----|-------|-----|-------|
| Monday | 10:00 | 18:00 | 13:00-14:00 |
| Tuesday | 10:00 | 18:00 | 13:00-14:00 |
| Wednesday | Closed |
| Thursday | 10:00 | 18:00 | 13:00-14:00 |
| Friday | 10:00 | 16:00 | 12:00-13:00 |

3. Save

## Add Exceptions (Holidays)

If a doctor is off on specific dates:

1. Edit the schedule
2. Find **Exceptions** section
3. Add exception:
   - **Date**: December 25, 2024
   - **Type**: Closed (or reduced hours)
4. Save

## Test the Booking Flow

1. Visit [http://localhost:3030/booking](http://localhost:3030/booking)
2. You should see the Booking Wizard:

**Step 1: Select Service**
- Choose "General Consultation"

**Step 2: Select Resource**
- Pick Dr. Sarah Smith or Dr. Ahmed Hassan
- (If only one doctor offers the service, auto-selected)

**Step 3: Select Date & Time**
- Pick a date
- Available time slots appear based on schedule
- Slots already booked are unavailable

**Step 4: Enter Details**
- Name, email, phone
- Any notes

**Step 5: Payment**
- Shows deposit amount
- (We'll set up Stripe next)

## Verify Availability Logic

Test these scenarios:

1. **During lunch break**: No slots at 12:00-13:00 for Dr. Smith
2. **Wednesday afternoon**: Dr. Smith only works until 13:00
3. **Wednesday**: Dr. Hassan is off
4. **Service filtering**: Dr. Hassan shouldn't appear for "Teeth Cleaning"

## Booking Page in Navigation

Ensure the booking page is accessible:

1. Go to **Globals** → **Header**
2. Verify "Book Now" link points to the booking page
3. Style it as a button/CTA

## What We've Done

✅ Created 2 doctor resources  
✅ Linked doctors to their services  
✅ Set up weekly schedules  
✅ Configured break times  
✅ Tested the booking wizard  
✅ Verified availability logic

## Booking System Reference

| Concept | Purpose |
|---------|---------|
| **Resource** | Who/what is being booked (doctor, room) |
| **Schedule** | When the resource is available |
| **Service** | What service the booking is for |
| **Slot** | Available time slot |
| **Buffer** | Gap between appointments |

## Next Step

The booking wizard reaches the payment step. Let's configure Stripe!

→ [Lesson 8: Configure Payments](./08-payments.md)

---

← [Back to Documentation](../README.md)
