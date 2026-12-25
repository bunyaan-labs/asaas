import type { Payload } from 'payload'
import type { SeedResult } from './seedPages'
import { createRichLexical } from './website/helpers'

export interface SeedProductsOptions {
  silent?: boolean
  override?: boolean
}

export const SUPPORTER_PRODUCT_SHORT_SUFFIX =
  'Test our live Asaas eCommerce checkout end-to-end while directly supporting the free open-source Asaas project.'

export function buildSupporterProductDescriptions(baseSummary: string): {
  shortDescription: string
  description: ReturnType<typeof createRichLexical>
} {
  return {
    shortDescription: `${baseSummary} — ${SUPPORTER_PRODUCT_SHORT_SUFFIX}`,
    description: createRichLexical([
      baseSummary,
      { type: 'heading', tag: 'h3', text: 'Test the Live eCommerce System & Support Open Source:' },
      'Buying this product serves two purposes: (1) it lets you experience and test the complete Asaas eCommerce workflow firsthand — including cart drawer, currency switching, shipping zones, secure checkout, order confirmation, and Payload-Realtime notifications; and (2) every purchase directly funds the continued development and maintenance of the free, open-source Asaas plugin for Payload CMS by Bunyaan (https://bunyaan.io).',
      { type: 'heading', tag: 'h3', text: 'جرّب نظام التجارة الإلكترونية وادعم مشروع أساس:' },
      'يتيح لك شراء هذا المنتج تجربة نظام المتجر الإلكتروني الكامل في منصة أساس بشكل فعلي (السلة، تعدد العملات، مناطق الشحن، الدفع، ومتابعة الطلب والإشعارات الفورية)، كما يساهم شرائك مباشرةً في دعم تطوير وصيانة إضافة أساس المجانية مفتوحة المصدر من شركة Bunyaan.',
    ]),
  }
}

// ── Product Categories & Catalog ─────────────────────────────────────────────
const sampleProductCategories = [
  { title: 'Electronics', slug: 'electronics' },
  { title: 'Clothing & Apparel', slug: 'clothing' },
  { title: 'Home & Kitchen', slug: 'home-kitchen' },
  { title: 'Accessories', slug: 'accessories' },
]

const sampleProducts = [
  {
    title: 'Asaas Pro Membership (Monthly Subscription)',
    slug: 'asaas-pro-membership',
    categorySlug: 'electronics',
    isSubscription: true,
    subscriptionInterval: 'month',
    shippable: false,
    shippingRule: 'digital',
    priceUSD: 4900, // $49.00 / month
    compareAtPriceUSD: 7900, // $79.00
    priceEUR: 4500,
    priceGBP: 3900,
    priceSAR: 18500,
    compareAtPriceSAR: 29500,
    priceAED: 18000,
    inventory: 9999,
    description:
      'All-access recurring subscription pass for premium software, developer features, and API services with 32-character key activation.',
    metaDescription:
      'Monthly subscription product for premium digital service and membership access.',
  },
  {
    title: 'Wireless Noise-Canceling Headphones',
    slug: 'wireless-noise-canceling-headphones',
    categorySlug: 'electronics',
    priceUSD: 19999, // $199.99
    compareAtPriceUSD: 24999, // $249.99 (20% OFF)
    priceEUR: 18999,
    priceGBP: 15999,
    priceSAR: 74999,
    compareAtPriceSAR: 93999,
    priceAED: 73499,
    inventory: 24,
    description:
      'Premium over-ear wireless headphones with active noise cancellation, 30-hour battery life, and crystal-clear acoustic fidelity.',
    metaDescription:
      'Buy premium wireless noise-canceling headphones with 30h battery life and spatial audio.',
  },
  {
    title: 'Minimalist Leather Smart Watch',
    slug: 'minimalist-leather-smart-watch',
    categorySlug: 'electronics',
    priceUSD: 24999, // $249.99
    compareAtPriceUSD: 29999, // $299.99 (17% OFF)
    priceEUR: 22999,
    priceGBP: 19999,
    priceSAR: 93999,
    priceAED: 91999,
    inventory: 15,
    description:
      'Sleek smartwatch featuring an AMOLED display, genuine Italian leather strap, fitness tracking, and 7-day battery endurance.',
    metaDescription:
      'Smart luxury watch with health monitoring, notifications, and genuine leather band.',
  },
  {
    title: 'Ergonomic Mechanical Keyboard',
    slug: 'ergonomic-mechanical-keyboard',
    categorySlug: 'electronics',
    priceUSD: 12999, // $129.99
    priceEUR: 11999,
    priceGBP: 10499,
    priceSAR: 48999,
    priceAED: 47999,
    inventory: 42,
    description:
      'Custom hot-swappable mechanical keyboard with RGB backlighting, tactile switches, and solid aluminum chassis.',
    metaDescription:
      'Premium mechanical keyboard for creators and programmers with hot-swappable switches.',
  },
  {
    title: 'Organic Cotton Classic Hoodie',
    slug: 'organic-cotton-classic-hoodie',
    categorySlug: 'clothing',
    priceUSD: 6999, // $69.99
    compareAtPriceUSD: 8999, // $89.99 (22% OFF)
    priceEUR: 6499,
    priceGBP: 5499,
    priceSAR: 25999,
    compareAtPriceSAR: 33999,
    priceAED: 25699,
    inventory: 50,
    description:
      'Ultra-soft heavyweight hoodie crafted from 100% certified organic cotton. Features a relaxed fit with brushed interior.',
    metaDescription:
      'Sustainable and comfortable organic cotton hoodie in timeless classic styling.',
  },
  {
    title: 'Handcrafted Ceramic Coffee Mug Set',
    slug: 'handcrafted-ceramic-coffee-mug-set',
    categorySlug: 'home-kitchen',
    priceUSD: 3999, // $39.99
    priceEUR: 3699,
    priceGBP: 3199,
    priceSAR: 14999,
    priceAED: 14699,
    inventory: 30,
    description:
      'Set of 2 artisan ceramic mugs with speckled matte glaze finish. Dishwasher and microwave safe.',
    metaDescription: 'Artisan handmade ceramic coffee mugs set of 2 with ergonomic handle design.',
  },
  {
    title: 'Matte Black Insulated Water Bottle',
    slug: 'matte-black-insulated-water-bottle',
    categorySlug: 'accessories',
    priceUSD: 2999, // $29.99
    priceEUR: 2799,
    priceGBP: 2399,
    priceSAR: 11299,
    priceAED: 10999,
    inventory: 75,
    description:
      'Double-walled vacuum insulated stainless steel water bottle. Keeps drinks ice cold for 24 hours or piping hot for 12 hours.',
    metaDescription: 'Eco-friendly thermal insulated stainless steel bottle with leak-proof lid.',
  },
  {
    title: 'Vintage Leather Messenger Bag',
    slug: 'vintage-leather-messenger-bag',
    categorySlug: 'accessories',
    priceUSD: 14999, // $149.99
    compareAtPriceUSD: 18999, // $189.99 (21% OFF)
    priceEUR: 13999,
    priceGBP: 11999,
    priceSAR: 56299,
    compareAtPriceSAR: 71299,
    priceAED: 54999,
    inventory: 8,
    description:
      'Full-grain vintage brown leather briefcase and messenger bag. Padded laptop compartment fits up to 16-inch laptops.',
    metaDescription: 'Handcrafted full-grain leather laptop messenger bag with brass hardware.',
  },
  {
    title: 'Smart Ambient Desk Lamp',
    slug: 'smart-ambient-desk-lamp',
    categorySlug: 'home-kitchen',
    priceUSD: 7999, // $79.99
    priceEUR: 7499,
    priceGBP: 6499,
    priceSAR: 29999,
    priceAED: 29399,
    inventory: 3, // Low stock test
    description:
      'Dimmable LED smart lamp with wireless fast charging base and customizable color temperature control.',
    metaDescription:
      'Modern smart LED desk lamp with touch controls and built-in wireless charging pad.',
  },
]

// ── Variation Attributes & Options ───────────────────────────────────────────
const sampleVariantTypes = [
  {
    label: 'Color',
    name: 'color',
    displayType: 'color',
    options: [
      { label: 'Midnight Black', value: 'black', colorValue: '#1a1a1a' },
      { label: 'Pure White', value: 'white', colorValue: '#f5f5f5' },
      { label: 'Navy Blue', value: 'navy', colorValue: '#1e3a5f' },
      { label: 'Heather Gray', value: 'gray', colorValue: '#9ca3af' },
      { label: 'Olive Green', value: 'olive', colorValue: '#4a5a30' },
    ],
  },
  {
    label: 'Size',
    name: 'size',
    displayType: 'size',
    options: [
      { label: 'Small', value: 's' },
      { label: 'Medium', value: 'm' },
      { label: 'Large', value: 'l' },
      { label: 'Extra Large', value: 'xl' },
    ],
  },
]

const sampleProductsWithVariants = [
  {
    title: 'Premium Heavyweight Cotton T-Shirt',
    slug: 'premium-heavyweight-cotton-t-shirt',
    categorySlug: 'clothing',
    basePriceUSD: 3499, // $34.99
    baseCompareAtPriceUSD: 4499, // $44.99
    description:
      'High-grade 280 GSM heavyweight combed cotton tee with reinforced crewneck collar and tailored streetwear silhouette.',
    metaDescription:
      'Durable and comfortable premium heavyweight cotton t-shirt available in multiple sizes and versatile colors.',
    variants: [
      { size: 's', color: 'black', priceUSD: 3499, comparePriceUSD: 4499, inventory: 20 },
      { size: 'm', color: 'black', priceUSD: 3499, comparePriceUSD: 4499, inventory: 35 },
      { size: 'l', color: 'black', priceUSD: 3499, comparePriceUSD: 4499, inventory: 28 },
      { size: 'xl', color: 'black', priceUSD: 3799, comparePriceUSD: 4799, inventory: 15 },
      { size: 's', color: 'white', priceUSD: 3499, comparePriceUSD: 4499, inventory: 18 },
      { size: 'm', color: 'white', priceUSD: 3499, comparePriceUSD: 4499, inventory: 40 },
      { size: 'l', color: 'white', priceUSD: 3499, comparePriceUSD: 4499, inventory: 25 },
      { size: 'xl', color: 'white', priceUSD: 3799, comparePriceUSD: 4799, inventory: 12 },
      { size: 's', color: 'navy', priceUSD: 3499, comparePriceUSD: 4499, inventory: 14 },
      { size: 'm', color: 'navy', priceUSD: 3499, comparePriceUSD: 4499, inventory: 22 },
      { size: 'l', color: 'navy', priceUSD: 3499, comparePriceUSD: 4499, inventory: 19 },
      { size: 'xl', color: 'navy', priceUSD: 3799, comparePriceUSD: 4799, inventory: 8 },
      { size: 's', color: 'olive', priceUSD: 3499, comparePriceUSD: 4499, inventory: 10 },
      { size: 'm', color: 'olive', priceUSD: 3499, comparePriceUSD: 4499, inventory: 16 },
      { size: 'l', color: 'olive', priceUSD: 3499, comparePriceUSD: 4499, inventory: 12 },
      { size: 'xl', color: 'olive', priceUSD: 3799, comparePriceUSD: 4799, inventory: 6 },
    ],
  },
  {
    title: 'Relaxed Fit Vintage Wash T-Shirt',
    slug: 'relaxed-fit-vintage-wash-t-shirt',
    categorySlug: 'clothing',
    basePriceUSD: 2999, // $29.99
    baseCompareAtPriceUSD: 3999, // $39.99
    description:
      'Mineral washed vintage style t-shirt with soft garment wash texture and relaxed drop-shoulder cut.',
    metaDescription:
      'Vintage acid washed cotton tee with relaxed styling and durable ribbed collar.',
    variants: [
      { size: 's', color: 'gray', priceUSD: 2999, comparePriceUSD: 3999, inventory: 25 },
      { size: 'm', color: 'gray', priceUSD: 2999, comparePriceUSD: 3999, inventory: 30 },
      { size: 'l', color: 'gray', priceUSD: 2999, comparePriceUSD: 3999, inventory: 20 },
      { size: 'xl', color: 'gray', priceUSD: 3299, comparePriceUSD: 4299, inventory: 10 },
      { size: 's', color: 'black', priceUSD: 2999, comparePriceUSD: 3999, inventory: 15 },
      { size: 'm', color: 'black', priceUSD: 2999, comparePriceUSD: 3999, inventory: 24 },
      { size: 'l', color: 'black', priceUSD: 2999, comparePriceUSD: 3999, inventory: 18 },
      { size: 'xl', color: 'black', priceUSD: 3299, comparePriceUSD: 4299, inventory: 7 },
    ],
  },
]

/**
 * Seed Products, Categories & Variations (eCommerce catalog)
 */
export async function seedProducts(
  payload: Payload,
  options: SeedProductsOptions = {},
): Promise<SeedResult> {
  const log = options.silent ? () => {} : console.log
  const created: string[] = []
  const skipped: string[] = []
  const errors: string[] = []

  log('\n🛍️ Seeding eCommerce Products, Taxonomies & Variations...')

  // A. Products Root Category
  log('  📦 Ensuring root "Products" category exists...')
  let productsRootId: string | number | undefined

  try {
    const productsRootRes = await payload.find({
      collection: 'categories' as any,
      where: {
        or: [{ title: { equals: 'Products' } }, { slug: { equals: 'products' } }],
      },
      limit: 1,
      overrideAccess: true,
    })

    if (productsRootRes.docs.length > 0) {
      productsRootId = productsRootRes.docs[0].id
      skipped.push('Category: Products')
    } else {
      const createdRoot = await payload.create({
        collection: 'categories' as any,
        data: {
          title: 'Products',
          slug: 'products',
          parent: null,
          rootSlug: 'products',
        },
        overrideAccess: true,
      })
      productsRootId = createdRoot.id
      created.push('Category: Products')
      log(`  + Created root category "Products" (ID: ${createdRoot.id})`)
    }
  } catch (err: any) {
    errors.push(`Category Products: ${err?.message || String(err)}`)
  }

  // B. Product Child Categories
  const categoryMap: Record<string, string | number> = {}

  for (const cat of sampleProductCategories) {
    try {
      const existing = await payload.find({
        collection: 'categories' as any,
        where: {
          or: [{ title: { equals: cat.title } }, { slug: { equals: cat.slug } }],
        },
        limit: 1,
        overrideAccess: true,
      })

      if (existing.docs.length > 0) {
        const doc = existing.docs[0]
        categoryMap[cat.slug] = doc.id
        if (options.override) {
          await payload.update({
            collection: 'categories' as any,
            id: doc.id,
            data: {
              title: cat.title,
              parent: productsRootId,
              rootSlug: 'products',
            },
            overrideAccess: true,
          })
          created.push(`Category (updated): ${cat.title}`)
        } else {
          skipped.push(`Category: ${cat.title}`)
        }
        log(`  ✓ Category "${cat.title}" confirmed (ID: ${doc.id})`)
      } else {
        const createdCat = await payload.create({
          collection: 'categories' as any,
          data: {
            title: cat.title,
            slug: cat.slug,
            parent: productsRootId,
            rootSlug: 'products',
          },
          overrideAccess: true,
        })
        categoryMap[cat.slug] = createdCat.id
        created.push(`Category: ${cat.title}`)
        log(`  + Created category "${cat.title}" under Products root`)
      }
    } catch (err: any) {
      errors.push(`Category ${cat.title}: ${err?.message || String(err)}`)
    }
  }

  // C. Variant Types and Variant Options (if variant collections exist in schema)
  log('  🎨 Setting up variation attributes (Size, Color)...')
  const variantTypeMap: Record<string, string> = {}
  const variantOptionMap: Record<string, string> = {}

  const hasVariantTypes = payload.config.collections.some((c) => c.slug === 'variantTypes')
  const hasVariantOptions = payload.config.collections.some((c) => c.slug === 'variantOptions')

  if (hasVariantTypes && hasVariantOptions) {
    try {
      for (const vType of sampleVariantTypes) {
        let typeId: string

        const existingType = await payload.find({
          collection: 'variantTypes' as any,
          where: { name: { equals: vType.name } },
          limit: 1,
          overrideAccess: true,
        })

        if (existingType.docs.length > 0) {
          typeId = String(existingType.docs[0].id)
          variantTypeMap[vType.name] = typeId
        } else {
          const created = await payload.create({
            collection: 'variantTypes' as any,
            data: {
              label: vType.label,
              name: vType.name,
              displayType: (vType as any).displayType,
            },
            overrideAccess: true,
          })
          typeId = String(created.id)
          variantTypeMap[vType.name] = typeId
          log(`  + Created Variant Type "${vType.label}"`)
        }

        for (const opt of vType.options) {
          const optKey = `${vType.name}_${opt.value}`
          const existingOpt = await payload.find({
            collection: 'variantOptions' as any,
            where: {
              and: [{ variantType: { equals: typeId } }, { value: { equals: opt.value } }],
            },
            limit: 1,
            overrideAccess: true,
          })

          if (existingOpt.docs.length > 0) {
            variantOptionMap[optKey] = String(existingOpt.docs[0].id)
          } else {
            const createdOpt = await payload.create({
              collection: 'variantOptions' as any,
              data: {
                variantType: typeId,
                label: opt.label,
                value: opt.value,
                colorValue: (opt as any).colorValue ?? null,
              },
              overrideAccess: true,
            })
            variantOptionMap[optKey] = String(createdOpt.id)
          }
        }
      }
    } catch (err: any) {
      if (!options.silent) {
        console.warn('  ! Variant collections skipped:', err?.message)
      }
    }
  }

  // D. Standard Products
  log('  🛒 Creating standard products...')
  for (const prod of sampleProducts) {
    try {
      const existing = await payload.find({
        collection: 'products' as any,
        where: {
          or: [{ title: { equals: prod.title } }, { slug: { equals: prod.slug } }],
        },
        limit: 1,
        overrideAccess: true,
      })

      const catId = categoryMap[prod.categorySlug]
      const copy = buildSupporterProductDescriptions(prod.description)

      const productData: any = {
        title: prod.title,
        slug: prod.slug,
        inventory: prod.inventory,
        shippable: (prod as any).shippable ?? true,
        shippingRule: (prod as any).shippingRule ?? 'all',
        isSubscription: (prod as any).isSubscription ?? false,
        subscriptionInterval: (prod as any).subscriptionInterval ?? 'month',
        priceInUSD: prod.priceUSD,
        priceInUSDEnabled: true,
        compareAtPriceInUSD: (prod as any).compareAtPriceUSD ?? null,
        priceInEUR: prod.priceEUR,
        priceInEUREnabled: true,
        priceInGBP: prod.priceGBP,
        priceInGBPEnabled: true,
        priceInSAR: prod.priceSAR,
        priceInSAREnabled: true,
        compareAtPriceInSAR: (prod as any).compareAtPriceSAR ?? null,
        priceInAED: prod.priceAED,
        priceInAEDEnabled: true,
        categories: catId ? [catId] : [],
        shortDescription: copy.shortDescription,
        description: copy.description,
        enableVariants: false,
        _status: 'published',
        meta: {
          title: prod.title,
          description: `${prod.metaDescription} Buy to test our live eCommerce checkout and support the open-source Asaas project.`,
        },
      }

      if (existing.docs.length > 0) {
        if (!options.override) {
          skipped.push(`Product: ${prod.title}`)
          log(`  - Skipped existing product: "${prod.title}"`)
          continue
        }
        await payload.update({
          collection: 'products' as any,
          id: existing.docs[0].id,
          data: productData,
          overrideAccess: true,
        })
        created.push(`Product (updated): ${prod.title}`)
        log(`  ✓ Updated product: "${prod.title}"`)
      } else {
        await payload.create({
          collection: 'products' as any,
          data: productData,
          overrideAccess: true,
        })
        created.push(`Product: ${prod.title}`)
        log(`  + Created product: "${prod.title}" ($${(prod.priceUSD / 100).toFixed(2)})`)
      }
    } catch (err: any) {
      errors.push(`Product "${prod.title}": ${err?.message || String(err)}`)
    }
  }

  // E. Products with Variations (if variant collections exist)
  const hasVariants = payload.config.collections.some((c) => c.slug === 'variants')
  if (variantTypeMap['size'] && variantTypeMap['color'] && hasVariants) {
    log('  👕 Creating products with variations (T-Shirts)...')
    const sizeTypeId = variantTypeMap['size']
    const colorTypeId = variantTypeMap['color']
    const variantTypeIds = [sizeTypeId, colorTypeId].filter(Boolean)

    for (const pWithVars of sampleProductsWithVariants) {
      try {
        const catId = categoryMap[pWithVars.categorySlug]
        let productId: string

        const existingProduct = await payload.find({
          collection: 'products' as any,
          where: {
            or: [
              { title: { equals: pWithVars.title } },
              { slug: { equals: pWithVars.slug } },
            ],
          },
          limit: 1,
          overrideAccess: true,
        })

        const totalInventory = pWithVars.variants.reduce((acc, v) => acc + v.inventory, 0)
        const copy = buildSupporterProductDescriptions(pWithVars.description)

        const productPayloadData: any = {
          title: pWithVars.title,
          slug: pWithVars.slug,
          inventory: totalInventory,
          priceInUSD: pWithVars.basePriceUSD,
          priceInUSDEnabled: true,
          compareAtPriceInUSD: pWithVars.baseCompareAtPriceUSD,
          categories: catId ? [catId] : [],
          shortDescription: copy.shortDescription,
          description: copy.description,
          enableVariants: true,
          variantTypes: variantTypeIds,
          _status: 'published',
          meta: {
            title: pWithVars.title,
            description: `${pWithVars.metaDescription} Buy to test our live eCommerce checkout and support the open-source Asaas project.`,
          },
        }

        if (existingProduct.docs.length > 0) {
          if (!options.override) {
            skipped.push(`Product: ${pWithVars.title}`)
            log(`  - Skipped existing product with variants: "${pWithVars.title}"`)
            continue
          }
          productId = String(existingProduct.docs[0].id)
          await payload.update({
            collection: 'products' as any,
            id: productId,
            data: productPayloadData,
            overrideAccess: true,
          })
          created.push(`Product (updated): ${pWithVars.title}`)
          log(`  ✓ Updated parent product: "${pWithVars.title}"`)
        } else {
          const createdProd = await payload.create({
            collection: 'products' as any,
            data: productPayloadData,
            overrideAccess: true,
          })
          productId = String(createdProd.id)
          created.push(`Product: ${pWithVars.title}`)
          log(`  + Created parent product: "${pWithVars.title}"`)
        }

        // Seed child variations in 'variants' collection
        for (const vItem of pWithVars.variants) {
          const sizeOptId = variantOptionMap[`size_${vItem.size}`]
          const colorOptId = variantOptionMap[`color_${vItem.color}`]

          const sizeLabel =
            sampleVariantTypes
              .find((vt) => vt.name === 'size')
              ?.options.find((o) => o.value === vItem.size)?.label || vItem.size.toUpperCase()
          const colorLabel =
            sampleVariantTypes
              .find((vt) => vt.name === 'color')
              ?.options.find((o) => o.value === vItem.color)?.label || vItem.color

          const variantTitle = `${pWithVars.title} (${sizeLabel} / ${colorLabel})`
          const optionsArray = [sizeOptId, colorOptId].filter(Boolean)

          const existingVariant = await payload.find({
            collection: 'variants' as any,
            where: {
              or: [
                { title: { equals: variantTitle } },
                {
                  and: [
                    { product: { equals: productId } },
                    { options: { contains: sizeOptId } },
                    { options: { contains: colorOptId } },
                  ],
                },
              ],
            },
            limit: 1,
            overrideAccess: true,
          })

          const variantData: any = {
            product: productId,
            title: variantTitle,
            options: optionsArray,
            priceInUSD: vItem.priceUSD,
            priceInUSDEnabled: true,
            compareAtPriceInUSD: vItem.comparePriceUSD,
            inventory: vItem.inventory,
            _status: 'published',
          }

          if (existingVariant.docs.length > 0) {
            if (options.override) {
              await payload.update({
                collection: 'variants' as any,
                id: existingVariant.docs[0].id,
                data: variantData,
                overrideAccess: true,
              })
            } else {
              skipped.push(`Variant: ${variantTitle}`)
            }
          } else {
            await payload.create({
              collection: 'variants' as any,
              data: variantData,
              overrideAccess: true,
            })
            created.push(`Variant: ${variantTitle}`)
          }
        }
        log(`    ✓ Seeded ${pWithVars.variants.length} variations for "${pWithVars.title}"`)
      } catch (err: any) {
        errors.push(`Product "${pWithVars.title}": ${err?.message || String(err)}`)
      }
    }
  }

  const message = `Products seeding complete: ${created.length} created/updated, ${skipped.length} existing skipped, ${errors.length} errors.`
  log(`✅ ${message}`)

  return {
    success: errors.length === 0,
    created,
    skipped,
    errors,
    message,
  }
}
