import { ORDER_BASE } from "../../../lib/order-no"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { getOrder } from "../../../lib/order-helpers"
import { applyCourierStatus } from "../../../lib/courier-status"

/**
 * Shiprocket tracking webhook (Settings -> API -> Webhooks). Shiprocket sends the
 * token you set there in the `x-api-key` header. URL must not contain "shiprocket"
 * or "sr" per their rules, so register https://api.ksa-enterprises.com/hooks/courier (same handler).
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const token = process.env.SHIPROCKET_WEBHOOK_TOKEN
  if (!token || req.headers["x-api-key"] !== token) return res.sendStatus(401)
  res.sendStatus(200)
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)
  const b: any = req.body
  try {
    // We create Shiprocket orders as "<order no>-<fulfillment suffix>", e.g. KSA-100012-261218-ab12cd
    // (older ones: "<display_id>-<suffix>")
    const sid = String(b.order_id ?? "").toUpperCase()
    const nm = sid.match(/^KSA-(\d{6,7})-/)
    const displayId = nm ? Number(nm[1]) - ORDER_BASE : Number(sid.split("-")[0])
    if (!displayId) return
    const o = await getOrder(req.scope, { display_id: displayId })
    if (!o) return
    const status = String(b.current_status ?? b.shipment_status ?? "").toUpperCase()
    await applyCourierStatus(req.scope, o, status, String(b.awb ?? ""), b.courier_name)
  } catch (e: any) {
    logger.error(`Shiprocket webhook failed: ${e.message}`)
  }
}
