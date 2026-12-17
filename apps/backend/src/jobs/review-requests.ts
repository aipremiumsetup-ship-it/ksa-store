import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { getOrder, orderNo, setOrderMetadata, whatsapp } from "../lib/order-helpers"
import { reviewToken } from "../lib/review-token"

/**
 * Daily at 11:00 IST: orders delivered 3+ days ago (and at most 30) get one WhatsApp
 * message asking for a review. The link carries a token, so only that buyer can review.
 */
export default async function reviewRequests(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const now = Date.now(), day = 86400000
  const { data } = await query.graph({ entity: "order", fields: ["id", "metadata", "status"], filters: { status: { $ne: "canceled" } } as any })
  for (const row of data as any[]) {
    const at = Date.parse(row.metadata?.delivered_at ?? "")
    if (!at || row.metadata?.review_asked_at || now - at < 3 * day || now - at > 30 * day) continue
    const o = await getOrder(container, { id: row.id })
    const r = await whatsapp(container, o, "review-request", { review_ref: `${orderNo(o)}-${reviewToken(o.id)}` })
    if (r === "failed") continue // try again tomorrow
    await setOrderMetadata(container, o, { review_asked_at: new Date().toISOString(), review_ask: r })
    if (r === "sent") logger.info(`Review request sent for ${orderNo(o)}`)
  }
}

export const config = { name: "review-requests", schedule: "30 5 * * *" } // 05:30 UTC = 11:00 IST
