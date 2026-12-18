import type { MedusaContainer } from "@medusajs/framework/types"
import { markOrderFulfillmentAsDeliveredWorkflow } from "@medusajs/medusa/core-flows"
import { isCod, setOrderMetadata, whatsapp } from "./order-helpers"

/**
 * One courier status update for an order (from the Shiprocket webhook, or the trial-run
 * simulator): saves it for the tracking page and sends the matching WhatsApp update once.
 */
export async function applyCourierStatus(container: MedusaContainer, o: any, status: string, awb: string, courier?: string) {
  const seen: string[] = o.metadata?.tracking_seen ?? []
  if (!status || seen.includes(status)) return false
  await setOrderMetadata(container, o, { tracking_status: status, tracking_seen: [...seen, status], awb, ...(status === "DELIVERED" ? { delivered_at: new Date().toISOString() } : {}) })
  if (status === "PICKED UP" || status === "SHIPPED" || status === "IN TRANSIT") {
    if (!seen.some((s) => ["PICKED UP", "SHIPPED", "IN TRANSIT"].includes(s)))
      await whatsapp(container, o, "order-shipped", { courier: courier ?? "our courier", awb })
  } else if (status === "OUT FOR DELIVERY") {
    await whatsapp(container, o, "out-for-delivery", { amount_due: isCod(o) ? Number(o.total).toLocaleString("en-IN") : "0" })
  } else if (status === "DELIVERED") {
    const f = (o.fulfillments ?? []).find((x: any) => x.data?.awb === awb) ?? o.fulfillments?.[0]
    if (f && !f.delivered_at) await markOrderFulfillmentAsDeliveredWorkflow(container).run({ input: { orderId: o.id, fulfillmentId: f.id } })
    await whatsapp(container, o, "order-delivered", {})
  }
  return true
}
