import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys, ProductStatus } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"

/** AJ confirmed the 3092 Driving Loafer MRP (₹2,999) on 17 Dec 2026, so it goes on sale. */
export default async function publish3092({ container }: { container: MedusaContainer }) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "product", fields: ["id", "status"], filters: { handle: "lee-cooper-3092-driving-loafer" } })
  if (!data.length || data[0].status === ProductStatus.PUBLISHED) return
  await updateProductsWorkflow(container).run({ input: { selector: { id: data[0].id }, update: { status: ProductStatus.PUBLISHED } } })
}
