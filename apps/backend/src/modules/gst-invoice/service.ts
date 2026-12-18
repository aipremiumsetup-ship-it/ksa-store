import { orderNo } from "../../lib/order-no"
import { MedusaService } from "@medusajs/framework/utils"
import GstInvoice from "./models/gst-invoice"
import { computeGst, withShippingLine, financialYear, HSN_BY_CATEGORY, stateCode } from "../../lib/gst"
import { renderInvoicePdf } from "./pdf"

export const SELLER = {
  name: "KAY ESS AY ENTERPRISES PRIVATE LIMITED",
  address: "Shop No. 4, House No. 4, Block B, Saraswati Vihar, New Delhi, Delhi 110034",
  gstin: "07AALCK5760B1ZK",
  state_code: "07",
}

class GstInvoiceModuleService extends MedusaService({ GstInvoice }) {
  /** Next number in the financial year. Unique index on `number` guards races; caller retries. */
  private async nextNumber(kind: "invoice" | "credit_note", fy: string) {
    const [last] = await this.listGstInvoices({ fy, kind }, { order: { seq: "DESC" }, take: 1 })
    const seq = (last?.seq ?? 0) + 1
    const prefix = kind === "invoice" ? "KSA" : "KSA/CN"
    return { seq, number: `${prefix}/${fy}/${String(seq).padStart(6, "0")}` }
  }

  /** Creates (once) the tax invoice for an order. `order` comes from Query with items + address. */
  async createForOrder(order: any, kind: "invoice" | "credit_note" = "invoice") {
    if (kind === "invoice") {
      const [existing] = await this.listGstInvoices({ order_id: order.id, kind: "invoice" })
      if (existing) return existing
    }
    const a = order.shipping_address ?? {}
    const gst = computeGst(
      withShippingLine(
      (order.items ?? []).map((i: any) => ({
        title: `${i.product_title ?? i.title}${i.variant_title ? ` (${i.variant_title})` : ""}`,
        hsn: i.metadata?.hsn ?? HSN_BY_CATEGORY[i.product?.categories?.[0]?.handle] ?? "6403",
        quantity: Number(i.quantity),
        // per-pair price actually paid, after discounts (drives the 5% / 18% slab)
        unitPriceInclTax: Number(i.total ?? i.unit_price * i.quantity) / Number(i.quantity),
      })),
      Number(order.shipping_total ?? 0)),
      a.province
    )
    const fy = financialYear(new Date())
    const { seq, number } = await this.nextNumber(kind, fy)
    return await this.createGstInvoices({
      order_id: order.id, kind, fy, seq, number,
      data: {
        date: new Date().toLocaleDateString("en-IN"),
        order_no: orderNo(order),
        seller: SELLER,
        buyer: {
          name: [a.first_name, a.last_name].filter(Boolean).join(" "),
          company: a.company || order.metadata?.company || null,
          gstin: order.metadata?.gstin || null,
          address: [a.address_1, a.address_2, a.city, a.province, a.postal_code].filter(Boolean).join(", "),
          phone: a.phone ?? "",
        },
        place_of_supply: `${a.province ?? "-"} (${stateCode(a.province) ?? "--"})`,
        ...gst,
        grand_total: gst.total,
      },
    })
  }

  async pdf(invoiceId: string) {
    const inv = await this.retrieveGstInvoice(invoiceId)
    return renderInvoicePdf(inv as any)
  }
}

export default GstInvoiceModuleService
