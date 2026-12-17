import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import { getOrder, setOrderMetadata, whatsapp } from "../lib/order-helpers"

/** Hourly: cancel COD orders not confirmed on WhatsApp within 24 hours. */
export default async function codAutoCancel(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const cutoff = new Date(Date.now() - 24 * 3600 * 1000)
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "metadata", "status", "created_at"],
    filters: { status: ["pending"], created_at: { $lt: cutoff } },
  })
  for (const row of data as any[]) {
    if (row.metadata?.cod_status !== "awaiting_confirmation") continue
    const o = await getOrder(container, { id: row.id })
    try {
      await cancelOrderWorkflow(container).run({ input: { order_id: o.id } })
      await setOrderMetadata(container, o, { cod_status: "auto_cancelled" })
      await whatsapp(container, o, "order-cancelled", { reason: "it wasn't confirmed within 24 hours" })
    } catch (e: any) {
      logger.error(`COD auto-cancel failed for ${o.id}: ${e.message}`)
    }
  }
}

export const config = { name: "cod-auto-cancel", schedule: "15 * * * *" }
