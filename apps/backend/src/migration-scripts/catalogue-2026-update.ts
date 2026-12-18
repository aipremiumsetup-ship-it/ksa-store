import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createProductCategoriesWorkflow, updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { ARTICLES } from "../lib/catalog-data"

/**
 * Lee Cooper Institutional Sales Catalogue 2026: article 3092 is a Driving Loafer.
 * Adds the Loafers category and brings 3092 (still a draft) up to date: title, handle,
 * description, photos and category. Safe to run on a fresh database too.
 */
export default async function catalogue2026Update({ container }: { container: MedusaContainer }) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const a = ARTICLES.find((x) => x.id === "3092")!
  const { data: products } = await query.graph({
    entity: "product", fields: ["id"], filters: { handle: ["lee-cooper-3092-formal-shoe", a.handle] },
  })
  // Fresh database: nothing to update, and the initial seed creates Loafers itself.
  if (!products.length) return
  let { data: cats } = await query.graph({ entity: "product_category", fields: ["id", "handle"], filters: { handle: "loafers" } })
  if (!cats.length) {
    const { result } = await createProductCategoriesWorkflow(container).run({
      input: { product_categories: [{ name: "Loafers", handle: "loafers", is_active: true }] },
    })
    cats = result as any
  }
  const imgBase = `${process.env.STOREFRONT_URL ?? "https://ksa-enterprises.com"}/img/p`
  await updateProductsWorkflow(container).run({
    input: {
      selector: { id: products[0].id },
      update: {
        title: a.title, handle: a.handle, description: a.description,
        category_ids: [cats[0].id],
        images: a.colours.flatMap((c) => Array.from({ length: a.images[c] }, (_, i) => ({ url: `${imgBase}/${a.id}-${c.toLowerCase()}-${i + 1}.webp` }))),
        thumbnail: `${imgBase}/${a.id}-black-1.webp`,
      } as any,
    },
  })
}
