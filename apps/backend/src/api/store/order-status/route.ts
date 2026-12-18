import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getOrder, isCod, orderNo, orderNoMatches, parseOrderNo } from "../../../lib/order-helpers"

const digits = (s: unknown) => String(s ?? "").replace(/\D/g, "").slice(-10)

/**
 * GET /store/order-status?no=KSA-100012-261218&phone=9876543210
 * Guest order tracking: the order number and the delivery mobile must both match.
 * Returns only what the tracking page shows; no address or email.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const no = String(req.query.no ?? "")
  const phone = digits(req.query.phone)
  const parsed = parseOrderNo(no)
  const notFound = () => res.status(404).json({ message: "Order not found" })
  if (!parsed || phone.length !== 10) return notFound()
  const o = await getOrder(req.scope, { display_id: parsed.displayId })
  if (!o || !orderNoMatches(o, no) || digits(o.shipping_address?.phone) !== phone) return notFound()

  const m = o.metadata ?? {}
  const t = String(m.tracking_status ?? "").toUpperCase()
  let stage = 1 // placed
  if ((o.fulfillments ?? []).length) stage = 2 // packed
  if (["PICKED UP", "SHIPPED", "IN TRANSIT"].includes(t)) stage = 3
  if (t === "OUT FOR DELIVERY") stage = 4
  if (t === "DELIVERED" || (o.fulfillments ?? []).some((f: any) => f.delivered_at)) stage = 5

  res.json({
    no: orderNo(o),
    placed_at: o.created_at,
    status: o.status, // pending / completed / canceled
    canceled: o.status === "canceled",
    payment: isCod(o) ? "cod" : "online",
    cod_status: m.cod_status ?? null,
    stage,
    tracking_status: m.tracking_status ?? null,
    awb: m.awb ?? (o.fulfillments ?? [])[0]?.data?.awb ?? null,
    courier: (o.fulfillments ?? [])[0]?.data?.courier ?? null,
    total: Number(o.total),
    items: (o.items ?? []).map((i: any) => ({
      title: i.product_title ?? i.title, variant: i.variant_title, sku: i.variant_sku, quantity: Number(i.quantity), total: Number(i.total),
    })),
  })
}
