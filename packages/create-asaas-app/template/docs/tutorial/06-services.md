← [Back to Documentation](../README.md)

---

# Lesson 6: Create Services

Let's create the medical services that patients can book.

## Plan Our Services

| Service | Duration | Price (GBP) | Deposit |
|---------|----------|-------------|---------|
| General Consultation | 30 min | £50 | £15 |
| Teeth Cleaning | 45 min | £80 | £25 |
| X-Ray Examination | 20 min | £40 | Full |
| Tooth Extraction | 60 min | £120 | £40 |

## Create First Service

1. Go to `/admin` → **Collections** → **Services**
2. Click **Create New**

### Basic Info

- **Title**: "General Consultation"
- **Slug**: `general-consultation`
- **Description**: "A comprehensive dental checkup with our experienced dentist. Includes oral examination and treatment recommendations."

### Duration

- **Duration Type**: Fixed
- **Duration**: 30 (minutes)
- **Buffer After**: 10 (minutes for cleanup)

### Pricing

- **Price (GBP)**: 50.00 (enter in pounds, stored as pence)
- **Price (USD)**: 63.50
- **Price (EUR)**: 58.50

**Or** let conversion rates handle USD/EUR automatically.

### Payment

- **Payment Mode**: Deposit
- **Deposit Type**: Fixed Amount
- **Deposit Amount**: 15.00

### Additional Settings

- **Allow Guest Booking**: Enabled (let patients book without account)

### Image

Upload a relevant image for the service.

### Localization

Translate title and description:
1. Switch to Arabic locale
2. **Title**: "استشارة عامة"
3. **Description**: Arabic description
4. Switch to Italian
5. **Title**: "Consultazione Generale"
6. **Description**: Italian description

3. Set **Status** to **Published**
4. Save

## Create Remaining Services

Repeat for each service:

### Teeth Cleaning

- **Title**: "Teeth Cleaning"
- **Slug**: `teeth-cleaning`
- **Duration**: 45 min, Buffer: 15 min
- **Price**: £80
- **Deposit**: £25 (fixed)

### X-Ray Examination

- **Title**: "X-Ray Examination"
- **Slug**: `x-ray`
- **Duration**: 20 min, Buffer: 5 min
- **Price**: £40
- **Payment Mode**: Full (pay entire amount upfront)

### Tooth Extraction

- **Title**: "Tooth Extraction"
- **Slug**: `tooth-extraction`
- **Duration**: 60 min, Buffer: 30 min
- **Price**: £120
- **Deposit**: £40 (fixed)

Remember to translate each service!

## View Services Page

1. Visit [http://localhost:3030/services](http://localhost:3030/services)
2. You should see all 4 services displayed
3. Click a service to see its detail page

## Service Categories (Optional)

Organize services into categories:

1. Go to **Collections** → **Categories**
2. Create categories:
   - "Preventive Care" (cleaning, checkups)
   - "Diagnostic" (x-rays)
   - "Treatment" (extractions)

3. Edit each service and assign a category

## Service Grid on Home Page

If you want services on the home page:

1. Edit the Home page
2. Add or configure the **Services Grid Block**:
   - **Title**: "Our Services"
   - **Limit**: 4
   - **Show**: Published services

## What We've Done

✅ Created 4 clinic services  
✅ Set pricing in multiple currencies  
✅ Configured deposits vs. full payment  
✅ Set durations and buffer times  
✅ Translated service content  
✅ Enabled guest booking

## Service Fields Reference

| Field | Purpose |
|-------|---------|
| **Duration Type** | Fixed, Flexible, or Full Day |
| **Duration** | Service length in minutes |
| **Buffer After** | Cleanup time before next booking |
| **Payment Mode** | Full, Deposit, Pay on Arrival, Free |
| **Allow Guest Booking** | Let users book without account |

## Next Step

Now we need doctors and schedules for patients to actually book!

→ [Lesson 7: Set Up Booking](./07-booking.md)

---

← [Back to Documentation](../README.md)
