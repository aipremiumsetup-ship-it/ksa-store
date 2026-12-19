import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { isTrialRun } from "../../../../lib/trial"

const GRAPH = "https://graph.facebook.com/v26.0"

/**
 * Trial only (admin login required). Uses the server's own Meta token, which never leaves the server.
 * POST { to: "91XXXXXXXXXX" }: sends Meta's pre-approved "hello_world" template, which needs no review.
 * GET: lists our templates and their review status (needs WHATSAPP_WABA_ID).
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  if (!isTrialRun()) return res.status(404).json({ message: "Trial only" })
  const id = process.env.WHATSAPP_PHONE_NUMBER_ID, token = process.env.WHATSAPP_ACCESS_TOKEN
  if (!id || !token) return res.status(400).json({ message: "WhatsApp keys are not set on the server" })
  const to = String((req.body as any)?.to ?? "").replace(/\D/g, "")
  if (to.length < 10) return res.status(400).json({ message: "Send { to: '91XXXXXXXXXX' }" })
  const r = await fetch(`${GRAPH}/${id}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "template", template: { name: "hello_world", language: { code: "en_US" } } }),
  })
  const j: any = await r.json().catch(() => ({}))
  res.status(r.ok ? 200 : 502).json({ ok: r.ok, message_id: j?.messages?.[0]?.id, error: j?.error ? { code: j.error.code, message: j.error.message } : undefined })
}

export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  if (!isTrialRun()) return res.status(404).json({ message: "Trial only" })
  const waba = process.env.WHATSAPP_WABA_ID, token = process.env.WHATSAPP_ACCESS_TOKEN
  if (!waba || !token) return res.status(400).json({ message: "Set WHATSAPP_WABA_ID (and the token) to list templates" })
  const r = await fetch(`${GRAPH}/${waba}/message_templates?fields=name,status,rejected_reason&limit=50`, { headers: { Authorization: `Bearer ${token}` } })
  const j: any = await r.json().catch(() => ({}))
  res.status(r.ok ? 200 : 502).json(r.ok ? { templates: j.data } : { error: j?.error?.message })
}
