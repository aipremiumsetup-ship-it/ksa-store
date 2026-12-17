import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { shiprocketFromEnv } from "../../../modules/shiprocket/client"

const STATE_BY_PIN: [number, number, string][] = [[11, 11, "Delhi"], [12, 13, "Haryana"], [14, 16, "Punjab"], [17, 17, "Himachal Pradesh"],
  [18, 19, "Jammu and Kashmir"], [20, 28, "Uttar Pradesh"], [30, 34, "Rajasthan"], [36, 39, "Gujarat"], [40, 44, "Maharashtra"],
  [45, 48, "Madhya Pradesh"], [49, 49, "Chhattisgarh"], [50, 50, "Telangana"], [51, 53, "Andhra Pradesh"], [56, 59, "Karnataka"],
  [60, 64, "Tamil Nadu"], [67, 69, "Kerala"], [70, 74, "West Bengal"], [75, 77, "Odisha"], [78, 78, "Assam"], [79, 79, "North East"],
  [80, 81, "Bihar"], [82, 83, "Jharkhand"], [84, 85, "Bihar"]]

const cache = new Map<string, { at: number; body: unknown }>()

/** GET /store/pincode?pin=110034 -> { serviceable, state, cod, eta } (cached 6 h) */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const pin = String(req.query.pin ?? "")
  if (!/^[1-8]\d{5}$/.test(pin)) return res.status(400).json({ message: "Enter a valid 6-digit pincode" })
  const hit = cache.get(pin)
  if (hit && Date.now() - hit.at < 6 * 3600 * 1000) return res.json(hit.body)
  const two = Number(pin.slice(0, 2))
  const state = STATE_BY_PIN.find(([a, b]) => two >= a && two <= b)?.[2] ?? null
  let s: any
  if (!process.env.SHIPROCKET_EMAIL) {
    // dry-run estimate until Shiprocket is connected: Delhi NCR 2-3 days, NE/J&K 6-8, rest 3-5
    const remote = [18, 19, 78, 79].includes(two), near = [11, 12, 13, 20].includes(two)
    s = { serviceable: true, cod: !remote, minDays: remote ? 6 : near ? 2 : 3, maxDays: remote ? 8 : near ? 3 : 5 }
  } else {
    try { s = await shiprocketFromEnv().serviceability(pin, true) } catch {
      return res.status(503).json({ message: "Delivery check is unavailable right now" })
    }
  }
  const fmt = (n: number | null) => {
    if (!n) return null
    const d = new Date(); d.setDate(d.getDate() + n + 1) // +1 day dispatch
    return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })
  }
  const body = s.serviceable
    ? { serviceable: true, state, cod: s.cod, eta: s.minDays ? `${fmt(s.minDays)} – ${fmt(s.maxDays)}` : null }
    : { serviceable: false, state }
  cache.set(pin, { at: Date.now(), body })
  res.json(body)
}
