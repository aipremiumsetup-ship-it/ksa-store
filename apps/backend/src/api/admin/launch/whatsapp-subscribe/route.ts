import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { subscribeWhatsapp } from "../../../../lib/launch-checks"

/** POST: links our Meta app to the WhatsApp account, so customers' button taps reach the store. */
export async function POST(_req: MedusaRequest, res: MedusaResponse) {
  if (!process.env.WHATSAPP_WABA_ID || !process.env.WHATSAPP_ACCESS_TOKEN)
    return res.status(400).json({ message: "Set WHATSAPP_WABA_ID and WHATSAPP_ACCESS_TOKEN in Railway first." })
  try {
    await subscribeWhatsapp()
    res.json({ ok: true })
  } catch (e: any) {
    res.status(502).json({ message: e.message })
  }
}
