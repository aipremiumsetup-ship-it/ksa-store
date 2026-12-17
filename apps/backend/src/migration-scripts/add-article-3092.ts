import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys, ProductStatus } from "@medusajs/framework/utils"
import { createInventoryLevelsWorkflow, createProductsWorkflow } from "@medusajs/medusa/core-flows"
import { ARTICLES, EU_TO_UK, SIZES, skuOf } from "../lib/catalog-data"

/**
 * Adds article 3092 (in the stock sheet, missing from the catalog PDF) to databases seeded
 * before it was in ARTICLES. Created as a DRAFT: publish it from the admin once its price
 * and photos are confirmed. Stock comes from the next stock-sheet sync.
 */
export default async function addArticle3092({ container }: { container: MedusaContainer }) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const a = ARTICLES.find((x) => x.id === "3092")!
  const { data: existing } = await query.graph({ entity: "product", fields: ["id"], filters: { handle: [a.handle, "lee-cooper-3092-formal-shoe"] } as any })
  if (existing.length) return
  const { data: products } = await query.graph({ entity: "product", fields: ["id", "categories.id", "categories.handle", "sales_channels.id", "shipping_profile.id", "options.title", "options.values.value"] })
  const ref: any = products[0]
  if (!ref) return logger.info("No catalog yet; the initial seed will create 3092.") as any
  const { data: cats } = await query.graph({ entity: "product_category", fields: ["id", "handle"] })
  const { data: [location] } = await query.graph({ entity: "stock_location", fields: ["id"] })

  await createProductsWorkflow(container).run({
    input: { products: [{
      title: a.title, handle: a.handle, description: a.description, status: ProductStatus.DRAFT,
      category_ids: [((cats as any[]).find((c) => c.handle === a.category) ?? (cats as any[]).find((c) => c.handle === "slip-ons"))!.id],
      shipping_profile_id: ref.shipping_profile?.id, weight: 1000, origin_country: "in", hs_code: "6403",
      metadata: { article: a.id, brand: "Lee Cooper", mrp: a.mrp },
      options: [{ title: "Colour", values: a.colours }, { title: "Size", values: SIZES }],
      sales_channels: (ref.sales_channels ?? []).map((s: any) => ({ id: s.id })),
      variants: a.colours.flatMap((c) => SIZES.map((eu) => ({
        title: `${c} / EU ${eu}`, sku: skuOf(a.id, c, eu), manage_inventory: true,
        options: { Colour: c, Size: eu },
        metadata: { uk_size: EU_TO_UK[eu], hsn: "6403", mrp: a.mrp },
        prices: [{ amount: a.price, currency_code: "inr" }],
      }))),
    }] as any },
  })
  const { data: items } = await query.graph({ entity: "inventory_item", fields: ["id", "sku", "location_levels.id"] })
  const fresh = (items as any[]).filter((i) => i.sku?.startsWith("LC-3092-") && !i.location_levels?.length)
  if (fresh.length)
    await createInventoryLevelsWorkflow(container).run({
      input: { inventory_levels: fresh.map((i) => ({ location_id: location.id, inventory_item_id: i.id, stocked_quantity: 0 })) },
    })
  logger.info(`Added article 3092 as a draft with ${fresh.length} sizes.`)
}
