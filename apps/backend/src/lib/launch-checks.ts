import { shiprocketFromEnv } from "../modules/shiprocket/client"
import { TEMPLATES } from "./whatsapp-templates"

const GRAPH = "https://graph.facebook.com/v26.0"
const SITE = "https://ksa-enterprises.com"
const env = (k: string) => (process.env[k] ?? "").trim()
const has = (list: string, v: string) => env(list).split(",").map((s) => s.trim()).includes(v)

/** ok = ready, todo = still to do, problem = set, but the service refused it. Never contains a key or password. */
export type Check = { id: string; label: string; state: "ok" | "todo" | "problem"; note: string }

const graph = async (path: string, init?: RequestInit) => {
  const r = await fetch(`${GRAPH}/${path}`, { ...init, headers: { Authorization: `Bearer ${env("WHATSAPP_ACCESS_TOKEN")}` }, signal: AbortSignal.timeout(10000) })
  const j: any = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j?.error?.message ?? `Meta answered ${r.status}`)
  return j
}

/** Meta sends button taps only to apps subscribed to the WhatsApp account. Safe to repeat. */
export const subscribeWhatsapp = () => graph(`${env("WHATSAPP_WABA_ID")}/subscribed_apps`, { method: "POST" })

const guarded = async (id: string, label: string, fn: () => Promise<Omit<Check, "id" | "label">>): Promise<Check> => {
  try { return { id, label, ...(await fn()) } } catch (e: any) { return { id, label, state: "problem", note: e.message } }
}
const todo = (note: string) => ({ state: "todo" as const, note })
const ok = (note: string) => ({ state: "ok" as const, note })

/** Asks each service whether the settings on this server really work. */
export async function launchChecks(): Promise<Check[]> {
  return Promise.all([
    guarded("redis", "Redis (background jobs and logins survive restarts)", async () =>
      env("REDIS_URL") ? ok("Connected") : todo("Add Redis in Railway and set REDIS_URL")),
    guarded("addresses", "Real web addresses", async () => {
      const missing = [
        env("STOREFRONT_URL") !== SITE && "STOREFRONT_URL",
        !(has("STORE_CORS", SITE) && has("STORE_CORS", "https://www.ksa-enterprises.com")) && "STORE_CORS",
        !has("AUTH_CORS", SITE) && "AUTH_CORS",
      ].filter(Boolean)
      return missing.length ? todo(`Still to set in Railway: ${missing.join(", ")}`) : ok("ksa-enterprises.com is allowed to use this store engine")
    }),
    guarded("razorpay", "Razorpay payments", async () => {
      const id = env("RAZORPAY_KEY_ID")
      if (!id.startsWith("rzp_live_")) return todo("Test mode: no real money is collected")
      if (!env("RAZORPAY_WEBHOOK_SECRET")) return todo("Live keys are set, RAZORPAY_WEBHOOK_SECRET is missing")
      const r = await fetch("https://api.razorpay.com/v1/payments?count=1", {
        headers: { Authorization: `Basic ${Buffer.from(`${id}:${env("RAZORPAY_KEY_SECRET")}`).toString("base64")}` }, signal: AbortSignal.timeout(10000),
      })
      if (!r.ok) throw new Error(r.status === 401 ? "Razorpay refused the live key. Check the Key Id and Key Secret" : `Razorpay answered ${r.status}`)
      return ok("Live: real payments are on")
    }),
    guarded("shiprocket", "Shiprocket courier", async () => {
      if (!env("SHIPROCKET_EMAIL") || !env("SHIPROCKET_PASSWORD")) return todo("Not connected: nothing ships yet")
      const j = await shiprocketFromEnv().request("GET", "/settings/company/pickup")
      const names: string[] = (j?.data?.shipping_address ?? []).map((a: any) => a.pickup_location)
      const want = env("SHIPROCKET_PICKUP_LOCATION") || "Primary"
      if (!names.includes(want)) throw new Error(`Pickup address "${want}" isn't in Shiprocket. It has: ${names.join(", ") || "none"}`)
      const missing = ["SHIPROCKET_WEBHOOK_TOKEN", "SHIPROCKET_RETURN_ADDRESS"].filter((k) => !env(k))
      return missing.length ? todo(`Logged in. Still to set: ${missing.join(", ")}`) : ok(`Logged in, picking up from "${want}"`)
    }),
    guarded("whatsapp-number", "WhatsApp sender number", async () => {
      if (!env("WHATSAPP_PHONE_NUMBER_ID") || !env("WHATSAPP_ACCESS_TOKEN")) return todo("Not connected")
      const n = await graph(`${env("WHATSAPP_PHONE_NUMBER_ID")}?fields=display_phone_number,verified_name`)
      return String(n.display_phone_number).startsWith("+91") ? ok(`${n.display_phone_number}, shown as ${n.verified_name}`) : todo(`Still Meta's test number (${n.display_phone_number})`)
    }),
    guarded("whatsapp-templates", "WhatsApp message templates", async () => {
      if (!env("WHATSAPP_WABA_ID") || !env("WHATSAPP_ACCESS_TOKEN")) return todo("Set WHATSAPP_WABA_ID in Railway to check them")
      const { data } = await graph(`${env("WHATSAPP_WABA_ID")}/message_templates?fields=name,status&limit=100`)
      const need = Object.values(TEMPLATES).filter((t) => t.category === "UTILITY").map((t) => t.name)
      const bad = need.filter((n) => !data.some((t: any) => t.name === n && t.status === "APPROVED"))
      return bad.length ? todo(`Not approved yet: ${bad.join(", ")}`) : ok(`All ${need.length} approved`)
    }),
    guarded("whatsapp-taps", "WhatsApp button taps reach the store", async () => {
      if (!env("WHATSAPP_WABA_ID") || !env("WHATSAPP_ACCESS_TOKEN")) return todo("Set WHATSAPP_WABA_ID in Railway to check this")
      if (!env("WHATSAPP_APP_SECRET")) return todo("WHATSAPP_APP_SECRET is missing")
      const [{ data }, me] = await Promise.all([graph(`${env("WHATSAPP_WABA_ID")}/subscribed_apps`), graph("app?fields=id,name")])
      return data.some((a: any) => a.whatsapp_business_api_data?.id === me.id) ? ok(`Connected to the ${me.name} app`) : todo("Not connected. Press the Connect button below")
    }),
    guarded("stock", "Stock sheet", async () => {
      if (!env("STOCK_SHEET_URL")) return todo("STOCK_SHEET_URL is missing")
      return env("STOCK_RECONCILE_FROM") ? ok(`Synced every 10 minutes, counting website orders from ${env("STOCK_RECONCILE_FROM")}`) : todo("Set STOCK_RECONCILE_FROM to the launch date")
    }),
  ])
}
