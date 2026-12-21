import crypto from "node:crypto"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import { getOrder, orderNo, issueInvoice, setOrderMetadata, whatsapp, etaText } from "../../../lib/order-helpers"

import { sendSupportPointer, sendReply, supportNumber } from "../../../lib/whatsapp-text"
/** GET: Meta webhook verification handshake. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string>
  if (q["hub.mode"] === "subscribe" && q["hub.verify_token"] === process.env.WHATSAPP_VERIFY_TOKEN) {
    return res.status(200).send(q["hub.challenge"])
  }
  res.sendStatus(403)
}

const validSignature = (req: MedusaRequest) => {
  const sig = String(req.headers["x-hub-signature-256"] ?? "")
  const raw = (req as any).rawBody as Buffer | undefined
  if (!sig || !raw || !process.env.WHATSAPP_APP_SECRET) return false
  const expected = "sha256=" + crypto.createHmac("sha256", process.env.WHATSAPP_APP_SECRET).update(raw).digest("hex")
  return sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
}

/**
 * POST: incoming messages. Handles COD Confirm / Cancel buttons, the size-exchange
 * button after delivery, and STOP (marketing opt-out, DPDP + Meta policy). Any other
 * message gets a once-a-day pointer to the support number (STORE_PHONE).
 * Always answers 200 quickly so Meta doesn't retry.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)
  if (!validSignature(req)) {
    // Most common cause: WHATSAPP_APP_SECRET on the host differs from the app's secret in Meta.
    logger.warn(`WhatsApp webhook rejected: bad or missing signature (secret set: ${Boolean(process.env.WHATSAPP_APP_SECRET)}, rawBody kept: ${Boolean((req as any).rawBody)})`)
    return res.sendStatus(401)
  }
  res.sendStatus(200)
  const body: any = req.body
  const messages: any[] = body?.entry?.flatMap((e: any) => e.changes?.flatMap((c: any) => c.value?.messages ?? []) ?? []) ?? []
  logger.info(`WhatsApp webhook: ${messages.length} message(s), ${JSON.stringify(messages.map((m) => ({ type: m.type, payload: m.button?.payload ?? m.interactive?.button_reply?.id ?? null })))}`)
  for (const m of messages) {
    try {
      const payload: string = m.button?.payload ?? m.interactive?.button_reply?.id ?? ""
      const text: string = (m.text?.body ?? "").trim().toUpperCase()
      const [action, orderId] = payload.split(":")
      if (action && orderId) {
        const o = await getOrder(req.scope, { id: orderId })
        // the reply must come from the number on the order
        if (!o) logger.warn(`WhatsApp webhook: order ${orderId} not found`)
        if (!o || !String(o.shipping_address?.phone ?? "").replace(/\D/g, "").endsWith(String(m.from).slice(-10))) continue
        if (action === "COD_CONFIRM" && o.metadata?.cod_status === "awaiting_confirmation") {
          await setOrderMetadata(req.scope, o, { cod_status: "confirmed", cod_confirmed_at: new Date().toISOString() })
          await issueInvoice(req.scope, o)
          await whatsapp(req.scope, o, "order-confirmed", { amount: Number(o.total).toLocaleString("en-IN"), eta: etaText(o) })
        } else if (action === "COD_CANCEL" && o.metadata?.cod_status === "awaiting_confirmation") {
          await cancelOrderWorkflow(req.scope).run({ input: { order_id: o.id } })
          await setOrderMetadata(req.scope, o, { cod_status: "cancelled_by_buyer" })
          await whatsapp(req.scope, o, "order-cancelled", { reason: "you cancelled it on WhatsApp" })
        } else if (action === "FIT_OK") {
          await setOrderMetadata(req.scope, o, { fit_feedback: "fits", fit_feedback_at: new Date().toISOString() })
          await sendReply(String(m.from), "Great, glad they fit well! Enjoy your Lee Cooper shoes. If you ever need anything, chat with us on WhatsApp at +" + supportNumber() + ".")
        } else if (action === "FIT_EXCHANGE") {
          await setOrderMetadata(req.scope, o, { exchange_requested_at: new Date().toISOString() })
          logger.info(`WhatsApp: size exchange requested for ${o.id}`)
          await sendReply(String(m.from), `Sorry the size wasn't right. We've noted your free exchange request for order ${orderNo(o)}. Please message us on WhatsApp at +${supportNumber()} with the size you need and we'll arrange the pickup. Exchanges are free within 7 days of delivery.`)
        }
      } else if (text === "STOP") {
        const customers = req.scope.resolve(Modules.CUSTOMER)
        const list = await customers.listCustomers({ phone: [String(m.from).slice(-10), `+${m.from}`] } as any)
        for (const c of list) await customers.updateCustomers(c.id, { metadata: { ...(c.metadata ?? {}), wa_marketing: false, wa_marketing_changed_at: new Date().toISOString() } })
      } else if (m.type === "text" || m.type === "image" || m.type === "audio" || m.type === "document") {
        // Chat goes to the support number on the WhatsApp Business app, not this updates-only number.
        await sendSupportPointer(String(m.from))
      }
    } catch (e: any) {
      logger.error(`WhatsApp webhook handling failed: ${e.message}`)
    }
  }
}
