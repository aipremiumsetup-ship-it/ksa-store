import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { getOrder, isCod, issueInvoice, setOrderMetadata, whatsapp, etaText } from "../lib/order-helpers"

/**
 * Prepaid: issue the GST invoice and send "order confirmed".
 * COD: ask the buyer to confirm on WhatsApp first; nothing ships until they tap Confirm.
 * (Razorpay orders reach here only after the payment was verified server-side.)
 */
export default async function orderPlaced({ event, container }: SubscriberArgs<{ id: string }>) {
  const o = await getOrder(container, { id: event.data.id })
  if (!o) return
  const amount = Number(o.total).toLocaleString("en-IN")
  if (isCod(o)) {
    await setOrderMetadata(container, o, { payment_mode: "cod", cod_status: "awaiting_confirmation", cod_asked_at: new Date().toISOString() })
    await whatsapp(container, o, "cod-confirm", { amount })
  } else {
    await setOrderMetadata(container, o, { payment_mode: "prepaid" })
    await issueInvoice(container, o)
    await whatsapp(container, o, "order-confirmed", { amount, eta: etaText(o) })
  }
}

export const config: SubscriberConfig = { event: "order.placed" }
