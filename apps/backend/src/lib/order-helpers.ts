import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { GST_INVOICE_MODULE } from "../modules/gst-invoice"

export const ORDER_FIELDS = [
  "id", "display_id", "customer_id", "email", "total", "shipping_total", "metadata", "created_at", "status",
  "items.*", "items.product.categories.handle", "items.product.metadata",
  "shipping_address.*",
  "payment_collections.payment_sessions.provider_id",
  "fulfillments.*", "fulfillments.labels.*",
]

export async function getOrder(container: MedusaContainer, filters: Record<string, unknown>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "order", fields: ORDER_FIELDS, filters })
  return data[0] as any
}

import { orderNo } from "./order-no"
import { invoiceToken } from "./review-token"
export { orderNo, parseOrderNo, orderNoMatches } from "./order-no"
export const firstName = (o: any) => o.shipping_address?.first_name || "there"
export const phoneOf = (o: any) => o.shipping_address?.phone || o.metadata?.phone
export const isCod = (o: any) =>
  o.metadata?.payment_mode === "cod" ||
  (o.payment_collections ?? []).some((pc: any) =>
    (pc.payment_sessions ?? []).some((s: any) => String(s.provider_id).startsWith("pp_system_default")))

/** Sends a WhatsApp template unless the buyer turned off order updates at checkout. */
export async function whatsapp(container: MedusaContainer, o: any, template: string, data: Record<string, unknown>): Promise<"sent" | "skipped" | "failed"> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const to = phoneOf(o)
  if (!to || o.metadata?.wa_updates === false) return "skipped"
  if (!process.env.WHATSAPP_ACCESS_TOKEN || !process.env.WHATSAPP_PHONE_NUMBER_ID) {
    // WhatsApp not connected yet: report "failed" so jobs retry once it is set up.
    logger.warn(`WhatsApp not configured; ${template} for ${o.id} not sent`)
    return "failed"
  }
  try {
    const notifications = container.resolve(Modules.NOTIFICATION)
    await notifications.createNotifications({
      to, channel: "whatsapp", template,
      data: { order_id: o.id, order_no: orderNo(o), track_ref: `${orderNo(o)}-${invoiceToken(o.id)}`, name: firstName(o), ...data },
      resource_id: o.id, resource_type: "order",
      idempotency_key: `${template}:${o.id}:${data.awb ?? ""}`,
    })
    return "sent"
  } catch (e: any) {
    logger.error(`WhatsApp ${template} for ${o.id} failed: ${e.message}`)
    return "failed"
  }
}

export async function setOrderMetadata(container: MedusaContainer, o: any, patch: Record<string, unknown>) {
  const orders = container.resolve(Modules.ORDER)
  // Re-read just before writing: webhooks for the same order can arrive together,
  // and merging into a stale copy would silently undo the other write.
  const fresh = await orders.retrieveOrder(o.id, { select: ["id", "metadata"] })
  const metadata = { ...(fresh.metadata ?? {}), ...patch }
  await orders.updateOrders(o.id, { metadata })
  o.metadata = metadata
}

/** Two orders confirmed at the same moment pick the same next number; the loser tries again with the one after. */
async function retryNumber<T>(make: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try { return await make() } catch (e: any) {
      if (!/unique|duplicate|already exists/i.test(e.message) || i === 9) throw e
      await new Promise((r) => setTimeout(r, 20 + Math.random() * 100))
    }
  }
}

export async function issueInvoice(container: MedusaContainer, o: any) {
  const svc: any = container.resolve(GST_INVOICE_MODULE)
  return retryNumber(() => svc.createForOrder(o))
}

export async function issueCreditNote(container: MedusaContainer, orderId: string) {
  const svc: any = container.resolve(GST_INVOICE_MODULE)
  return retryNumber(() => svc.creditNoteFor(orderId))
}

export const etaText = (o: any) => o.metadata?.eta || "3 to 5 working days"
