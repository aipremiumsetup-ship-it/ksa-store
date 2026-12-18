import { orderNo } from "../../lib/order-no"
import { AbstractFulfillmentProviderService, MedusaError } from "@medusajs/framework/utils"
import type {
  CalculatedShippingOptionPrice, CalculateShippingOptionPriceDTO, CreateFulfillmentResult,
  FulfillmentDTO, FulfillmentItemDTO, FulfillmentOption, FulfillmentOrderDTO, Logger,
} from "@medusajs/framework/types"
import { ShiprocketClient, ShiprocketOptions } from "./client"

type Options = ShiprocketOptions & {
  freeShippingAbove: number // ₹, after discounts
  shippingFee: number // ₹ below the threshold
  codFee: number // ₹ added on the COD option
}

const DEFAULT_BOX = { length: 33, breadth: 22, height: 12, weightKg: 1 } // one pair of formal shoes, boxed

/**
 * Shiprocket fulfillment provider.
 * Options exposed to admin: "shiprocket-prepaid", "shiprocket-cod" (adds COD fee), and a return option.
 * Price = store policy (free above threshold), not the courier rate, so customers see a
 * stable price; the courier rate is a cost visible in the Shiprocket panel and reports.
 */
class ShiprocketFulfillmentService extends AbstractFulfillmentProviderService {
  static identifier = "shiprocket"
  protected client_: ShiprocketClient
  protected options_: Options
  protected logger_: Logger

  constructor({ logger }: { logger: Logger }, options: Options) {
    super()
    this.options_ = { box: DEFAULT_BOX, ...options }
    this.client_ = new ShiprocketClient(this.options_)
    this.logger_ = logger
  }

  /** Without credentials (local dev / preview) the provider runs in dry-run mode. */
  private live() {
    return Boolean(this.options_.email && this.options_.password)
  }

  async getFulfillmentOptions(): Promise<FulfillmentOption[]> {
    return [
      { id: "shiprocket-prepaid", name: "Standard delivery" } as FulfillmentOption,
      { id: "shiprocket-cod", name: "Standard delivery, cash on delivery", cod: true } as FulfillmentOption,
      { id: "shiprocket-return", name: "Reverse pickup", is_return: true } as FulfillmentOption,
    ]
  }

  async validateOption(data: Record<string, unknown>) {
    return ["shiprocket-prepaid", "shiprocket-cod", "shiprocket-return"].includes(String(data.id))
  }

  async validateFulfillmentData(optionData: Record<string, unknown>, data: Record<string, unknown>, context: any) {
    const pin = context?.shipping_address?.postal_code
    if (pin && optionData.id !== "shiprocket-return" && this.live()) {
      let s: Awaited<ReturnType<ShiprocketClient["serviceability"]>>
      try {
        s = await this.client_.serviceability(String(pin), optionData.id === "shiprocket-cod")
      } catch (e: any) {
        // Never block checkout because the courier API is down; staff re-checks at dispatch.
        this.logger_.warn(`Shiprocket serviceability unavailable, allowing ${pin}: ${e.message}`)
        return data
      }
      if (!s.serviceable) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "We don't deliver to this pincode yet")
      if (optionData.id === "shiprocket-cod" && !s.cod)
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Cash on delivery isn't available for this pincode")
    }
    return data
  }

  async canCalculate() {
    return true
  }

  async calculatePrice(
    optionData: CalculateShippingOptionPriceDTO["optionData"],
    _data: CalculateShippingOptionPriceDTO["data"],
    context: CalculateShippingOptionPriceDTO["context"]
  ): Promise<CalculatedShippingOptionPrice> {
    const c: any = context
    const itemTotal = Number(
      c?.item_total ?? (c?.items ?? []).reduce((a: number, i: any) => a + Number(i.unit_price) * Number(i.quantity), 0)
    )
    const discount = Number(c?.discount_total ?? 0)
    const base = itemTotal - discount >= this.options_.freeShippingAbove ? 0 : this.options_.shippingFee
    const cod = optionData?.id === "shiprocket-cod" ? this.options_.codFee : 0
    return { calculated_amount: base + cod, is_calculated_price_tax_inclusive: true }
  }

  async createFulfillment(
    data: Record<string, unknown>,
    items: Partial<Omit<FulfillmentItemDTO, "fulfillment">>[],
    order: Partial<FulfillmentOrderDTO> | undefined,
    fulfillment: Partial<Omit<FulfillmentDTO, "provider_id" | "data" | "items">>
  ): Promise<CreateFulfillmentResult> {
    const o: any = order ?? {}
    const a: any = fulfillment.delivery_address ?? o.shipping_address ?? {}
    const isCod = (o.metadata?.payment_mode ?? data?.payment_mode) === "cod" ||
      (fulfillment as any)?.shipping_option?.data?.id === "shiprocket-cod"
    const box = this.options_.box ?? DEFAULT_BOX
    const orderItems = items.map((it: any) => {
      const line = (o.items ?? []).find((l: any) => l.id === it.line_item_id) ?? {}
      return {
        name: it.title ?? line.title,
        sku: it.sku ?? line.variant_sku ?? line.variant?.sku ?? it.line_item_id,
        units: Number(it.quantity),
        selling_price: Number(line.unit_price ?? 0),
        hsn: line.metadata?.hsn ?? "6403",
      }
    })
    const subTotal = orderItems.reduce((s, i) => s + i.selling_price * i.units, 0)
    if (!this.live()) {
      this.logger_.info(`[shiprocket dry-run] would create ${isCod ? "COD" : "Prepaid"} shipment for order ${orderNo(o)}, ₹${subTotal}`)
      return { data: { dry_run: true, payment_method: isCod ? "COD" : "Prepaid" }, labels: [] }
    }
    const created: any = await this.client_.createAdhocOrder({
      order_id: `${orderNo(o)}-${String(fulfillment.id ?? "").slice(-6)}`,
      order_date: new Date().toISOString().slice(0, 16).replace("T", " "),
      pickup_location: this.options_.pickupLocation,
      billing_customer_name: a.first_name ?? "",
      billing_last_name: a.last_name ?? "",
      billing_address: a.address_1 ?? "",
      billing_address_2: a.address_2 ?? "",
      billing_city: a.city ?? "",
      billing_pincode: a.postal_code ?? "",
      billing_state: a.province ?? "",
      billing_country: "India",
      billing_email: o.email ?? "",
      billing_phone: String(a.phone ?? "").replace(/\D/g, "").slice(-10),
      shipping_is_billing: true,
      order_items: orderItems,
      payment_method: isCod ? "COD" : "Prepaid",
      sub_total: subTotal,
      length: box.length, breadth: box.breadth, height: box.height,
      weight: box.weightKg * Math.max(1, orderItems.reduce((s, i) => s + i.units, 0)),
    })
    const shipmentId = created?.shipment_id
    let awb: string | undefined
    let courier: string | undefined
    let labelUrl: string | undefined
    try {
      const assigned: any = await this.client_.assignAwb(shipmentId)
      awb = assigned?.response?.data?.awb_code
      courier = assigned?.response?.data?.courier_name
      await this.client_.generatePickup(shipmentId)
      const label: any = await this.client_.generateLabel(shipmentId)
      labelUrl = label?.label_url
    } catch (e: any) {
      // Order exists in Shiprocket; staff can assign the courier from the panel.
      this.logger_.warn(`Shiprocket AWB/pickup step failed for shipment ${shipmentId}: ${e.message}`)
    }
    return {
      data: { shiprocket_order_id: created?.order_id, shipment_id: shipmentId, awb, courier, payment_method: isCod ? "COD" : "Prepaid" },
      labels: awb
        ? [{ tracking_number: awb, tracking_url: `https://shiprocket.co/tracking/${awb}`, label_url: labelUrl ?? "" }]
        : [],
    }
  }

  async cancelFulfillment(fulfillment: Record<string, unknown>) {
    const id = (fulfillment as any)?.data?.shiprocket_order_id ?? (fulfillment as any)?.shiprocket_order_id
    if (id && this.live()) await this.client_.cancelOrders([id])
    return {}
  }

  async createReturnFulfillment(fulfillment: Record<string, unknown>): Promise<CreateFulfillmentResult> {
    const f: any = fulfillment
    const a: any = f.delivery_address ?? f.shipping_address ?? {}
    const box = this.options_.box ?? DEFAULT_BOX
    if (!this.live()) return { data: { dry_run: true }, labels: [] }
    const res: any = await this.client_.createReturn({
      order_id: `RET-${f.id ?? Date.now()}`,
      order_date: new Date().toISOString().slice(0, 10),
      pickup_customer_name: a.first_name ?? "",
      pickup_last_name: a.last_name ?? "",
      pickup_address: a.address_1 ?? "",
      pickup_city: a.city ?? "",
      pickup_state: a.province ?? "",
      pickup_country: "India",
      pickup_pincode: a.postal_code ?? "",
      pickup_phone: String(a.phone ?? "").replace(/\D/g, "").slice(-10),
      shipping_customer_name: "KSA Returns",
      shipping_address: process.env.SHIPROCKET_RETURN_ADDRESS ?? "",
      shipping_city: "New Delhi",
      shipping_country: "India",
      shipping_pincode: this.options_.pickupPincode,
      shipping_state: "Delhi",
      shipping_phone: process.env.STORE_PHONE ?? "",
      order_items: (f.items ?? []).map((i: any) => ({ name: i.title, sku: i.sku, units: i.quantity, selling_price: i.unit_price ?? 0 })),
      payment_method: "Prepaid",
      sub_total: 0,
      length: box.length, breadth: box.breadth, height: box.height, weight: box.weightKg,
    })
    return { data: { shiprocket_return_id: res?.order_id, shipment_id: res?.shipment_id }, labels: [] }
  }
}

export default ShiprocketFulfillmentService
