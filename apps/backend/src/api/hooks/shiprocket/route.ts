import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { markOrderFulfillmentAsDeliveredWorkflow } from "@medusajs/medusa/core-flows"
import { getOrder, isCod, setOrderMetadata, whatsapp } from "../../../lib/order-helpers"

/**
 * Shiprocket tracking webhook (Settings -> API -> Webhooks). Shiprocket sends the
 * token you set there in the `x-api-key` header. URL must not contain "shiprocket"
 * or "sr" per their rules, so register https://api.ksa-enterprises.com/hooks/courier (same handler).
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  if (req.headers["x-api-key"] !== process.env.SHIPROCKET_WEBHOOK_TOKEN) return res.sendStatus(401)
  res.sendStatus(200)
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)
  const b: any = req.body
  try {
    // We create Shiprocket orders as "<display_id>-<fulfillment suffix>"
    const displayId = Number(String(b.order_id ?? "").split("-")[0])
    if (!displayId) return
    const o = await getOrder(req.scope, { display_id: displayId })
    if (!o) return
    const status = String(b.current_status ?? b.shipment_status ?? "").toUpperCase()
    const awb = String(b.awb ?? "")
    const seen: string[] = o.metadata?.tracking_seen ?? []
    if (seen.includes(status)) return
    await setOrderMetadata(req.scope, o, { tracking_status: status, tracking_seen: [...seen, status], awb, ...(status === "DELIVERED" ? { delivered_at: new Date().toISOString() } : {}) })
    if (status === "PICKED UP" || status === "SHIPPED" || status === "IN TRANSIT") {
      if (!seen.some((s) => ["PICKED UP", "SHIPPED", "IN TRANSIT"].includes(s)))
        await whatsapp(req.scope, o, "order-shipped", { courier: b.courier_name ?? "our courier", awb })
    } else if (status === "OUT FOR DELIVERY") {
      await whatsapp(req.scope, o, "out-for-delivery", { amount_due: isCod(o) ? Number(o.total).toLocaleString("en-IN") : "0" })
    } else if (status === "DELIVERED") {
      const f = (o.fulfillments ?? []).find((x: any) => x.data?.awb === awb) ?? o.fulfillments?.[0]
      if (f && !f.delivered_at) await markOrderFulfillmentAsDeliveredWorkflow(req.scope).run({ input: { orderId: o.id, fulfillmentId: f.id } })
      await whatsapp(req.scope, o, "order-delivered", {})
    }
  } catch (e: any) {
    logger.error(`Shiprocket webhook failed: ${e.message}`)
  }
}
