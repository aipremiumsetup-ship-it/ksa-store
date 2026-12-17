import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules, ProductStatus } from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow, createInventoryLevelsWorkflow, createProductCategoriesWorkflow,
  createProductOptionsWorkflow, createProductsWorkflow, createRegionsWorkflow, createSalesChannelsWorkflow,
  createShippingOptionsWorkflow, createStockLocationsWorkflow, createStoresWorkflow, createTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow, linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows"
import { DEFAULT_REGION_STORE_POLICIES } from "../lib/region-store-policies"
import { ARTICLES, EU_TO_UK, SIZES, skuOf } from "../lib/catalog-data"
import { STOCK } from "../lib/stock-data"

/**
 * KSA store bootstrap: INR store, India region (Razorpay + COD), Delhi fulfilment
 * centre shipping through Shiprocket, the 4 Lee Cooper articles with 11 colourways
 * x EU 39-45, and stock from the stock sheet. Runs once on `medusa db:migrate`.
 *
 * Tax: prices are GST-inclusive. Medusa's tax lines stay at 0; GST is split out
 * per line (5% / 18% slab, CGST+SGST or IGST) by the gst-invoice module.
 */
export default async function initial_data_seed({ container }: { container: MedusaContainer }) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const fulfillment = container.resolve(Modules.FULFILLMENT)
  const imgBase = `${process.env.STOREFRONT_URL ?? "https://ksa-enterprises.com"}/img/p`

  const { result: [channel] } = await createSalesChannelsWorkflow(container).run({
    input: { salesChannelsData: [{ name: "ksa-enterprises.com", description: "Own website" }] },
  })
  const { result: [pk] } = await createApiKeysWorkflow(container).run({
    input: { api_keys: [{ title: "Storefront", type: "publishable", created_by: "" }] },
  })
  await linkSalesChannelsToApiKeyWorkflow(container).run({ input: { id: pk.id, add: [channel.id] } })
  await createStoresWorkflow(container).run({
    input: { stores: [{ name: "KSA", supported_currencies: [{ currency_code: "inr", is_default: true, is_tax_inclusive: true } as any], default_sales_channel_id: channel.id }] },
  })

  const { result: [region] } = await createRegionsWorkflow(container).run({
    input: { regions: [{
      name: "India", currency_code: "inr", countries: ["in"], automatic_taxes: false, is_tax_inclusive: true,
      payment_providers: ["pp_razorpay_razorpay", "pp_system_default"], // system_default = Cash on delivery
      metadata: { ...DEFAULT_REGION_STORE_POLICIES, return_window_days: 7, free_returns: true, shipping_rate: 79, transit_days_min: 2, transit_days_max: 6 },
    } as any] },
  })
  await createTaxRegionsWorkflow(container).run({ input: [{ country_code: "in", provider_id: "tp_system" }] })

  const { result: [location] } = await createStockLocationsWorkflow(container).run({
    input: { locations: [{ name: "Delhi Fulfilment Centre (Nithari)", address: { city: "New Delhi", country_code: "IN", address_1: "Nithari", postal_code: process.env.SHIPROCKET_PICKUP_PINCODE ?? "110034" } }] },
  })
  await link.create({ [Modules.STOCK_LOCATION]: { stock_location_id: location.id }, [Modules.FULFILLMENT]: { fulfillment_provider_id: "shiprocket_shiprocket" } })
  const { data: [profile] } = await query.graph({ entity: "shipping_profile", fields: ["id"] })
  const set = await fulfillment.createFulfillmentSets({
    name: "Delhi FC delivery", type: "shipping",
    service_zones: [{ name: "India", geo_zones: [{ country_code: "in", type: "country" }] }],
  })
  await link.create({ [Modules.STOCK_LOCATION]: { stock_location_id: location.id }, [Modules.FULFILLMENT]: { fulfillment_set_id: set.id } })
  const zone = set.service_zones[0].id
  const rules = (isReturn: boolean) => [
    { attribute: "enabled_in_store", value: isReturn ? "false" : "true", operator: "eq" as const },
    { attribute: "is_return", value: String(isReturn), operator: "eq" as const },
  ]
  await createShippingOptionsWorkflow(container).run({
    input: [
      { name: "Standard delivery", price_type: "calculated", provider_id: "shiprocket_shiprocket", service_zone_id: zone,
        shipping_profile_id: profile.id, data: { id: "shiprocket-prepaid" }, rules: rules(false),
        type: { label: "Standard", description: "Free above ₹999. 2 to 6 days.", code: "standard" } },
      { name: "Standard delivery, cash on delivery", price_type: "calculated", provider_id: "shiprocket_shiprocket", service_zone_id: zone,
        shipping_profile_id: profile.id, data: { id: "shiprocket-cod" }, rules: rules(false),
        type: { label: "COD", description: "Pay on delivery. ₹49 COD fee.", code: "cod" } },
      { name: "Reverse pickup", price_type: "flat", provider_id: "shiprocket_shiprocket", service_zone_id: zone,
        shipping_profile_id: profile.id, data: { id: "shiprocket-return" }, rules: rules(true),
        prices: [{ region_id: region.id, amount: 0 }],
        type: { label: "Return", description: "Free pickup from your door.", code: "return" } },
    ] as any,
  })
  await linkSalesChannelsToStockLocationWorkflow(container).run({ input: { id: location.id, add: [channel.id] } })

  logger.info("Seeding KSA catalog...")
  const { result: cats } = await createProductCategoriesWorkflow(container).run({
    input: { product_categories: [
      { name: "Lace-ups", handle: "lace-ups", is_active: true },
      { name: "Slip-ons", handle: "slip-ons", is_active: true },
      { name: "Boots", handle: "boots", is_active: true },
      { name: "Loafers", handle: "loafers", is_active: true },
    ] },
  })
  const allColours = [...new Set(ARTICLES.flatMap((a) => a.colours))]
  const { result: opts } = await createProductOptionsWorkflow(container).run({
    input: { product_options: [{ title: "Colour", values: allColours }, { title: "Size", values: SIZES }] },
  })
  const colourOpt = opts.find((o) => o.title === "Colour")!
  const sizeOpt = opts.find((o) => o.title === "Size")!

  await createProductsWorkflow(container).run({
    input: { products: ARTICLES.map((a) => ({
      title: a.title, handle: a.handle, description: a.description, status: a.draft ? ProductStatus.DRAFT : ProductStatus.PUBLISHED,
      category_ids: [cats.find((c) => c.handle === a.category)!.id],
      shipping_profile_id: profile.id, weight: 1000,
      origin_country: "in", hs_code: "6403", material: undefined,
      metadata: { article: a.id, brand: "Lee Cooper", mrp: a.mrp },
      images: a.colours.flatMap((c) => Array.from({ length: a.images[c] }, (_, i) => ({ url: `${imgBase}/${a.id}-${c.toLowerCase()}-${i + 1}.webp` }))),
      thumbnail: a.images[a.colours[0]] ? `${imgBase}/${a.id}-${a.colours[0].toLowerCase()}-1.webp` : undefined,
      options: [{ id: colourOpt.id }, { id: sizeOpt.id }],
      sales_channels: [{ id: channel.id }],
      variants: a.colours.flatMap((c) => SIZES.map((eu) => ({
        title: `${c} / EU ${eu}`, sku: skuOf(a.id, c, eu), manage_inventory: true,
        options: { Colour: c, Size: eu },
        metadata: { uk_size: EU_TO_UK[eu], hsn: "6403", mrp: a.mrp },
        prices: [{ amount: a.price, currency_code: "inr" }],
      }))),
    })) as any },
  })

  const { data: items } = await query.graph({ entity: "inventory_item", fields: ["id", "sku"] })
  await createInventoryLevelsWorkflow(container).run({
    input: { inventory_levels: (items as any[]).map((it) => {
      const [, art, code, eu] = String(it.sku).split("-")
      const colour = Object.entries({ BLK: "Black", TAN: "Tan", BRN: "Brown", JAC: "Jacobin" }).find(([k]) => k === code)?.[1] ?? ""
      return { location_id: location.id, inventory_item_id: it.id, stocked_quantity: STOCK[art]?.[colour]?.[eu] ?? 0 }
    }) },
  })
  logger.info(`KSA seed done. Publishable key: ${pk.token}`)
}
