import type { MedusaContainer } from "@medusajs/framework/types"
import { getOrder, orderNoMatches, parseOrderNo } from "./order-helpers"
import { validReviewToken } from "./review-token"

/** Order behind a review link (KSA-100012-261218 + token), or null. Only delivered orders can be reviewed. */
export async function reviewableOrder(container: MedusaContainer, no: unknown, t: unknown) {
  const parsed = parseOrderNo(no)
  if (!parsed) return null
  const o = await getOrder(container, { display_id: parsed.displayId })
  if (!o || !orderNoMatches(o, no) || !validReviewToken(o.id, t)) return null
  const delivered = o.metadata?.delivered_at || o.metadata?.tracking_status === "DELIVERED" ||
    (o.fulfillments ?? []).some((f: any) => f.delivered_at)
  return delivered ? o : null
}

/** One entry per product in the order (two sizes of the same shoe = one review). */
export function reviewItems(o: any) {
  const seen = new Map<string, any>()
  for (const i of o.items ?? []) {
    if (!i.product_id || seen.has(i.product_id)) continue
    seen.set(i.product_id, { product_id: i.product_id, title: i.product_title ?? i.title, variant: i.variant_title, article: i.product?.metadata?.article ?? null })
  }
  return [...seen.values()]
}
