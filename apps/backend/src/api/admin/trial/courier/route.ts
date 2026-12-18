import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { applyCourierStatus } from "../../../../lib/courier-status"
import { getOrder, orderNo } from "../../../../lib/order-helpers"
import { reviewToken } from "../../../../lib/review-token"
import { isTrialRun } from "../../../../lib/trial"

const STATUSES = ["SHIPPED", "OUT FOR DELIVERY", "DELIVERED"]

/**
 * POST /admin/trial/courier { order_id, status }: pretends the courier sent an update,
 * so the tracking page and WhatsApp messages can be seen before Shiprocket is connected.
 * Refused once Shiprocket is live, so it can never fake a real shipment.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  if (!isTrialRun()) return res.status(403).json({ message: "Shiprocket is connected; simulated updates are off." })
  const { order_id, status } = (req.body ?? {}) as { order_id?: string; status?: string }
  if (!order_id || !status || !STATUSES.includes(status)) return res.status(400).json({ message: `status must be one of ${STATUSES.join(", ")}` })
  const o = await getOrder(req.scope, { id: order_id })
  if (!o) return res.status(404).json({ message: "Order not found" })
  if (o.status === "canceled") return res.status(400).json({ message: "Order is cancelled" })
  const awb = o.metadata?.awb || `TRIAL${100000 + Number(o.display_id)}`
  const applied = await applyCourierStatus(req.scope, o, status, awb, "Trial courier")
  res.json({ applied, status, review_link: status === "DELIVERED" ? `${process.env.STOREFRONT_URL ?? ""}/#review-${orderNo(o).toLowerCase()}-${reviewToken(o.id)}` : undefined })
}
