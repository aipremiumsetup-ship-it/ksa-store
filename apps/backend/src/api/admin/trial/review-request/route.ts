import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getOrder, orderNo, setOrderMetadata, whatsapp } from "../../../../lib/order-helpers"
import { reviewToken } from "../../../../lib/review-token"
import { reviewableOrder } from "../../../../lib/reviews"
import { isTrialRun } from "../../../../lib/trial"

/** POST /admin/trial/review-request { order_id }: sends the review WhatsApp now instead of 3 days after delivery. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  if (!isTrialRun()) return res.status(403).json({ message: "Only during the trial run." })
  const { order_id } = (req.body ?? {}) as { order_id?: string }
  const o = order_id ? await getOrder(req.scope, { id: order_id }) : null
  if (!o) return res.status(404).json({ message: "Order not found" })
  const ref = `${orderNo(o)}-${reviewToken(o.id)}`
  if (!(await reviewableOrder(req.scope, orderNo(o), reviewToken(o.id)))) return res.status(400).json({ message: "Mark the order delivered first." })
  const r = await whatsapp(req.scope, o, "review-request", { review_ref: ref })
  if (r !== "failed") await setOrderMetadata(req.scope, o, { review_asked_at: new Date().toISOString(), review_ask: r })
  res.json({ whatsapp: r, review_link: `${process.env.STOREFRONT_URL ?? ""}/#review-${ref.toLowerCase()}` })
}
