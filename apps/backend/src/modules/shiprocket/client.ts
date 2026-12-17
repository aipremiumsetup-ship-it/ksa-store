/**
 * Minimal Shiprocket API client (https://apiv2.shiprocket.in/v1/external).
 * Uses a dedicated API user (Shiprocket panel -> Settings -> API -> Create API user),
 * never the main login. Tokens last 240 h; we refresh after 9 days or on 401.
 */
export type ShiprocketOptions = {
  email: string
  password: string
  pickupLocation: string // nickname of the pickup address in the Shiprocket panel
  pickupPincode: string
  /** Shoe box defaults, cm / kg. Override per product via metadata later. */
  box?: { length: number; breadth: number; height: number; weightKg: number }
}

const BASE = "https://apiv2.shiprocket.in/v1/external"

export class ShiprocketClient {
  private token?: string
  private tokenAt = 0
  constructor(public readonly options: ShiprocketOptions) {}

  private async login() {
    const res = await fetch(`${BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: this.options.email, password: this.options.password }),
    })
    if (!res.ok) throw new Error(`Shiprocket login failed: ${res.status}`)
    const json: any = await res.json()
    this.token = json.token
    this.tokenAt = Date.now()
  }

  async request<T = any>(method: string, path: string, body?: unknown, retry = true): Promise<T> {
    if (!this.token || Date.now() - this.tokenAt > 9 * 24 * 3600 * 1000) await this.login()
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.token}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (res.status === 401 && retry) {
      this.token = undefined
      return this.request(method, path, body, false)
    }
    const json: any = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(`Shiprocket ${method} ${path} failed (${res.status}): ${JSON.stringify(json).slice(0, 300)}`)
    return json as T
  }

  /** Delivery estimate + COD availability for a pincode. */
  async serviceability(deliveryPincode: string, cod: boolean, weightKg?: number) {
    const q = new URLSearchParams({
      pickup_postcode: this.options.pickupPincode,
      delivery_postcode: deliveryPincode,
      weight: String(weightKg ?? this.options.box?.weightKg ?? 1),
      cod: cod ? "1" : "0",
    })
    const json: any = await this.request("GET", `/courier/serviceability/?${q}`)
    const list: any[] = json?.data?.available_courier_companies ?? []
    if (!list.length) return { serviceable: false as const }
    const rec = list.find((c) => c.courier_company_id === json?.data?.recommended_courier_company_id) ?? list[0]
    const days = list.map((c) => Number(c.estimated_delivery_days)).filter((n) => n > 0)
    return {
      serviceable: true as const,
      cod: list.some((c) => Number(c.cod) === 1),
      minDays: days.length ? Math.min(...days) : null,
      maxDays: days.length ? Math.max(...days) : null,
      etd: rec?.etd ?? null,
      courier: rec?.courier_name ?? null,
      rate: rec?.rate ?? null,
    }
  }

  createAdhocOrder(payload: Record<string, unknown>) {
    return this.request("POST", "/orders/create/adhoc", payload)
  }
  assignAwb(shipmentId: number | string) {
    return this.request("POST", "/courier/assign/awb", { shipment_id: shipmentId })
  }
  generatePickup(shipmentId: number | string) {
    return this.request("POST", "/courier/generate/pickup", { shipment_id: [shipmentId] })
  }
  generateLabel(shipmentId: number | string) {
    return this.request("POST", "/courier/generate/label", { shipment_id: [shipmentId] })
  }
  cancelOrders(ids: (number | string)[]) {
    return this.request("POST", "/orders/cancel", { ids })
  }
  createReturn(payload: Record<string, unknown>) {
    return this.request("POST", "/orders/create/return", payload)
  }
  trackAwb(awb: string) {
    return this.request("GET", `/courier/track/awb/${encodeURIComponent(awb)}`)
  }
}

/** Shared client for API routes (pincode check, tracking). */
let shared: ShiprocketClient | undefined
export const shiprocketFromEnv = () =>
  (shared ??= new ShiprocketClient({
    email: process.env.SHIPROCKET_EMAIL!,
    password: process.env.SHIPROCKET_PASSWORD!,
    pickupLocation: process.env.SHIPROCKET_PICKUP_LOCATION || "Primary",
    pickupPincode: process.env.SHIPROCKET_PICKUP_PINCODE || "110034",
  }))
