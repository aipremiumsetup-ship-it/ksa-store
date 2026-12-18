import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { isTrialRun } from "../../../lib/trial"

/** GET /admin/trial: whether the store is in its trial run (Shiprocket not connected). */
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.json({
    trial: isTrialRun(),
    whatsapp: Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN),
    razorpay_mode: String(process.env.RAZORPAY_KEY_ID ?? "").startsWith("rzp_live_") ? "live" : process.env.RAZORPAY_KEY_ID ? "test" : "off",
  })
}
